import { cloudflareTest } from '@cloudflare/vitest-pool-workers'
import { defineConfig } from 'vitest/config'

export default defineConfig({
	test: {
		projects: [
			{
				plugins: [
					cloudflareTest({
						wrangler: { configPath: './test/wrangler.toml' },
						miniflare: {
							compatibilityFlags: ['nodejs_compat'],
						},
					}),
				],
				test: {
					include: ['test/do/**/*.test.ts', 'test/workers/**/*.test.ts', 'src/**/*.test.ts'],
				},
			},
			{
				test: {
					include: ['test/api/**/*.test.ts'],
					environment: 'node',
				},
			},
		],
	},
})
