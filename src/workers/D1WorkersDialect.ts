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
import { toQueryResult } from '../internal/toQueryResult.js'

export type D1WorkersDialectConfig = {
	readonly database: D1Database
}

export class D1WorkersDialect implements Dialect {
	constructor(private readonly config: D1WorkersDialectConfig) {}

	createAdapter(): SqliteAdapter {
		return new SqliteAdapter()
	}

	createDriver(): Driver {
		return new D1WorkersDriver(this.config)
	}

	createQueryCompiler(): SqliteQueryCompiler {
		return new SqliteQueryCompiler()
	}

	createIntrospector(db: Kysely<unknown>): DatabaseIntrospector {
		return new SqliteIntrospector(db)
	}
}

class D1WorkersDriver implements Driver {
	constructor(private readonly config: D1WorkersDialectConfig) {}

	async init(): Promise<void> {}

	async acquireConnection(): Promise<DatabaseConnection> {
		return new D1WorkersConnection(this.config)
	}

	async beginTransaction(conn: DatabaseConnection): Promise<void> {
		await (conn as D1WorkersConnection).beginTransaction()
	}

	async commitTransaction(conn: DatabaseConnection): Promise<void> {
		await (conn as D1WorkersConnection).commitTransaction()
	}

	async rollbackTransaction(conn: DatabaseConnection): Promise<void> {
		await (conn as D1WorkersConnection).rollbackTransaction()
	}

	async releaseConnection(): Promise<void> {}
	async destroy(): Promise<void> {}
}

class D1WorkersConnection implements DatabaseConnection {
	private buffer: D1PreparedStatement[] | null = null

	constructor(private readonly config: D1WorkersDialectConfig) {}

	async executeQuery<R>(compiledQuery: CompiledQuery): Promise<QueryResult<R>> {
		const stmt = this.config.database
			.prepare(compiledQuery.sql)
			.bind(...(compiledQuery.parameters as unknown[]))

		if (this.buffer !== null) {
			this.buffer.push(stmt)
			return { rows: [] }
		}

		const result = await stmt.all<Record<string, unknown>>()
		assertNoError(result)
		return toQueryResult<R>(result)
	}

	async beginTransaction(): Promise<void> {
		if (this.buffer !== null) {
			throw new Error('D1WorkersDialect: nested transactions are not supported')
		}
		this.buffer = []
	}

	async commitTransaction(): Promise<void> {
		if (this.buffer === null) {
			throw new Error('D1WorkersDialect: no active transaction to commit')
		}
		const buffered = this.buffer
		this.buffer = null
		if (buffered.length === 0) return
		const results = await this.config.database.batch(buffered)
		for (const result of results) assertNoError(result)
	}

	async rollbackTransaction(): Promise<void> {
		if (this.buffer === null) {
			throw new Error('D1WorkersDialect: no active transaction to roll back')
		}
		this.buffer = null
	}

	// biome-ignore lint/correctness/useYield: generator required by DatabaseConnection interface
	async *streamQuery<R>(): AsyncIterableIterator<QueryResult<R>> {
		throw new Error('D1WorkersDialect does not support streaming')
	}
}

function assertNoError(result: { readonly error?: string }): void {
	if (result.error) throw new Error(result.error)
}
