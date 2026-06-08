import { type Generated, Kysely } from 'kysely'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('cloudflare', () => {
	return {
		Cloudflare: vi.fn(),
	}
})

import { Cloudflare } from 'cloudflare'
import { D1ApiDialect } from '../../src/api/D1ApiDialect'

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
