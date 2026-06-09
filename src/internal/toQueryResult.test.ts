import { describe, expect, it } from 'vitest'
import { toQueryResult } from './toQueryResult.js'

describe('toQueryResult', () => {
	it('returns rows from results', () => {
		const out = toQueryResult<{ id: number }>({ results: [{ id: 1 }, { id: 2 }] })
		expect(out.rows).toEqual([{ id: 1 }, { id: 2 }])
		expect(out.insertId).toBeUndefined()
		expect(out.numAffectedRows).toBeUndefined()
	})

	it('returns insertId as BigInt when last_row_id is present', () => {
		const out = toQueryResult({ meta: { last_row_id: 42, changes: 1 } })
		expect(out.insertId).toBe(42n)
		expect(out.numAffectedRows).toBe(1n)
	})

	it('omits numAffectedRows when changes is 0', () => {
		const out = toQueryResult({ meta: { last_row_id: 0, changes: 0 } })
		expect(out.numAffectedRows).toBeUndefined()
	})

	it('omits insertId when last_row_id is null or undefined', () => {
		expect(toQueryResult({ meta: { last_row_id: null, changes: 1 } }).insertId).toBeUndefined()
		expect(toQueryResult({ meta: { changes: 1 } }).insertId).toBeUndefined()
	})

	it('omits insertId when last_row_id is 0 (DELETE / UPDATE)', () => {
		expect(toQueryResult({ meta: { last_row_id: 0, changes: 1 } }).insertId).toBeUndefined()
	})

	it('handles missing meta and missing results', () => {
		const out = toQueryResult({})
		expect(out.rows).toEqual([])
		expect(out.insertId).toBeUndefined()
		expect(out.numAffectedRows).toBeUndefined()
	})
})
