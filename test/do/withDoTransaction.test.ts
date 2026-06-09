import { env, runInDurableObject } from 'cloudflare:test'
import { type Generated, Kysely } from 'kysely'
import { describe, expect, it } from 'vitest'
import { DOSqliteDialect } from '../../src/do/DOSqliteDialect.js'
import { withDoTransaction } from '../../src/do/withDoTransaction.js'

interface TestDB {
	items: { id: Generated<number>; name: string }
}

function getStub() {
	return env.TEST_DO.get(env.TEST_DO.idFromName(crypto.randomUUID()))
}

function makeDb(state: DurableObjectState): Kysely<TestDB> {
	state.storage.sql.exec('DROP TABLE IF EXISTS items')
	state.storage.sql.exec(
		'CREATE TABLE items (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE)',
	)
	return new Kysely<TestDB>({ dialect: new DOSqliteDialect({ sql: state.storage.sql }) })
}

describe('withDoTransaction', () => {
	it('commits two inserts atomically', async () => {
		const stub = getStub()
		await runInDurableObject(stub, async (_instance, state) => {
			const db = makeDb(state)
			withDoTransaction(state.storage, db, (txn) => {
				txn.run(db.insertInto('items').values({ name: 'x' }))
				txn.run(db.insertInto('items').values({ name: 'y' }))
			})
			const rows = await db.selectFrom('items').select(['id', 'name']).orderBy('id').execute()
			expect(rows.map((r) => r.name)).toEqual(['x', 'y'])
		})
	})

	it('rolls back when the closure throws', async () => {
		const stub = getStub()
		await runInDurableObject(stub, async (_instance, state) => {
			const db = makeDb(state)
			expect(() =>
				withDoTransaction(state.storage, db, (txn) => {
					txn.run(db.insertInto('items').values({ name: 'x' }))
					throw new Error('boom')
				}),
			).toThrow('boom')
			const rows = await db.selectFrom('items').selectAll().execute()
			expect(rows).toEqual([])
		})
	})

	it('reads see writes earlier in the same closure', async () => {
		const stub = getStub()
		await runInDurableObject(stub, async (_instance, state) => {
			const db = makeDb(state)
			const seen = withDoTransaction(state.storage, db, (txn) => {
				txn.run(db.insertInto('items').values({ name: 'a' }))
				txn.run(db.insertInto('items').values({ name: 'b' }))
				return txn.all<{ name: string }>(db.selectFrom('items').select('name').orderBy('name'))
			})
			expect(seen.map((r) => r.name)).toEqual(['a', 'b'])
		})
	})

	it('txn.one() returns a single row', async () => {
		const stub = getStub()
		await runInDurableObject(stub, async (_instance, state) => {
			const db = makeDb(state)
			const row = withDoTransaction(state.storage, db, (txn) => {
				txn.run(db.insertInto('items').values({ name: 'only' }))
				return txn.one<{ name: string }>(db.selectFrom('items').select('name'))
			})
			expect(row).toEqual({ name: 'only' })
		})
	})

	it('returns the closure return value', async () => {
		const stub = getStub()
		await runInDurableObject(stub, async (_instance, state) => {
			const db = makeDb(state)
			const out = withDoTransaction(state.storage, db, () => 42)
			expect(out).toBe(42)
		})
	})

	it('reports numAffectedRows and insertId from txn.run', async () => {
		const stub = getStub()
		await runInDurableObject(stub, async (_instance, state) => {
			const db = makeDb(state)
			const result = withDoTransaction(state.storage, db, (txn) =>
				txn.run(db.insertInto('items').values({ name: 'one' })),
			)
			expect(result.numAffectedRows).toBe(1)
			expect(result.insertId).toBe(1)
		})
	})
})
