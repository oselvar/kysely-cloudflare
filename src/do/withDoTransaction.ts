import type { Compilable, Kysely } from 'kysely'

export interface DurableObjectStorageLike {
	readonly sql: SqlStorage
	transactionSync<T>(closure: () => T): T
}

export interface DoTxn<DB> {
	/** Execute a write (INSERT / UPDATE / DELETE / DDL). */
	run<Q extends Compilable<unknown>>(
		query: Q,
	): { numAffectedRows: number; insertId: number | undefined }
	/** Execute a SELECT and return all rows. */
	all<R>(query: Compilable<R>): R[]
	/** Execute a SELECT expected to return exactly one row. Throws if the cursor has zero or many. */
	one<R>(query: Compilable<R>): R
	/** Reference to the Kysely instance the txn was bound to. */
	readonly db: Kysely<DB>
}

export function withDoTransaction<DB, T>(
	storage: DurableObjectStorageLike,
	db: Kysely<DB>,
	closure: (txn: DoTxn<DB>) => T,
): T {
	return storage.transactionSync(() => {
		const txn: DoTxn<DB> = {
			db,
			run(query) {
				const compiled = query.compile()
				storage.sql.exec(compiled.sql, ...compiled.parameters)
				const metaRow = storage.sql
					.exec('SELECT changes() AS changes, last_insert_rowid() AS id')
					.one() as { changes: number; id: number }
				return {
					numAffectedRows: metaRow.changes,
					insertId: metaRow.id > 0 ? metaRow.id : undefined,
				}
			},
			all(query) {
				const compiled = query.compile()
				return storage.sql.exec(compiled.sql, ...compiled.parameters).toArray() as never
			},
			one(query) {
				const compiled = query.compile()
				return storage.sql.exec(compiled.sql, ...compiled.parameters).one() as never
			},
		}
		return closure(txn)
	})
}
