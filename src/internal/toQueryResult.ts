import type { QueryResult } from 'kysely'

export type SqliteLikeResult = {
	readonly meta?: {
		readonly changes?: number
		readonly last_row_id?: number | null
	}
	readonly results?: readonly unknown[]
}

export function toQueryResult<R>(result: SqliteLikeResult): QueryResult<R> {
	const changes = result.meta?.changes ?? 0
	const lastRowId = result.meta?.last_row_id
	const numAffectedRows = changes > 0 ? BigInt(changes) : undefined
	const insertId =
		lastRowId === undefined || lastRowId === null || lastRowId <= 0 ? undefined : BigInt(lastRowId)
	return {
		insertId,
		numAffectedRows,
		rows: ((result.results ?? []) as readonly R[]).slice() as R[],
	}
}
