import { D1ApiDialect } from '@oselvar/kysely-cloudflare/api'
import { Kysely } from 'kysely'
import type { Database } from '../schema'

const { CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_DATABASE_ID } = process.env
if (!CLOUDFLARE_API_TOKEN || !CLOUDFLARE_ACCOUNT_ID || !CLOUDFLARE_DATABASE_ID) {
	throw new Error(
		'Set CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_DATABASE_ID before running seed.',
	)
}

const db = new Kysely<Database>({
	dialect: new D1ApiDialect({
		clientOptions: { apiToken: CLOUDFLARE_API_TOKEN },
		accountId: CLOUDFLARE_ACCOUNT_ID,
		databaseId: CLOUDFLARE_DATABASE_ID,
	}),
})

await db
	.insertInto('pets')
	.values([
		{ name: 'Rex', species: 'dog', birth_date: '2022-04-15' },
		{ name: 'Whiskers', species: 'cat', birth_date: '2021-11-02' },
		{ name: 'Polly', species: 'parrot', birth_date: '2020-07-19' },
	])
	.execute()

console.log('Seeded 3 pets.')
