import { D1WorkersDialect } from '@oselvar/kysely-cloudflare/workers'
import { Kysely } from 'kysely'
import type { Database } from './schema'

interface Env {
	DB: D1Database
	PETS_DO: DurableObjectNamespace
}

export default {
	async fetch(req: Request, env: Env): Promise<Response> {
		const url = new URL(req.url)
		if (url.pathname === '/pets') {
			const db = new Kysely<Database>({ dialect: new D1WorkersDialect({ database: env.DB }) })
			const pets = await db.selectFrom('pets').selectAll().execute()
			return Response.json(pets)
		}
		if (url.pathname === '/pets-do') {
			const id = env.PETS_DO.idFromName('singleton')
			return env.PETS_DO.get(id).fetch(req)
		}
		return new Response('Not found. Try /pets or /pets-do.', { status: 404 })
	},
}

export { PetsDO } from './PetsDO'
