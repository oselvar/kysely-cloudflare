import { env } from 'cloudflare:test'
import { type Generated, Kysely } from 'kysely'
import { beforeEach, describe, expect, it } from 'vitest'
import { D1WorkersDialect } from '../../src/workers/D1WorkersDialect'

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
})
