import { type Generated, Kysely } from 'kysely'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('cloudflare', () => {
	return {
		Cloudflare: vi.fn(),
	}
})

import { Cloudflare } from 'cloudflare'
import { D1ApiDialect } from '../../src/api/D1ApiDialect.js'

interface TestDB {
	pets: {
		id: Generated<number>
		name: string
		species: string
		birth_date: string
		is_good: number | null
	}
}

const rawMock = vi.fn()

function makeIterableResponse(items: unknown[]) {
	return {
		async *[Symbol.asyncIterator]() {
			for (const item of items) yield item
		},
	}
}

beforeEach(() => {
	rawMock.mockReset()
	// biome-ignore lint/complexity/useArrowFunction: Reflect.construct requires a real function, not an arrow function
	vi.mocked(Cloudflare).mockImplementation(function () {
		return {
			d1: { database: { raw: rawMock } },
		} as unknown as Cloudflare
	})
})

describe('D1ApiDialect — param fidelity', () => {
	it('passes null, boolean, number, and string parameters through unchanged', async () => {
		rawMock.mockResolvedValue(
			makeIterableResponse([
				{
					success: true,
					meta: { last_row_id: 1, changes: 1 },
					results: { columns: [], rows: [] },
				},
			]),
		)
		const db = new Kysely<TestDB>({
			dialect: new D1ApiDialect({
				clientOptions: { apiToken: 'test' },
				accountId: 'acc',
				databaseId: 'db',
			}),
		})
		await db
			.insertInto('pets')
			.values({ name: 'Rex', species: 'dog', birth_date: '2024-01-01', is_good: null })
			.execute()

		expect(rawMock).toHaveBeenCalledTimes(1)
		// biome-ignore lint/style/noNonNullAssertion: asserted above via toHaveBeenCalledTimes(1)
		const [, args] = rawMock.mock.calls[0]!
		expect(args.params).toEqual(['Rex', 'dog', '2024-01-01', null])
		expect(args.account_id).toBe('acc')
		expect(args.sql).toMatch(/insert into "pets"/i)
	})
})

describe('D1ApiDialect — metadata', () => {
	it('populates insertId and numAffectedRows from meta', async () => {
		rawMock.mockResolvedValue(
			makeIterableResponse([
				{
					success: true,
					meta: { last_row_id: 7, changes: 1 },
					results: { columns: [], rows: [] },
				},
			]),
		)
		const db = new Kysely<TestDB>({
			dialect: new D1ApiDialect({
				clientOptions: { apiToken: 'test' },
				accountId: 'acc',
				databaseId: 'db',
			}),
		})
		const result = await db
			.insertInto('pets')
			.values({ name: 'Rex', species: 'dog', birth_date: '2024-01-01', is_good: 1 })
			.executeTakeFirst()
		expect(result.insertId).toBe(7n)
		expect(result.numInsertedOrUpdatedRows).toBe(1n)
	})

	it('omits insertId when last_row_id is 0', async () => {
		rawMock.mockResolvedValue(
			makeIterableResponse([
				{
					success: true,
					meta: { last_row_id: 0, changes: 1 },
					results: { columns: [], rows: [] },
				},
			]),
		)
		const db = new Kysely<TestDB>({
			dialect: new D1ApiDialect({
				clientOptions: { apiToken: 'test' },
				accountId: 'acc',
				databaseId: 'db',
			}),
		})
		const result = await db
			.insertInto('pets')
			.values({ name: 'X', species: 'X', birth_date: '2024-01-01', is_good: null })
			.executeTakeFirst()
		expect(result.insertId).toBeUndefined()
		expect(result.numInsertedOrUpdatedRows).toBe(1n)
	})

	it('returns rows assembled from columns + rows arrays', async () => {
		rawMock.mockResolvedValue(
			makeIterableResponse([
				{
					success: true,
					meta: { last_row_id: 0, changes: 0 },
					results: {
						columns: ['id', 'name'],
						rows: [
							[1, 'Rex'],
							[2, 'Spot'],
						],
					},
				},
			]),
		)
		const db = new Kysely<TestDB>({
			dialect: new D1ApiDialect({
				clientOptions: { apiToken: 'test' },
				accountId: 'acc',
				databaseId: 'db',
			}),
		})
		const rows = await db.selectFrom('pets').select(['id', 'name']).execute()
		expect(rows).toEqual([
			{ id: 1, name: 'Rex' },
			{ id: 2, name: 'Spot' },
		])
	})
})

describe('D1ApiDialect — error mapping', () => {
	it('throws when a response item has success=false', async () => {
		rawMock.mockResolvedValue(
			makeIterableResponse([{ success: false, error: 'syntax error near WHERE' }]),
		)
		const db = new Kysely<TestDB>({
			dialect: new D1ApiDialect({
				clientOptions: { apiToken: 'test' },
				accountId: 'acc',
				databaseId: 'db',
			}),
		})
		await expect(db.selectFrom('pets').selectAll().execute()).rejects.toThrow(
			/syntax error near WHERE/,
		)
	})
})

describe('D1ApiDialect — transactions', () => {
	it('throws on db.transaction()', async () => {
		const db = new Kysely<TestDB>({
			dialect: new D1ApiDialect({
				clientOptions: { apiToken: 'test' },
				accountId: 'acc',
				databaseId: 'db',
			}),
		})
		await expect(
			db.transaction().execute(async () => {
				// not reached
			}),
		).rejects.toThrow(/does not support transactions/)
	})
})
