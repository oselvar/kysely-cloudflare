import { env, runInDurableObject } from 'cloudflare:test'
import { type Generated, Kysely } from 'kysely'
import { describe, expect, it } from 'vitest'
import { DOSqliteDialect } from '../../src/do/DOSqliteDialect'

interface TestDB {
	items: { id: Generated<number>; name: string }
}

function getStub() {
	return env.TEST_DO.get(env.TEST_DO.idFromName(crypto.randomUUID()))
}

describe('DOSqliteDialect', () => {
	it('inserts and selects in autocommit mode', async () => {
		const stub = getStub()
		await runInDurableObject(stub, async (_instance, state) => {
			state.storage.sql.exec('DROP TABLE IF EXISTS items')
			state.storage.sql.exec(
				'CREATE TABLE items (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE)',
			)
			const db = new Kysely<TestDB>({
				dialect: new DOSqliteDialect({ sql: state.storage.sql }),
			})
			await db.insertInto('items').values({ name: 'foo' }).execute()
			const rows = await db.selectFrom('items').select(['id', 'name']).execute()
			expect(rows.map((r) => r.name)).toEqual(['foo'])
		})
	})
})
