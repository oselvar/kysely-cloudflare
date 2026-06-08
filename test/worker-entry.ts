import { DurableObject } from 'cloudflare:workers'

export class TestDO extends DurableObject {}

export default {
  async fetch(): Promise<Response> {
    return new Response('test entry')
  },
}
