import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { D1ApiDialect } from '@oselvar/kysely-cloudflare/api'
import { Cloudflare } from 'cloudflare'
import { Kysely } from 'kysely'
import { parse as parseToml } from 'smol-toml'
import type { Database } from '../schema'

const here = dirname(fileURLToPath(import.meta.url))
const wranglerToml = resolve(here, '..', '..', 'wrangler.toml')

type WranglerConfig = {
	d1_databases?: ReadonlyArray<{ binding: string; database_id: string }>
}

function readDatabaseIdFromWrangler(binding: string): string {
	const config = parseToml(readFileSync(wranglerToml, 'utf8')) as WranglerConfig
	const entry = config.d1_databases?.find((d) => d.binding === binding)
	if (!entry) {
		throw new Error(`No [[d1_databases]] entry with binding="${binding}" in ${wranglerToml}`)
	}
	return entry.database_id
}

async function resolveAccountId(
	cloudflare: Cloudflare,
	override: string | undefined,
): Promise<string> {
	if (override) return override
	const page = await cloudflare.accounts.list()
	const first = page.result[0]
	if (!first) {
		throw new Error(
			'No Cloudflare accounts visible to this API token. Set CLOUDFLARE_ACCOUNT_ID explicitly.',
		)
	}
	return first.id
}

export async function openDb(): Promise<Kysely<Database>> {
	const apiToken = process.env.CLOUDFLARE_API_TOKEN
	if (!apiToken) {
		throw new Error('Set CLOUDFLARE_API_TOKEN before running this script.')
	}
	const cloudflare = new Cloudflare({ apiToken })
	const accountId = await resolveAccountId(cloudflare, process.env.CLOUDFLARE_ACCOUNT_ID)
	const databaseId = process.env.CLOUDFLARE_DATABASE_ID ?? readDatabaseIdFromWrangler('DB')
	return new Kysely<Database>({
		dialect: new D1ApiDialect({
			clientOptions: { apiToken },
			accountId,
			databaseId,
		}),
	})
}
