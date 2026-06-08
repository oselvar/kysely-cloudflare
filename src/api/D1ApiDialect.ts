import { type ClientOptions, Cloudflare } from 'cloudflare'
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

export type D1ApiDialectConfig = {
	readonly clientOptions: ClientOptions
	readonly accountId: string
	readonly databaseId: string
}

export class D1ApiDialect implements Dialect {
	constructor(private readonly config: D1ApiDialectConfig) {}

	createAdapter(): SqliteAdapter {
		return new SqliteAdapter()
	}

	createDriver(): Driver {
		return new D1ApiDriver(this.config)
	}

	createQueryCompiler(): SqliteQueryCompiler {
		return new SqliteQueryCompiler()
	}

	createIntrospector(db: Kysely<unknown>): DatabaseIntrospector {
		return new SqliteIntrospector(db)
	}
}

class D1ApiDriver implements Driver {
	private cloudflare: Cloudflare | undefined

	constructor(private readonly config: D1ApiDialectConfig) {}

	async init(): Promise<void> {
		this.cloudflare = new Cloudflare(this.config.clientOptions)
	}

	async acquireConnection(): Promise<DatabaseConnection> {
		if (!this.cloudflare) {
			throw new Error('D1ApiDialect: driver not initialized')
		}
		return new D1ApiConnection(this.cloudflare, this.config.accountId, this.config.databaseId)
	}

	async beginTransaction(): Promise<void> {
		throw new Error(
			'D1ApiDialect: the D1 REST API does not support transactions. ' +
				'Use D1WorkersDialect (in a Worker) or DOSqliteDialect (in a Durable Object) for transactional code.',
		)
	}

	async commitTransaction(): Promise<void> {
		throw new Error('D1ApiDialect: the D1 REST API does not support transactions.')
	}

	async rollbackTransaction(): Promise<void> {
		throw new Error('D1ApiDialect: the D1 REST API does not support transactions.')
	}

	async releaseConnection(): Promise<void> {}
	async destroy(): Promise<void> {
		this.cloudflare = undefined
	}
}

class D1ApiConnection implements DatabaseConnection {
	constructor(
		private readonly cloudflare: Cloudflare,
		private readonly accountId: string,
		private readonly databaseId: string,
	) {}

	async executeQuery<O>(compiledQuery: CompiledQuery): Promise<QueryResult<O>> {
		const responsePage = await this.cloudflare.d1.database.raw(this.databaseId, {
			account_id: this.accountId,
			sql: compiledQuery.sql,
			// FIX vs the original CloudflareDialect: pass parameters through unchanged.
			// The REST API accepts JSON primitives (null / boolean / number / string).
			// The SDK types params as string[] but the API accepts any JSON primitive.
			params: compiledQuery.parameters as string[],
		})

		const rows: O[] = []
		let insertId: bigint | undefined
		let numAffectedRows: bigint | undefined

		for await (const item of responsePage as AsyncIterable<{
			success: boolean
			error?: string
			meta?: { last_row_id?: number | null; changes?: number }
			results?: { columns?: string[]; rows?: unknown[][] }
		}>) {
			if (!item.success) {
				throw new Error(item.error ?? 'Cloudflare D1 query failed')
			}
			// FIX vs the original: populate insertId / numAffectedRows from meta.
			if (item.meta) {
				if (
					item.meta.last_row_id !== undefined &&
					item.meta.last_row_id !== null &&
					item.meta.last_row_id > 0
				) {
					insertId = BigInt(item.meta.last_row_id)
				}
				if (item.meta.changes !== undefined && item.meta.changes > 0) {
					numAffectedRows = BigInt(item.meta.changes)
				}
			}
			if (item.results?.rows?.length && item.results.columns?.length) {
				const columns = item.results.columns
				for (const row of item.results.rows) {
					const rowObject = columns.reduce((acc, column, index) => {
						;(acc as Record<string, unknown>)[column] = row[index]
						return acc
					}, {} as O)
					rows.push(rowObject)
				}
			}
		}

		return { rows, insertId, numAffectedRows }
	}

	// biome-ignore lint/correctness/useYield: generator required by DatabaseConnection interface
	async *streamQuery<R>(): AsyncIterableIterator<QueryResult<R>> {
		throw new Error('D1ApiDialect does not support streaming')
	}
}
