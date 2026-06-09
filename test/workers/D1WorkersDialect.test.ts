import { env } from 'cloudflare:test'
import { type Generated, Kysely } from 'kysely'
import { beforeEach, describe, expect, it } from 'vitest'
import { D1WorkersDialect } from '../../src/workers/D1WorkersDialect.js'

interface TestDB {
	items: { id: Generated<number>; name: string }
}

describe('D1WorkersDialect', () => {
	let db: Kysely<TestDB>

	beforeEach(async () => {
		await env.DB.exec('DROP TABLE IF EXISTS items')
		await env.DB.exec(
			'CREATE TABLE items (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE)',
		)
		db = new Kysely<TestDB>({ dialect: new D1WorkersDialect({ database: env.DB }) })
	})

	it('inserts and selects in autocommit mode', async () => {
		await db.insertInto('items').values({ name: 'foo' }).execute()
		const rows = await db.selectFrom('items').select(['id', 'name']).execute()
		expect(rows.map((r) => r.name)).toEqual(['foo'])
	})

	it('commits inserts in a transaction via batch', async () => {
		await db.transaction().execute(async (trx) => {
			await trx.insertInto('items').values({ name: 'x' }).execute()
			await trx.insertInto('items').values({ name: 'y' }).execute()
		})
		const rows = await db.selectFrom('items').select(['id', 'name']).orderBy('id').execute()
		expect(rows.map((r) => r.name)).toEqual(['x', 'y'])
	})

	it('does not insert anything when the transaction is rolled back', async () => {
		await expect(
			db.transaction().execute(async (trx) => {
				await trx.insertInto('items').values({ name: 'x' }).execute()
				throw new Error('boom')
			}),
		).rejects.toThrow('boom')
		const rows = await db.selectFrom('items').select(['id', 'name']).execute()
		expect(rows).toHaveLength(0)
	})

	it('rolls back the entire batch when one statement fails', async () => {
		await db.insertInto('items').values({ name: 'existing' }).execute()
		await expect(
			db.transaction().execute(async (trx) => {
				await trx.insertInto('items').values({ name: 'newone' }).execute()
				await trx.insertInto('items').values({ name: 'existing' }).execute() // UNIQUE violation
			}),
		).rejects.toThrow()
		const rows = await db.selectFrom('items').select(['id', 'name']).orderBy('id').execute()
		expect(rows.map((r) => r.name)).toEqual(['existing'])
	})

	it('returns empty rows for SELECTs inside a transaction (documented limitation)', async () => {
		await db.transaction().execute(async (trx) => {
			await trx.insertInto('items').values({ name: 'a' }).execute()
			const rows = await trx.selectFrom('items').selectAll().execute()
			// buffered — nothing was sent to D1 yet, so the SELECT sees nothing
			expect(rows).toEqual([])
		})
		const after = await db.selectFrom('items').selectAll().execute()
		expect(after.map((r) => r.name)).toEqual(['a'])
	})

	it('returns insertId and numAffectedRows in autocommit mode', async () => {
		const result = await db.insertInto('items').values({ name: 'autocommit' }).executeTakeFirst()
		expect(result.insertId).toBeDefined()
		expect(result.numInsertedOrUpdatedRows).toBe(1n)
	})
})
