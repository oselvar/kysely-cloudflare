import {
	type CompiledQuery,
	type DatabaseConnection,
	type DatabaseIntrospector,
	type Dialect,
	type Driver,
	type Kysely,
	type QueryResult,
	SqliteAdapter,
	SqliteIntrospector,
	SqliteQueryCompiler,
} from 'kysely'

export type DOSqliteDialectConfig = {
	readonly sql: SqlStorage
}

export class DOSqliteDialect implements Dialect {
	constructor(private readonly config: DOSqliteDialectConfig) {}

	createAdapter(): SqliteAdapter {
		return new SqliteAdapter()
	}

	createDriver(): Driver {
		return new DOSqliteDriver(this.config)
	}

	createQueryCompiler(): SqliteQueryCompiler {
		return new SqliteQueryCompiler()
	}

	createIntrospector(db: Kysely<unknown>): DatabaseIntrospector {
		return new SqliteIntrospector(db)
	}
}

class DOSqliteDriver implements Driver {
	constructor(private readonly config: DOSqliteDialectConfig) {}

	async init(): Promise<void> {}

	async acquireConnection(): Promise<DatabaseConnection> {
		return new DOSqliteConnection(this.config)
	}

	async beginTransaction(): Promise<void> {
		throw new Error(
			'DOSqliteDialect: db.transaction() is not supported on Durable Objects. ' +
				'Use withDoTransaction(state.storage, db, txn => { ... }) instead. ' +
				'See https://github.com/oselvar/kysely-cloudflare#transactions for why.',
		)
	}

	async commitTransaction(): Promise<void> {
		throw new Error('DOSqliteDialect: db.transaction() is not supported on Durable Objects.')
	}

	async rollbackTransaction(): Promise<void> {
		throw new Error('DOSqliteDialect: db.transaction() is not supported on Durable Objects.')
	}

	async releaseConnection(): Promise<void> {}
	async destroy(): Promise<void> {}
}

class DOSqliteConnection implements DatabaseConnection {
	constructor(private readonly config: DOSqliteDialectConfig) {}

	async executeQuery<R>(compiledQuery: CompiledQuery): Promise<QueryResult<R>> {
		const cursor = this.config.sql.exec(
			compiledQuery.sql,
			...(compiledQuery.parameters as unknown[]),
		)
		const rows = cursor.toArray() as R[]
		const rowsWritten = cursor.rowsWritten
		if (rowsWritten > 0) {
			const metaRow = this.config.sql
				.exec('SELECT changes() AS changes, last_insert_rowid() AS id')
				.one() as { changes: number; id: number }
			return {
				insertId: metaRow.id > 0 ? BigInt(metaRow.id) : undefined,
				numAffectedRows: metaRow.changes > 0 ? BigInt(metaRow.changes) : undefined,
				rows,
			}
		}
		return { rows }
	}

	// biome-ignore lint/correctness/useYield: generator required by DatabaseConnection interface
	async *streamQuery<R>(): AsyncIterableIterator<QueryResult<R>> {
		throw new Error('DOSqliteDialect does not support streaming')
	}
}
