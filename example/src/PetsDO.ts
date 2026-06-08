import { DurableObject } from 'cloudflare:workers'
import { DOSqliteDialect, withDoTransaction } from '@oselvar/kysely-cloudflare/do'
import { Kysely } from 'kysely'
import type { Database } from './schema'

interface Env {
	DB: D1Database
	PETS_DO: DurableObjectNamespace
}

export class PetsDO extends DurableObject<Env> {
	private readonly db: Kysely<Database>

	constructor(state: DurableObjectState, env: Env) {
		super(state, env)
		state.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS pets (
        id         INTEGER PRIMARY KEY AUTOINCREMENT,
        name       TEXT NOT NULL,
        species    TEXT NOT NULL,
        birth_date TEXT NOT NULL
      )
    `)
		this.db = new Kysely<Database>({
			dialect: new DOSqliteDialect({ sql: state.storage.sql }),
		})
		// Seed once
		const seeded = state.storage.sql.exec('SELECT COUNT(*) AS c FROM pets').one() as { c: number }
		if (seeded.c === 0) {
			withDoTransaction(state.storage, this.db, (txn) => {
				txn.run(
					this.db
						.insertInto('pets')
						.values({ name: 'Spot', species: 'dog', birth_date: '2022-04-15' }),
				)
				txn.run(
					this.db
						.insertInto('pets')
						.values({ name: 'Mittens', species: 'cat', birth_date: '2023-01-08' }),
				)
			})
		}
	}

	async fetch(): Promise<Response> {
		const pets = await this.db.selectFrom('pets').selectAll().execute()
		return Response.json(pets)
	}
}
