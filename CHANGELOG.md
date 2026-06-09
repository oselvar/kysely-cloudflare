# Changelog

## [0.2.1](https://github.com/oselvar/kysely-cloudflare/compare/v0.2.0...v0.2.1) (2026-06-09)

### Bug Fixes

* emit Node-compatible ESM with .js extensions on relative imports ([9fdf6f7](https://github.com/oselvar/kysely-cloudflare/commit/9fdf6f7d3de851f82038ae8f69bdcd8ea21287a6))

## 0.2.0 (2026-06-09)

### Features

* **api:** add D1ApiDialect with parameter-fidelity fix ([b4f81e3](https://github.com/oselvar/kysely-cloudflare/commit/b4f81e34f5491e372c20346baf3a4aae3d089b93))
* **api:** cover metadata, errors, and transaction-throw; export D1ApiDialect ([9ede21f](https://github.com/oselvar/kysely-cloudflare/commit/9ede21f741876387b4402ff8439c8ed20d1d301d))
* **do:** add DOSqliteDialect with autocommit ([f3a67db](https://github.com/oselvar/kysely-cloudflare/commit/f3a67dbc9ac7ff8253b5c8846098fa288aa12917))
* **do:** add withDoTransaction helper with Kysely-aware sync closure ([c48a407](https://github.com/oselvar/kysely-cloudflare/commit/c48a4079ac69ad4abebcd550054a09be64c78fd8))
* **example:** add 1Password 'pnpm secrets' workflow and .tool-versions ([0c7eeb1](https://github.com/oselvar/kysely-cloudflare/commit/0c7eeb1231daa1c447ef9994626f6bcf5f4eb327))
* **example:** add worker, PetsDO, seed and query scripts ([72cbe7c](https://github.com/oselvar/kysely-cloudflare/commit/72cbe7ca1b591aabb529a221a8aa72a0d7354a30))
* **example:** derive database_id from wrangler.toml; auto-discover account_id ([d6c52ed](https://github.com/oselvar/kysely-cloudflare/commit/d6c52ed7c383bb7784ddc89e90303053f7d03be9))
* **example:** scaffold wrangler app with pets schema ([1fcab57](https://github.com/oselvar/kysely-cloudflare/commit/1fcab57e8c5a001f22253cb810c201b5617f3d11))
* **internal:** add toQueryResult shared helper ([74ba733](https://github.com/oselvar/kysely-cloudflare/commit/74ba733ac0375cab389e92e8136daa09286409c3))
* **workers:** add D1WorkersDialect with autocommit ([5ec90ec](https://github.com/oselvar/kysely-cloudflare/commit/5ec90ec8637ac22854ceeeb7c912b0d71cd645b4))
* **workers:** export D1WorkersDialect and cover insertId/numAffectedRows ([9ddc774](https://github.com/oselvar/kysely-cloudflare/commit/9ddc77417d3e4eb974d76ed52be8835c7a3710ea))

### Bug Fixes

* **example:** rename deploy → worker:deploy to avoid pnpm subcommand collision ([4083297](https://github.com/oselvar/kysely-cloudflare/commit/4083297c6316ff2680aa314004ad4a5d90131552))
* omit insertId when last_row_id <= 0; reuse Cloudflare client across queries ([16953fe](https://github.com/oselvar/kysely-cloudflare/commit/16953fe4bd9c662f131d936ddd756b6c5086dba5))
* **test:** remove invalid singleThread option from vitest config ([cb64f70](https://github.com/oselvar/kysely-cloudflare/commit/cb64f70f573d304abc3c99c1c4eeaef0f4bf24da))
