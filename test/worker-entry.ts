import { DurableObject } from 'cloudflare:workers'

export class TestDO extends DurableObject {
	// The DOSqliteDialect tests use runInDurableObject(stub, async (instance, state) => { ... })
	// and operate directly on state.storage.sql, so the DO body itself stays minimal.
	async fetch(): Promise<Response> {
		return new Response('test do')
	}
}

export default {
	async fetch(): Promise<Response> {
		return new Response('test entry')
	},
}
