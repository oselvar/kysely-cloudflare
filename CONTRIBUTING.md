# Contributing

## Prerequisites

- [Node.js](https://nodejs.org/) >= 18
- [pnpm](https://pnpm.io/)

## Setup

```bash
git clone https://github.com/oselvar/kysely-cloudflare.git
cd kysely-cloudflare
pnpm install
```

## Development

### Build

```bash
pnpm build
```

Compiles `src/` to `dist/` (one folder per subpath export: `dist/workers`, `dist/do`, `dist/api`).

### Test

```bash
pnpm test
```

Runs Vitest. The `D1WorkersDialect` and `DOSqliteDialect` suites execute inside real workerd via `@cloudflare/vitest-plugin`. The `D1ApiDialect` suite stubs the `cloudflare` SDK and runs in-process.

### Typecheck

```bash
pnpm typecheck
```

Uses [`@typescript/native-preview`](https://www.npmjs.com/package/@typescript/native-preview) (`tsgo`) for fast typecheck. Build/declarations still use stock `tsc` via `pnpm build`.

### Example app

The example reads `CLOUDFLARE_API_TOKEN` from `example/.env`, which is rendered from `example/.env.template` by the [1Password CLI](https://developer.1password.com/docs/cli/) (`op`). Sign in once with `op signin`, then:

```bash
cd example
pnpm secrets          # render .env from 1Password (op inject -i .env.template -o .env -f)
pnpm db:create        # one-time: create the D1 database (paste the id into wrangler.toml)
pnpm db:migrate       # apply migrations to the remote D1
pnpm db:seed          # seed three demo pets via the REST API
pnpm query            # print the seeded rows
pnpm worker:deploy    # deploy the Worker (named worker:deploy to avoid colliding with `pnpm deploy`)
```

`database_id` is read from `wrangler.toml`; `account_id` is auto-discovered via `cloudflare.accounts.list()` (set `CLOUDFLARE_ACCOUNT_ID` to override).

## Architecture

- `src/workers/` — `D1WorkersDialect`, a Kysely dialect over `D1Database` with buffered-batch transactions.
- `src/do/` — `DOSqliteDialect` (no `db.transaction()` support) + `withDoTransaction(storage, db, txn => ...)` for atomic synchronous blocks inside a Durable Object.
- `src/api/` — `D1ApiDialect`, a Kysely dialect over the Cloudflare D1 REST API.
- `src/internal/` — shared helpers (currently `toQueryResult`).
- `example/` — a deployable Wrangler app demonstrating all three dialects.

## Commit messages

This repository follows [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/). The commit type determines the next version bump and the section the change appears under in `CHANGELOG.md`:

| Type                                                                     | Bump  | Changelog section |
| ------------------------------------------------------------------------ | ----- | ----------------- |
| `feat:`                                                                  | minor | Features          |
| `fix:`                                                                   | patch | Bug Fixes         |
| `perf:`                                                                  | patch | Performance       |
| `refactor:` / `docs:` / `chore:` / `test:` / `build:` / `ci:` / `style:` | none  | hidden by default |
| `feat!:` / `fix!:` / footer `BREAKING CHANGE:`                           | major | Breaking Changes  |

Scope is optional (`feat(workers): ...`). Use the imperative mood in the subject.

## Releasing

We use [release-it](https://github.com/release-it/release-it) with the [`@release-it/conventional-changelog`](https://github.com/release-it/conventional-changelog) plugin. It determines the version bump from the commits since the last tag, prepends a new entry to `CHANGELOG.md`, runs `pnpm build`, publishes to npm, tags, pushes, and creates a GitHub release with the same notes:

```bash
GITHUB_TOKEN=$(gh auth token) pnpm release
```

`GITHUB_TOKEN` is required for the GitHub release step. `gh auth token` reuses your `gh` CLI login.

Dry-run first to preview the bump and changelog entry without touching anything:

```bash
pnpm release --dry-run
```

Force a specific bump if needed: `pnpm release patch`, `pnpm release minor`, `pnpm release major`.
