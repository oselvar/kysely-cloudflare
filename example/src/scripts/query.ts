import { D1ApiDialect } from '@oselvar/kysely-cloudflare/api'
import { Kysely } from 'kysely'
import type { Database } from '../schema'

const { CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_DATABASE_ID } = process.env
if (!CLOUDFLARE_API_TOKEN || !CLOUDFLARE_ACCOUNT_ID || !CLOUDFLARE_DATABASE_ID) {
	throw new Error(
		'Set CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_DATABASE_ID before running query.',
	)
}

const db = new Kysely<Database>({
	dialect: new D1ApiDialect({
		clientOptions: { apiToken: CLOUDFLARE_API_TOKEN },
		accountId: CLOUDFLARE_ACCOUNT_ID,
		databaseId: CLOUDFLARE_DATABASE_ID,
	}),
})

const pets = await db.selectFrom('pets').selectAll().orderBy('id').execute()
console.table(pets)
