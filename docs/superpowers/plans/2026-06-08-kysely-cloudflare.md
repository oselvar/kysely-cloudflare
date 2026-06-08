# `@oselvar/kysely-cloudflare` Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build and publish `@oselvar/kysely-cloudflare`, a library of three Kysely dialects for Cloudflare D1 (Workers binding, Durable Object SQLite storage, and the REST API), plus a deployable example app.

**Architecture:** Single pnpm workspace at the repo root, with a deployable example under `example/`. Three subpath exports (`/workers`, `/do`, `/api`) so bundlers can tree-shake unused dependencies. Tests run inside real workerd via `@cloudflare/vitest-pool-workers` for the Worker/DO dialects, and with a stubbed `cloudflare` SDK for the REST API dialect.

**Tech Stack:** TypeScript, [Kysely](https://kysely.dev), [`cloudflare`](https://www.npmjs.com/package/cloudflare) SDK, [Biome](https://biomejs.dev) (lint + format), [Vitest](https://vitest.dev) + [`@cloudflare/vitest-pool-workers`](https://www.npmjs.com/package/@cloudflare/vitest-pool-workers), [`@typescript/native-preview`](https://www.npmjs.com/package/@typescript/native-preview) (for `tsgo` typecheck), [`release-it`](https://github.com/release-it/release-it) + [`@release-it/conventional-changelog`](https://github.com/release-it/conventional-changelog).

**Spec:** `docs/superpowers/specs/2026-06-08-kysely-cloudflare-design.md`

**Existing implementations to port:**
- `D1WorkersDialect` ← `/Users/aslakhellesoy/git/openartmarket/coownable/src/lib/kysely/D1BatchDialect.ts`
- `D1ApiDialect` ← `/Users/aslakhellesoy/git/openartmarket/coownable/src/lib/kysely/cloudflare/CloudflareDialect.ts` (with fixes during port)
- `DOSqliteDialect` and `withDoTransaction`: new (no precedent in `coownable`).

**Release process to mirror:** `/Users/aslakhellesoy/git/oselvar/sveltekit-add-worker-exports/.release-it.json` and `CONTRIBUTING.md`.

---

## File Structure

Created over the course of the plan:

```
kysely-cloudflare/
├── .git/                                  # task 1
├── .gitignore                             # task 1
├── LICENSE                                # task 1
├── README.md                              # task 17
├── CONTRIBUTING.md                        # task 17
├── package.json                           # task 2
├── pnpm-workspace.yaml                    # task 2
├── .pnpmrc.json                           # task 2
├── tsconfig.json                          # task 3
├── tsconfig.build.json                    # task 3
├── biome.json                             # task 3
├── .github/workflows/ci.yml               # task 18
├── .release-it.json                       # task 17
├── src/
│   ├── internal/
│   │   ├── toQueryResult.ts               # task 5
│   │   └── toQueryResult.test.ts          # task 5
│   ├── workers/
│   │   ├── D1WorkersDialect.ts            # task 6-8
│   │   └── index.ts                       # task 8
│   ├── do/
│   │   ├── DOSqliteDialect.ts             # task 9-11
│   │   ├── withDoTransaction.ts           # task 12
│   │   └── index.ts                       # task 12
│   └── api/
│       ├── D1ApiDialect.ts                # task 13-14
│       └── index.ts                       # task 14
├── test/
│   ├── vitest.config.ts                   # task 4
│   ├── wrangler.toml                      # task 4
│   ├── worker-entry.ts                    # task 4 (+task 9 adds TestDO)
│   ├── env.d.ts                           # task 4
│   ├── workers/D1WorkersDialect.test.ts   # task 6-8
│   ├── do/DOSqliteDialect.test.ts         # task 10-11
│   ├── do/withDoTransaction.test.ts       # task 12
│   └── api/D1ApiDialect.test.ts           # task 13-14
└── example/
    ├── package.json                       # task 15
    ├── wrangler.toml                      # task 15
    ├── tsconfig.json                      # task 15
    ├── migrations/0001_create_pets.sql    # task 15
    └── src/
        ├── schema.ts                      # task 15
        ├── worker.ts                      # task 16
        ├── PetsDO.ts                      # task 16
        └── scripts/
            ├── seed.ts                    # task 16
            └── query.ts                   # task 16
```

---

## Task 1: Initialize the git repo with LICENSE and .gitignore

**Files:**
- Create: `.git/` (via `git init`)
- Create: `.gitignore`
- Create: `LICENSE`

- [ ] **Step 1: Initialize git and set the default branch**

Run from `/Users/aslakhellesoy/git/oselvar/kysely-cloudflare`:

```bash
git init -b main
```

Expected: `Initialized empty Git repository in .../kysely-cloudflare/.git/`.

- [ ] **Step 2: Create `.gitignore`**

```
node_modules
dist
.wrangler
*.log
.DS_Store
```

- [ ] **Step 3: Create `LICENSE` (MIT)**

```
MIT License

Copyright (c) 2026 Aslak Hellesoy

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

- [ ] **Step 4: Commit**

```bash
git add .gitignore LICENSE
git commit -m "chore: initialize repository"
```

Expected: one new commit on `main`.

---

## Task 2: Create the root package.json, pnpm-workspace, and install base deps

**Files:**
- Create: `package.json`
- Create: `pnpm-workspace.yaml`
- Create: `.pnpmrc.json`

- [ ] **Step 1: Create `package.json`**

```json
{
  "name": "@oselvar/kysely-cloudflare",
  "version": "0.1.0",
  "description": "Kysely dialects for Cloudflare D1: Workers binding, Durable Object SQLite storage, and the REST API",
  "type": "module",
  "publishConfig": {
    "access": "public"
  },
  "exports": {
    "./workers": {
      "types": "./dist/workers/index.d.ts",
      "import": "./dist/workers/index.js"
    },
    "./do": {
      "types": "./dist/do/index.d.ts",
      "import": "./dist/do/index.js"
    },
    "./api": {
      "types": "./dist/api/index.d.ts",
      "import": "./dist/api/index.js"
    }
  },
  "files": [
    "dist"
  ],
  "license": "MIT",
  "repository": {
    "type": "git",
    "url": "git+https://github.com/oselvar/kysely-cloudflare.git"
  },
  "author": "Aslak Hellesoy <aslak@oselvar.com>",
  "keywords": [
    "kysely",
    "kysely-dialect",
    "cloudflare",
    "d1",
    "durable-objects",
    "workers"
  ],
  "peerDependencies": {
    "@cloudflare/workers-types": ">=4",
    "kysely": ">=0.27"
  },
  "peerDependenciesMeta": {
    "@cloudflare/workers-types": { "optional": true }
  },
  "dependencies": {
    "cloudflare": "^4.0.0"
  },
  "devDependencies": {},
  "scripts": {
    "build": "tsc -p tsconfig.build.json",
    "typecheck": "tsgo --noEmit",
    "test": "vitest run",
    "lint": "biome check .",
    "format": "biome format . --write",
    "prepublishOnly": "tsc -p tsconfig.build.json",
    "release": "release-it"
  }
}
```

- [ ] **Step 2: Create `pnpm-workspace.yaml`**

Mirror the sibling repo (`/Users/aslakhellesoy/git/oselvar/sveltekit-add-worker-exports/pnpm-workspace.yaml`):

```yaml
packages:
  - example
allowBuilds:
  esbuild: true
  workerd: true
approveBuilds: esbuild
```

- [ ] **Step 3: Create `.pnpmrc.json`**

```json
{ "onlyBuiltDependencies": ["esbuild", "workerd"] }
```

- [ ] **Step 4: Install runtime + base devDependencies**

```bash
pnpm add kysely@latest
pnpm add -D typescript@latest @typescript/native-preview@latest \
  @biomejs/biome@latest \
  @cloudflare/workers-types@latest \
  release-it@latest @release-it/conventional-changelog@latest
```

Expected: a `pnpm-lock.yaml` is created. `node_modules/` is populated. `package.json` gains the dev deps. `kysely` moves to `dependencies` — manually edit `package.json` to remove it from `dependencies` (it should only be a peer dep). After editing, run `pnpm install` again to sync the lockfile.

- [ ] **Step 5: Verify**

```bash
pnpm install
ls node_modules/.bin | grep -E 'tsc|tsgo|biome|release-it'
```

Expected: each of `tsc`, `tsgo`, `biome`, `release-it` appears.

- [ ] **Step 6: Commit**

```bash
git add package.json pnpm-workspace.yaml .pnpmrc.json pnpm-lock.yaml
git commit -m "chore: scaffold package.json, workspace, base deps"
```

---

## Task 3: TypeScript and Biome configs

**Files:**
- Create: `tsconfig.json`
- Create: `tsconfig.build.json`
- Create: `biome.json`

- [ ] **Step 1: Create `tsconfig.json` (base for typecheck — includes tests)**

```json
{
  "compilerOptions": {
    "target": "ESNext",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": false,
    "lib": ["ESNext"],
    "types": ["@cloudflare/workers-types"]
  },
  "include": ["src", "test"]
}
```

- [ ] **Step 2: Create `tsconfig.build.json` (extends base; emits to `dist/`)**

```json
{
  "extends": "./tsconfig.json",
  "compilerOptions": {
    "rootDir": "src",
    "outDir": "dist",
    "declaration": true,
    "declarationDir": "dist",
    "emitDeclarationOnly": false,
    "noEmit": false
  },
  "include": ["src"],
  "exclude": ["src/**/*.test.ts"]
}
```

- [ ] **Step 3: Create `biome.json`**

```json
{
  "$schema": "./node_modules/@biomejs/biome/configuration_schema.json",
  "files": {
    "ignoreUnknown": true,
    "includes": ["**", "!dist", "!node_modules", "!**/.wrangler", "!example/migrations/**"]
  },
  "formatter": {
    "enabled": true,
    "indentStyle": "tab",
    "lineWidth": 100
  },
  "linter": {
    "enabled": true,
    "rules": { "recommended": true }
  },
  "javascript": {
    "formatter": {
      "quoteStyle": "single",
      "semicolons": "asNeeded",
      "trailingCommas": "all"
    }
  }
}
```

- [ ] **Step 4: Verify typecheck and lint pass on an empty source tree**

```bash
mkdir -p src
pnpm typecheck
pnpm lint
```

Expected: both succeed (no source files yet, nothing to complain about).

- [ ] **Step 5: Commit**

```bash
git add tsconfig.json tsconfig.build.json biome.json
git commit -m "chore: add typescript and biome configs"
```

---

## Task 4: Set up Vitest with `@cloudflare/vitest-pool-workers`

**Files:**
- Create: `test/vitest.config.ts`
- Create: `test/wrangler.toml`
- Create: `test/worker-entry.ts`
- Create: `test/env.d.ts`

- [ ] **Step 1: Install vitest + pool**

```bash
pnpm add -D vitest@latest @cloudflare/vitest-pool-workers@latest wrangler@latest miniflare@latest
```

- [ ] **Step 2: Create `test/wrangler.toml`**

```toml
name = "kysely-cloudflare-tests"
main = "./worker-entry.ts"
compatibility_date = "2026-01-01"
compatibility_flags = ["nodejs_compat"]

[[d1_databases]]
binding = "DB"
database_name = "test-d1"
database_id = "00000000-0000-0000-0000-000000000000"

[[durable_objects.bindings]]
name = "TEST_DO"
class_name = "TestDO"

[[migrations]]
tag = "v1"
new_sqlite_classes = ["TestDO"]
```

- [ ] **Step 3: Create `test/worker-entry.ts` (minimal — TestDO is added in Task 9)**

```ts
import { DurableObject } from 'cloudflare:workers'

export class TestDO extends DurableObject {}

export default {
  async fetch(): Promise<Response> {
    return new Response('test entry')
  },
}
```

- [ ] **Step 4: Create `test/env.d.ts`**

```ts
declare module 'cloudflare:test' {
  interface ProvidedEnv {
    DB: D1Database
    TEST_DO: DurableObjectNamespace
  }
}
```

- [ ] **Step 5: Create `test/vitest.config.ts`**

```ts
import { defineWorkersConfig } from '@cloudflare/vitest-pool-workers/config'

export default defineWorkersConfig({
  test: {
    include: ['test/**/*.test.ts'],
    poolOptions: {
      workers: {
        wrangler: { configPath: './test/wrangler.toml' },
        miniflare: {
          compatibilityFlags: ['nodejs_compat'],
        },
        singleWorker: true,
      },
    },
  },
})
```

- [ ] **Step 6: Update root `package.json` `test` script to use this config**

Change the `test` script:

```json
"test": "vitest run --config test/vitest.config.ts"
```

- [ ] **Step 7: Verify the test runner boots (no tests yet)**

```bash
pnpm test
```

Expected: vitest reports "No test files found" and exits 0 (or exits 1 with that exact message — that's acceptable; we'll add tests next).

- [ ] **Step 8: Commit**

```bash
git add test/ package.json pnpm-lock.yaml
git commit -m "chore: set up vitest with cloudflare workers pool"
```

---

## Task 5: Implement the shared `toQueryResult` utility (TDD)

**Files:**
- Create: `src/internal/toQueryResult.test.ts`
- Create: `src/internal/toQueryResult.ts`

- [ ] **Step 1: Write the failing test**

`src/internal/toQueryResult.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { toQueryResult } from './toQueryResult'

describe('toQueryResult', () => {
  it('returns rows from results', () => {
    const out = toQueryResult<{ id: number }>({ results: [{ id: 1 }, { id: 2 }] })
    expect(out.rows).toEqual([{ id: 1 }, { id: 2 }])
    expect(out.insertId).toBeUndefined()
    expect(out.numAffectedRows).toBeUndefined()
  })

  it('returns insertId as BigInt when last_row_id is present', () => {
    const out = toQueryResult({ meta: { last_row_id: 42, changes: 1 } })
    expect(out.insertId).toBe(42n)
    expect(out.numAffectedRows).toBe(1n)
  })

  it('omits numAffectedRows when changes is 0', () => {
    const out = toQueryResult({ meta: { last_row_id: 0, changes: 0 } })
    expect(out.numAffectedRows).toBeUndefined()
  })

  it('omits insertId when last_row_id is null or undefined', () => {
    expect(toQueryResult({ meta: { last_row_id: null, changes: 1 } }).insertId).toBeUndefined()
    expect(toQueryResult({ meta: { changes: 1 } }).insertId).toBeUndefined()
  })

  it('handles missing meta and missing results', () => {
    const out = toQueryResult({})
    expect(out.rows).toEqual([])
    expect(out.insertId).toBeUndefined()
    expect(out.numAffectedRows).toBeUndefined()
  })
})
```

Move it under `test/`? No — colocated with the source is fine and matches Vitest defaults. But our `test` script restricts to `test/**`. Update vitest.config.ts to also include `src/**/*.test.ts`:

Edit `test/vitest.config.ts`, change `include`:

```ts
include: ['test/**/*.test.ts', 'src/**/*.test.ts'],
```

- [ ] **Step 2: Run the test to verify it fails**

```bash
pnpm test
```

Expected: vitest fails with "Cannot find module './toQueryResult'".

- [ ] **Step 3: Implement `src/internal/toQueryResult.ts`**

```ts
import type { QueryResult } from 'kysely'

export type SqliteLikeResult = {
  readonly meta?: {
    readonly changes?: number
    readonly last_row_id?: number | null
  }
  readonly results?: readonly unknown[]
}

export function toQueryResult<R>(result: SqliteLikeResult): QueryResult<R> {
  const changes = result.meta?.changes ?? 0
  const lastRowId = result.meta?.last_row_id
  const numAffectedRows = changes > 0 ? BigInt(changes) : undefined
  const insertId = lastRowId === undefined || lastRowId === null ? undefined : BigInt(lastRowId)
  return {
    insertId,
    numAffectedRows,
    rows: ((result.results ?? []) as readonly R[]).slice() as R[],
  }
}
```

- [ ] **Step 4: Run the test to verify it passes**

```bash
pnpm test
```

Expected: 5/5 tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/internal/ test/vitest.config.ts
git commit -m "feat(internal): add toQueryResult shared helper"
```

---

## Task 6: D1WorkersDialect — autocommit insert/select (TDD)

**Files:**
- Create: `test/workers/D1WorkersDialect.test.ts`
- Create: `src/workers/D1WorkersDialect.ts`

- [ ] **Step 1: Write the failing test**

`test/workers/D1WorkersDialect.test.ts`:

```ts
import { env } from 'cloudflare:test'
import { Kysely, type Generated } from 'kysely'
import { beforeEach, describe, expect, it } from 'vitest'
import { D1WorkersDialect } from '../../src/workers/D1WorkersDialect'

interface TestDB {
  items: { id: Generated<number>; name: string }
}

describe('D1WorkersDialect', () => {
  let db: Kysely<TestDB>

  beforeEach(async () => {
    await env.DB.exec('DROP TABLE IF EXISTS items')
    await env.DB.exec(
      'CREATE TABLE items (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE)',
    )
    db = new Kysely<TestDB>({ dialect: new D1WorkersDialect({ database: env.DB }) })
  })

  it('inserts and selects in autocommit mode', async () => {
    await db.insertInto('items').values({ name: 'foo' }).execute()
    const rows = await db.selectFrom('items').select(['id', 'name']).execute()
    expect(rows.map((r) => r.name)).toEqual(['foo'])
  })
})
```

- [ ] **Step 2: Run the test to verify it fails**

```bash
pnpm test
```

Expected: vitest fails with "Cannot find module '../../src/workers/D1WorkersDialect'".

- [ ] **Step 3: Implement minimal `src/workers/D1WorkersDialect.ts`**

Port of `coownable/src/lib/kysely/D1BatchDialect.ts`. Verbatim copy with names changed and `toQueryResult` factored out.

```ts
import {
  type CompiledQuery,
  type DatabaseConnection,
  type DatabaseIntrospector,
  type Dialect,
  type Driver,
  type Kysely,
  type QueryResult,
  SqliteAdapter,
  SqliteIntrospector,
  SqliteQueryCompiler,
} from 'kysely'
import { toQueryResult } from '../internal/toQueryResult'

export type D1WorkersDialectConfig = {
  readonly database: D1Database
}

export class D1WorkersDialect implements Dialect {
  constructor(private readonly config: D1WorkersDialectConfig) {}

  createAdapter(): SqliteAdapter {
    return new SqliteAdapter()
  }

  createDriver(): Driver {
    return new D1WorkersDriver(this.config)
  }

  createQueryCompiler(): SqliteQueryCompiler {
    return new SqliteQueryCompiler()
  }

  createIntrospector(db: Kysely<unknown>): DatabaseIntrospector {
    return new SqliteIntrospector(db)
  }
}

class D1WorkersDriver implements Driver {
  constructor(private readonly config: D1WorkersDialectConfig) {}

  async init(): Promise<void> {}

  async acquireConnection(): Promise<DatabaseConnection> {
    return new D1WorkersConnection(this.config)
  }

  async beginTransaction(conn: DatabaseConnection): Promise<void> {
    await (conn as D1WorkersConnection).beginTransaction()
  }

  async commitTransaction(conn: DatabaseConnection): Promise<void> {
    await (conn as D1WorkersConnection).commitTransaction()
  }

  async rollbackTransaction(conn: DatabaseConnection): Promise<void> {
    await (conn as D1WorkersConnection).rollbackTransaction()
  }

  async releaseConnection(): Promise<void> {}
  async destroy(): Promise<void> {}
}

class D1WorkersConnection implements DatabaseConnection {
  private buffer: D1PreparedStatement[] | null = null

  constructor(private readonly config: D1WorkersDialectConfig) {}

  async executeQuery<R>(compiledQuery: CompiledQuery): Promise<QueryResult<R>> {
    const stmt = this.config.database
      .prepare(compiledQuery.sql)
      .bind(...(compiledQuery.parameters as unknown[]))

    if (this.buffer !== null) {
      this.buffer.push(stmt)
      return { rows: [] }
    }

    const result = await stmt.all<Record<string, unknown>>()
    assertNoError(result)
    return toQueryResult<R>(result)
  }

  async beginTransaction(): Promise<void> {
    if (this.buffer !== null) {
      throw new Error('D1WorkersDialect: nested transactions are not supported')
    }
    this.buffer = []
  }

  async commitTransaction(): Promise<void> {
    if (this.buffer === null) {
      throw new Error('D1WorkersDialect: no active transaction to commit')
    }
    const buffered = this.buffer
    this.buffer = null
    if (buffered.length === 0) return
    const results = await this.config.database.batch(buffered)
    for (const result of results) assertNoError(result)
  }

  async rollbackTransaction(): Promise<void> {
    if (this.buffer === null) {
      throw new Error('D1WorkersDialect: no active transaction to roll back')
    }
    this.buffer = null
  }

  async *streamQuery<R>(): AsyncIterableIterator<QueryResult<R>> {
    throw new Error('D1WorkersDialect does not support streaming')
    yield undefined as unknown as QueryResult<R>
  }
}

function assertNoError(result: { readonly error?: string }): void {
  if (result.error) throw new Error(result.error)
}
```

- [ ] **Step 4: Run the test to verify it passes**

```bash
pnpm test
```

Expected: the autocommit test passes.

- [ ] **Step 5: Commit**

```bash
git add src/workers/ test/workers/
git commit -m "feat(workers): add D1WorkersDialect with autocommit"
```

---

## Task 7: D1WorkersDialect — transaction commit, rollback, batch atomicity (TDD)

**Files:**
- Modify: `test/workers/D1WorkersDialect.test.ts`

- [ ] **Step 1: Add the failing tests**

Append inside the `describe('D1WorkersDialect', ...)`:

```ts
it('commits inserts in a transaction via batch', async () => {
  await db.transaction().execute(async (trx) => {
    await trx.insertInto('items').values({ name: 'x' }).execute()
    await trx.insertInto('items').values({ name: 'y' }).execute()
  })
  const rows = await db.selectFrom('items').select(['id', 'name']).orderBy('id').execute()
  expect(rows.map((r) => r.name)).toEqual(['x', 'y'])
})

it('does not insert anything when the transaction is rolled back', async () => {
  await expect(
    db.transaction().execute(async (trx) => {
      await trx.insertInto('items').values({ name: 'x' }).execute()
      throw new Error('boom')
    }),
  ).rejects.toThrow('boom')
  const rows = await db.selectFrom('items').select(['id', 'name']).execute()
  expect(rows).toHaveLength(0)
})

it('rolls back the entire batch when one statement fails', async () => {
  await db.insertInto('items').values({ name: 'existing' }).execute()
  await expect(
    db.transaction().execute(async (trx) => {
      await trx.insertInto('items').values({ name: 'newone' }).execute()
      await trx.insertInto('items').values({ name: 'existing' }).execute() // UNIQUE violation
    }),
  ).rejects.toThrow()
  const rows = await db.selectFrom('items').select(['id', 'name']).orderBy('id').execute()
  expect(rows.map((r) => r.name)).toEqual(['existing'])
})

it('returns empty rows for SELECTs inside a transaction (documented limitation)', async () => {
  await db.transaction().execute(async (trx) => {
    await trx.insertInto('items').values({ name: 'a' }).execute()
    const rows = await trx.selectFrom('items').selectAll().execute()
    // buffered — nothing was sent to D1 yet, so the SELECT sees nothing
    expect(rows).toEqual([])
  })
  const after = await db.selectFrom('items').selectAll().execute()
  expect(after.map((r) => r.name)).toEqual(['a'])
})
```

- [ ] **Step 2: Run the tests**

```bash
pnpm test
```

Expected: all four new tests pass (the Driver methods already exist from Task 6). If any fail, fix the dialect in `src/workers/D1WorkersDialect.ts` before continuing.

- [ ] **Step 3: Commit**

```bash
git add test/workers/D1WorkersDialect.test.ts
git commit -m "test(workers): cover transactions, rollback, atomicity, in-txn SELECT"
```

---

## Task 8: D1WorkersDialect — insertId / numAffectedRows + index export (TDD)

**Files:**
- Modify: `test/workers/D1WorkersDialect.test.ts`
- Create: `src/workers/index.ts`

- [ ] **Step 1: Add the failing test**

Append inside the same `describe`:

```ts
it('returns insertId and numAffectedRows in autocommit mode', async () => {
  const result = await db.insertInto('items').values({ name: 'autocommit' }).executeTakeFirst()
  expect(result.insertId).toBeDefined()
  expect(result.numInsertedOrUpdatedRows).toBe(1n)
})
```

- [ ] **Step 2: Run the test**

```bash
pnpm test
```

Expected: passes (the existing dialect already returns these via `toQueryResult`).

- [ ] **Step 3: Create `src/workers/index.ts`**

```ts
export { D1WorkersDialect, type D1WorkersDialectConfig } from './D1WorkersDialect'
```

- [ ] **Step 4: Verify build**

```bash
pnpm build
ls dist/workers
```

Expected: `dist/workers/index.js`, `dist/workers/index.d.ts`, `dist/workers/D1WorkersDialect.js`, `dist/workers/D1WorkersDialect.d.ts` all present.

- [ ] **Step 5: Commit**

```bash
git add src/workers/index.ts test/workers/D1WorkersDialect.test.ts
git commit -m "feat(workers): export D1WorkersDialect and cover insertId/numAffectedRows"
```

---

## Task 9: Wire up TestDO so DO tests can run

**Files:**
- Modify: `test/worker-entry.ts`

- [ ] **Step 1: Replace `test/worker-entry.ts`**

```ts
import { DurableObject } from 'cloudflare:workers'

export class TestDO extends DurableObject {
  // The DOSqliteDialect tests use runInDurableObject(stub, async (instance, state) => { ... })
  // and operate directly on state.storage.sql, so the DO body itself stays empty.
  async fetch(): Promise<Response> {
    return new Response('test do')
  }
}

export default {
  async fetch(): Promise<Response> {
    return new Response('test entry')
  },
}
```

- [ ] **Step 2: Verify it compiles**

```bash
pnpm typecheck
```

Expected: passes.

- [ ] **Step 3: Commit**

```bash
git add test/worker-entry.ts
git commit -m "chore(test): add TestDO class for DO dialect tests"
```

---

## Task 10: DOSqliteDialect — autocommit insert/select (TDD)

**Files:**
- Create: `test/do/DOSqliteDialect.test.ts`
- Create: `src/do/DOSqliteDialect.ts`

- [ ] **Step 1: Write the failing test**

`test/do/DOSqliteDialect.test.ts`:

```ts
import { env, runInDurableObject } from 'cloudflare:test'
import { Kysely, type Generated } from 'kysely'
import { describe, expect, it } from 'vitest'
import { DOSqliteDialect } from '../../src/do/DOSqliteDialect'

interface TestDB {
  items: { id: Generated<number>; name: string }
}

function getStub() {
  return env.TEST_DO.get(env.TEST_DO.idFromName(crypto.randomUUID()))
}

describe('DOSqliteDialect', () => {
  it('inserts and selects in autocommit mode', async () => {
    const stub = getStub()
    await runInDurableObject(stub, async (_instance, state) => {
      state.storage.sql.exec('DROP TABLE IF EXISTS items')
      state.storage.sql.exec(
        'CREATE TABLE items (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE)',
      )
      const db = new Kysely<TestDB>({
        dialect: new DOSqliteDialect({ sql: state.storage.sql }),
      })
      await db.insertInto('items').values({ name: 'foo' }).execute()
      const rows = await db.selectFrom('items').select(['id', 'name']).execute()
      expect(rows.map((r) => r.name)).toEqual(['foo'])
    })
  })
})
```

- [ ] **Step 2: Run the test to verify it fails**

```bash
pnpm test
```

Expected: fails with "Cannot find module '../../src/do/DOSqliteDialect'".

- [ ] **Step 3: Implement `src/do/DOSqliteDialect.ts`**

```ts
import {
  type CompiledQuery,
  type DatabaseConnection,
  type DatabaseIntrospector,
  type Dialect,
  type Driver,
  type Kysely,
  type QueryResult,
  SqliteAdapter,
  SqliteIntrospector,
  SqliteQueryCompiler,
} from 'kysely'

export type DOSqliteDialectConfig = {
  readonly sql: SqlStorage
}

export class DOSqliteDialect implements Dialect {
  constructor(private readonly config: DOSqliteDialectConfig) {}

  createAdapter(): SqliteAdapter {
    return new SqliteAdapter()
  }

  createDriver(): Driver {
    return new DOSqliteDriver(this.config)
  }

  createQueryCompiler(): SqliteQueryCompiler {
    return new SqliteQueryCompiler()
  }

  createIntrospector(db: Kysely<unknown>): DatabaseIntrospector {
    return new SqliteIntrospector(db)
  }
}

class DOSqliteDriver implements Driver {
  constructor(private readonly config: DOSqliteDialectConfig) {}

  async init(): Promise<void> {}

  async acquireConnection(): Promise<DatabaseConnection> {
    return new DOSqliteConnection(this.config)
  }

  async beginTransaction(): Promise<void> {
    throw new Error(
      'DOSqliteDialect: db.transaction() is not supported on Durable Objects. ' +
        'Use withDoTransaction(state.storage, db, txn => { ... }) instead. ' +
        'See https://github.com/oselvar/kysely-cloudflare#transactions for why.',
    )
  }

  async commitTransaction(): Promise<void> {
    throw new Error('DOSqliteDialect: db.transaction() is not supported on Durable Objects.')
  }

  async rollbackTransaction(): Promise<void> {
    throw new Error('DOSqliteDialect: db.transaction() is not supported on Durable Objects.')
  }

  async releaseConnection(): Promise<void> {}
  async destroy(): Promise<void> {}
}

class DOSqliteConnection implements DatabaseConnection {
  constructor(private readonly config: DOSqliteDialectConfig) {}

  async executeQuery<R>(compiledQuery: CompiledQuery): Promise<QueryResult<R>> {
    const cursor = this.config.sql.exec(
      compiledQuery.sql,
      ...(compiledQuery.parameters as unknown[]),
    )
    const rows = cursor.toArray() as R[]
    const rowsWritten = cursor.rowsWritten
    if (rowsWritten > 0) {
      const idRow = this.config.sql.exec('SELECT last_insert_rowid() AS id').one() as {
        id: number
      }
      return {
        insertId: idRow.id > 0 ? BigInt(idRow.id) : undefined,
        numAffectedRows: BigInt(rowsWritten),
        rows,
      }
    }
    return { rows }
  }

  async *streamQuery<R>(): AsyncIterableIterator<QueryResult<R>> {
    throw new Error('DOSqliteDialect does not support streaming')
    yield undefined as unknown as QueryResult<R>
  }
}
```

- [ ] **Step 4: Run the test**

```bash
pnpm test
```

Expected: the autocommit test passes.

- [ ] **Step 5: Commit**

```bash
git add src/do/DOSqliteDialect.ts test/do/DOSqliteDialect.test.ts
git commit -m "feat(do): add DOSqliteDialect with autocommit"
```

---

## Task 11: DOSqliteDialect — db.transaction() throws (TDD)

**Files:**
- Modify: `test/do/DOSqliteDialect.test.ts`

- [ ] **Step 1: Add the failing test**

Append inside the same `describe`:

```ts
it('throws on db.transaction() with a clear pointer to withDoTransaction', async () => {
  const stub = getStub()
  await runInDurableObject(stub, async (_instance, state) => {
    state.storage.sql.exec('DROP TABLE IF EXISTS items')
    state.storage.sql.exec('CREATE TABLE items (id INTEGER PRIMARY KEY, name TEXT)')
    const db = new Kysely<TestDB>({
      dialect: new DOSqliteDialect({ sql: state.storage.sql }),
    })
    await expect(
      db.transaction().execute(async (trx) => {
        await trx.insertInto('items').values({ name: 'x' }).execute()
      }),
    ).rejects.toThrow(/withDoTransaction/)
  })
})

it('returns insertId and numAffectedRows after an insert', async () => {
  const stub = getStub()
  await runInDurableObject(stub, async (_instance, state) => {
    state.storage.sql.exec('DROP TABLE IF EXISTS items')
    state.storage.sql.exec(
      'CREATE TABLE items (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL)',
    )
    const db = new Kysely<TestDB>({
      dialect: new DOSqliteDialect({ sql: state.storage.sql }),
    })
    const result = await db.insertInto('items').values({ name: 'foo' }).executeTakeFirst()
    expect(result.insertId).toBe(1n)
    expect(result.numInsertedOrUpdatedRows).toBe(1n)
  })
})
```

- [ ] **Step 2: Run the tests**

```bash
pnpm test
```

Expected: both pass (the implementation from Task 10 already does both).

- [ ] **Step 3: Commit**

```bash
git add test/do/DOSqliteDialect.test.ts
git commit -m "test(do): cover db.transaction() throw and insertId/numAffectedRows"
```

---

## Task 12: `withDoTransaction` helper (TDD) + DO subpath export

**Files:**
- Create: `test/do/withDoTransaction.test.ts`
- Create: `src/do/withDoTransaction.ts`
- Create: `src/do/index.ts`

- [ ] **Step 1: Write the failing tests**

`test/do/withDoTransaction.test.ts`:

```ts
import { env, runInDurableObject } from 'cloudflare:test'
import { Kysely, type Generated } from 'kysely'
import { describe, expect, it } from 'vitest'
import { DOSqliteDialect } from '../../src/do/DOSqliteDialect'
import { withDoTransaction } from '../../src/do/withDoTransaction'

interface TestDB {
  items: { id: Generated<number>; name: string }
}

function getStub() {
  return env.TEST_DO.get(env.TEST_DO.idFromName(crypto.randomUUID()))
}

function makeDb(state: DurableObjectState): Kysely<TestDB> {
  state.storage.sql.exec('DROP TABLE IF EXISTS items')
  state.storage.sql.exec(
    'CREATE TABLE items (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE)',
  )
  return new Kysely<TestDB>({ dialect: new DOSqliteDialect({ sql: state.storage.sql }) })
}

describe('withDoTransaction', () => {
  it('commits two inserts atomically', async () => {
    const stub = getStub()
    await runInDurableObject(stub, async (_instance, state) => {
      const db = makeDb(state)
      withDoTransaction(state.storage, db, (txn) => {
        txn.run(db.insertInto('items').values({ name: 'x' }))
        txn.run(db.insertInto('items').values({ name: 'y' }))
      })
      const rows = await db.selectFrom('items').select(['id', 'name']).orderBy('id').execute()
      expect(rows.map((r) => r.name)).toEqual(['x', 'y'])
    })
  })

  it('rolls back when the closure throws', async () => {
    const stub = getStub()
    await runInDurableObject(stub, async (_instance, state) => {
      const db = makeDb(state)
      expect(() =>
        withDoTransaction(state.storage, db, (txn) => {
          txn.run(db.insertInto('items').values({ name: 'x' }))
          throw new Error('boom')
        }),
      ).toThrow('boom')
      const rows = await db.selectFrom('items').selectAll().execute()
      expect(rows).toEqual([])
    })
  })

  it('reads see writes earlier in the same closure', async () => {
    const stub = getStub()
    await runInDurableObject(stub, async (_instance, state) => {
      const db = makeDb(state)
      const seen = withDoTransaction(state.storage, db, (txn) => {
        txn.run(db.insertInto('items').values({ name: 'a' }))
        txn.run(db.insertInto('items').values({ name: 'b' }))
        return txn.all<{ name: string }>(db.selectFrom('items').select('name').orderBy('name'))
      })
      expect(seen.map((r) => r.name)).toEqual(['a', 'b'])
    })
  })

  it('txn.one() returns a single row', async () => {
    const stub = getStub()
    await runInDurableObject(stub, async (_instance, state) => {
      const db = makeDb(state)
      const row = withDoTransaction(state.storage, db, (txn) => {
        txn.run(db.insertInto('items').values({ name: 'only' }))
        return txn.one<{ name: string }>(db.selectFrom('items').select('name'))
      })
      expect(row).toEqual({ name: 'only' })
    })
  })

  it('returns the closure return value', async () => {
    const stub = getStub()
    await runInDurableObject(stub, async (_instance, state) => {
      const db = makeDb(state)
      const out = withDoTransaction(state.storage, db, () => 42)
      expect(out).toBe(42)
    })
  })

  it('reports numAffectedRows and insertId from txn.run', async () => {
    const stub = getStub()
    await runInDurableObject(stub, async (_instance, state) => {
      const db = makeDb(state)
      const result = withDoTransaction(state.storage, db, (txn) =>
        txn.run(db.insertInto('items').values({ name: 'one' })),
      )
      expect(result.numAffectedRows).toBe(1)
      expect(result.insertId).toBe(1)
    })
  })
})
```

- [ ] **Step 2: Run the tests to verify they fail**

```bash
pnpm test
```

Expected: fails with "Cannot find module '../../src/do/withDoTransaction'".

- [ ] **Step 3: Implement `src/do/withDoTransaction.ts`**

```ts
import type { Compilable, Kysely } from 'kysely'

export interface DurableObjectStorageLike {
  readonly sql: SqlStorage
  transactionSync<T>(closure: () => T): T
}

export interface DoTxn<DB> {
  /** Execute a write (INSERT / UPDATE / DELETE / DDL). */
  run<Q extends Compilable<unknown>>(query: Q): { numAffectedRows: number; insertId: number }
  /** Execute a SELECT and return all rows. */
  all<R>(query: Compilable<R>): R[]
  /** Execute a SELECT expected to return exactly one row. Throws if the cursor has zero or many. */
  one<R>(query: Compilable<R>): R
  /** Reference to the Kysely instance the txn was bound to. */
  readonly db: Kysely<DB>
}

export function withDoTransaction<DB, T>(
  storage: DurableObjectStorageLike,
  db: Kysely<DB>,
  closure: (txn: DoTxn<DB>) => T,
): T {
  return storage.transactionSync(() => {
    const txn: DoTxn<DB> = {
      db,
      run(query) {
        const compiled = query.compile()
        const cursor = storage.sql.exec(compiled.sql, ...compiled.parameters)
        const numAffectedRows = cursor.rowsWritten
        const insertId =
          numAffectedRows > 0
            ? Number(
                (storage.sql.exec('SELECT last_insert_rowid() AS id').one() as { id: number }).id,
              )
            : 0
        return { numAffectedRows, insertId }
      },
      all(query) {
        const compiled = query.compile()
        return storage.sql
          .exec(compiled.sql, ...compiled.parameters)
          .toArray() as never
      },
      one(query) {
        const compiled = query.compile()
        return storage.sql.exec(compiled.sql, ...compiled.parameters).one() as never
      },
    }
    return closure(txn)
  })
}
```

- [ ] **Step 4: Create `src/do/index.ts`**

```ts
export { DOSqliteDialect, type DOSqliteDialectConfig } from './DOSqliteDialect'
export {
  withDoTransaction,
  type DoTxn,
  type DurableObjectStorageLike,
} from './withDoTransaction'
```

- [ ] **Step 5: Run the tests**

```bash
pnpm test
```

Expected: all 6 `withDoTransaction` tests pass.

- [ ] **Step 6: Verify build**

```bash
pnpm build
ls dist/do
```

Expected: `dist/do/index.{js,d.ts}`, `dist/do/DOSqliteDialect.{js,d.ts}`, `dist/do/withDoTransaction.{js,d.ts}` all present.

- [ ] **Step 7: Commit**

```bash
git add src/do/withDoTransaction.ts src/do/index.ts test/do/withDoTransaction.test.ts
git commit -m "feat(do): add withDoTransaction helper with Kysely-aware sync closure"
```

---

## Task 13: D1ApiDialect — port with parameter-fidelity fix (TDD)

**Files:**
- Create: `test/api/D1ApiDialect.test.ts`
- Create: `src/api/D1ApiDialect.ts`

The existing implementation (`coownable/src/lib/kysely/cloudflare/CloudflareDialect.ts`) does `params.map(p => (p as object)?.toString())`. We fix it during port: pass parameters through unchanged.

- [ ] **Step 1: Write the failing tests**

`test/api/D1ApiDialect.test.ts`:

```ts
import { Kysely, type Generated } from 'kysely'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('cloudflare', () => {
  return {
    Cloudflare: vi.fn(),
  }
})

import { Cloudflare } from 'cloudflare'
import { D1ApiDialect } from '../../src/api/D1ApiDialect'

interface TestDB {
  pets: {
    id: Generated<number>
    name: string
    species: string
    birth_date: string
    is_good: number | null
  }
}

const rawMock = vi.fn()

function makeIterableResponse(items: unknown[]) {
  return {
    async *[Symbol.asyncIterator]() {
      for (const item of items) yield item
    },
  }
}

beforeEach(() => {
  rawMock.mockReset()
  vi.mocked(Cloudflare).mockImplementation(
    () =>
      ({
        d1: { database: { raw: rawMock } },
      }) as unknown as Cloudflare,
  )
})

describe('D1ApiDialect — param fidelity', () => {
  it('passes null, boolean, number, and string parameters through unchanged', async () => {
    rawMock.mockResolvedValue(
      makeIterableResponse([
        {
          success: true,
          meta: { last_row_id: 1, changes: 1 },
          results: { columns: [], rows: [] },
        },
      ]),
    )
    const db = new Kysely<TestDB>({
      dialect: new D1ApiDialect({
        clientOptions: { apiToken: 'test' },
        accountId: 'acc',
        databaseId: 'db',
      }),
    })
    await db
      .insertInto('pets')
      .values({ name: 'Rex', species: 'dog', birth_date: '2024-01-01', is_good: null })
      .execute()

    expect(rawMock).toHaveBeenCalledTimes(1)
    const [, args] = rawMock.mock.calls[0]
    expect(args.params).toEqual(['Rex', 'dog', '2024-01-01', null])
    expect(args.account_id).toBe('acc')
    expect(args.sql).toMatch(/insert into "pets"/i)
  })
})
```

- [ ] **Step 2: Run the tests to verify they fail**

```bash
pnpm test
```

Expected: fails with "Cannot find module '../../src/api/D1ApiDialect'".

- [ ] **Step 3: Implement `src/api/D1ApiDialect.ts`**

```ts
import { type ClientOptions, Cloudflare } from 'cloudflare'
import {
  type CompiledQuery,
  type DatabaseConnection,
  type DatabaseIntrospector,
  type Dialect,
  type Driver,
  type Kysely,
  type QueryResult,
  SqliteAdapter,
  SqliteIntrospector,
  SqliteQueryCompiler,
} from 'kysely'

export type D1ApiDialectConfig = {
  readonly clientOptions: ClientOptions
  readonly accountId: string
  readonly databaseId: string
}

export class D1ApiDialect implements Dialect {
  constructor(private readonly config: D1ApiDialectConfig) {}

  createAdapter(): SqliteAdapter {
    return new SqliteAdapter()
  }

  createDriver(): Driver {
    return new D1ApiDriver(this.config)
  }

  createQueryCompiler(): SqliteQueryCompiler {
    return new SqliteQueryCompiler()
  }

  createIntrospector(db: Kysely<unknown>): DatabaseIntrospector {
    return new SqliteIntrospector(db)
  }
}

class D1ApiDriver implements Driver {
  constructor(private readonly config: D1ApiDialectConfig) {}

  async init(): Promise<void> {}

  async acquireConnection(): Promise<DatabaseConnection> {
    return new D1ApiConnection(
      new Cloudflare(this.config.clientOptions),
      this.config.accountId,
      this.config.databaseId,
    )
  }

  async beginTransaction(): Promise<void> {
    throw new Error(
      'D1ApiDialect: the D1 REST API does not support transactions. ' +
        'Use D1WorkersDialect (in a Worker) or DOSqliteDialect (in a Durable Object) for transactional code.',
    )
  }

  async commitTransaction(): Promise<void> {
    throw new Error('D1ApiDialect: the D1 REST API does not support transactions.')
  }

  async rollbackTransaction(): Promise<void> {
    throw new Error('D1ApiDialect: the D1 REST API does not support transactions.')
  }

  async releaseConnection(): Promise<void> {}
  async destroy(): Promise<void> {}
}

class D1ApiConnection implements DatabaseConnection {
  constructor(
    private readonly cloudflare: Cloudflare,
    private readonly accountId: string,
    private readonly databaseId: string,
  ) {}

  async executeQuery<O>(compiledQuery: CompiledQuery): Promise<QueryResult<O>> {
    const responsePage = await this.cloudflare.d1.database.raw(this.databaseId, {
      account_id: this.accountId,
      sql: compiledQuery.sql,
      // FIX vs the original CloudflareDialect: pass parameters through unchanged.
      // The REST API accepts JSON primitives (null / boolean / number / string).
      params: compiledQuery.parameters as unknown[],
    })

    const rows: O[] = []
    let insertId: bigint | undefined
    let numAffectedRows: bigint | undefined

    for await (const item of responsePage as AsyncIterable<{
      success: boolean
      error?: string
      meta?: { last_row_id?: number | null; changes?: number }
      results?: { columns?: string[]; rows?: unknown[][] }
    }>) {
      if (!item.success) {
        throw new Error(item.error ?? 'Cloudflare D1 query failed')
      }
      // FIX vs the original: populate insertId / numAffectedRows from meta.
      if (item.meta) {
        if (item.meta.last_row_id !== undefined && item.meta.last_row_id !== null) {
          insertId = BigInt(item.meta.last_row_id)
        }
        if (item.meta.changes !== undefined && item.meta.changes > 0) {
          numAffectedRows = BigInt(item.meta.changes)
        }
      }
      if (item.results?.rows?.length && item.results.columns?.length) {
        const columns = item.results.columns
        for (const row of item.results.rows) {
          const rowObject = columns.reduce(
            (acc, column, index) => {
              ;(acc as Record<string, unknown>)[column] = row[index]
              return acc
            },
            {} as O,
          )
          rows.push(rowObject)
        }
      }
    }

    return { rows, insertId, numAffectedRows }
  }

  async *streamQuery<R>(): AsyncIterableIterator<QueryResult<R>> {
    throw new Error('D1ApiDialect does not support streaming')
    yield undefined as unknown as QueryResult<R>
  }
}
```

- [ ] **Step 4: Run the tests**

```bash
pnpm test
```

Expected: the param-fidelity test passes.

- [ ] **Step 5: Commit**

```bash
git add src/api/D1ApiDialect.ts test/api/D1ApiDialect.test.ts
git commit -m "feat(api): add D1ApiDialect with parameter-fidelity fix"
```

---

## Task 14: D1ApiDialect — metadata, error, transactions-throw + index export (TDD)

**Files:**
- Modify: `test/api/D1ApiDialect.test.ts`
- Create: `src/api/index.ts`

- [ ] **Step 1: Add the failing tests**

Append to `test/api/D1ApiDialect.test.ts` (outside the first `describe`):

```ts
describe('D1ApiDialect — metadata', () => {
  it('populates insertId and numAffectedRows from meta', async () => {
    rawMock.mockResolvedValue(
      makeIterableResponse([
        {
          success: true,
          meta: { last_row_id: 7, changes: 1 },
          results: { columns: [], rows: [] },
        },
      ]),
    )
    const db = new Kysely<TestDB>({
      dialect: new D1ApiDialect({
        clientOptions: { apiToken: 'test' },
        accountId: 'acc',
        databaseId: 'db',
      }),
    })
    const result = await db
      .insertInto('pets')
      .values({ name: 'Rex', species: 'dog', birth_date: '2024-01-01', is_good: 1 })
      .executeTakeFirst()
    expect(result.insertId).toBe(7n)
    expect(result.numInsertedOrUpdatedRows).toBe(1n)
  })

  it('returns rows assembled from columns + rows arrays', async () => {
    rawMock.mockResolvedValue(
      makeIterableResponse([
        {
          success: true,
          meta: { last_row_id: 0, changes: 0 },
          results: {
            columns: ['id', 'name'],
            rows: [
              [1, 'Rex'],
              [2, 'Spot'],
            ],
          },
        },
      ]),
    )
    const db = new Kysely<TestDB>({
      dialect: new D1ApiDialect({
        clientOptions: { apiToken: 'test' },
        accountId: 'acc',
        databaseId: 'db',
      }),
    })
    const rows = await db.selectFrom('pets').select(['id', 'name']).execute()
    expect(rows).toEqual([
      { id: 1, name: 'Rex' },
      { id: 2, name: 'Spot' },
    ])
  })
})

describe('D1ApiDialect — error mapping', () => {
  it('throws when a response item has success=false', async () => {
    rawMock.mockResolvedValue(
      makeIterableResponse([{ success: false, error: 'syntax error near WHERE' }]),
    )
    const db = new Kysely<TestDB>({
      dialect: new D1ApiDialect({
        clientOptions: { apiToken: 'test' },
        accountId: 'acc',
        databaseId: 'db',
      }),
    })
    await expect(db.selectFrom('pets').selectAll().execute()).rejects.toThrow(
      /syntax error near WHERE/,
    )
  })
})

describe('D1ApiDialect — transactions', () => {
  it('throws on db.transaction()', async () => {
    const db = new Kysely<TestDB>({
      dialect: new D1ApiDialect({
        clientOptions: { apiToken: 'test' },
        accountId: 'acc',
        databaseId: 'db',
      }),
    })
    await expect(
      db.transaction().execute(async () => {
        // not reached
      }),
    ).rejects.toThrow(/does not support transactions/)
  })
})
```

- [ ] **Step 2: Run the tests**

```bash
pnpm test
```

Expected: all four new tests pass.

- [ ] **Step 3: Create `src/api/index.ts`**

```ts
export { D1ApiDialect, type D1ApiDialectConfig } from './D1ApiDialect'
```

- [ ] **Step 4: Verify build**

```bash
pnpm build
ls dist/api
```

Expected: `dist/api/index.{js,d.ts}`, `dist/api/D1ApiDialect.{js,d.ts}`.

- [ ] **Step 5: Commit**

```bash
git add src/api/index.ts test/api/D1ApiDialect.test.ts
git commit -m "feat(api): cover metadata, errors, and transaction-throw; export D1ApiDialect"
```

---

## Task 15: Example app — package, config, schema, migration

**Files:**
- Create: `example/package.json`
- Create: `example/wrangler.toml`
- Create: `example/tsconfig.json`
- Create: `example/migrations/0001_create_pets.sql`
- Create: `example/src/schema.ts`

- [ ] **Step 1: Create `example/package.json`**

```json
{
  "name": "example",
  "version": "0.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "deploy": "wrangler deploy",
    "dev": "wrangler dev",
    "db:create": "wrangler d1 create kysely-cloudflare-example",
    "db:migrate": "wrangler d1 migrations apply DB --remote",
    "db:migrate:local": "wrangler d1 migrations apply DB --local",
    "db:seed": "tsx src/scripts/seed.ts",
    "query": "tsx src/scripts/query.ts"
  },
  "dependencies": {
    "@oselvar/kysely-cloudflare": "workspace:*",
    "cloudflare": "^4.0.0",
    "kysely": "*"
  },
  "devDependencies": {
    "@cloudflare/workers-types": "*",
    "tsx": "^4.0.0",
    "typescript": "*",
    "wrangler": "*"
  }
}
```

- [ ] **Step 2: Create `example/wrangler.toml`**

```toml
name = "kysely-cloudflare-example"
main = "src/worker.ts"
compatibility_date = "2026-01-01"
compatibility_flags = ["nodejs_compat"]

[[d1_databases]]
binding = "DB"
database_name = "kysely-cloudflare-example"
database_id = "REPLACE_ME_AFTER_RUNNING_DB_CREATE"
migrations_dir = "migrations"

[[durable_objects.bindings]]
name = "PETS_DO"
class_name = "PetsDO"

[[migrations]]
tag = "v1"
new_sqlite_classes = ["PetsDO"]
```

- [ ] **Step 3: Create `example/tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ESNext",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "types": ["@cloudflare/workers-types"]
  },
  "include": ["src"]
}
```

- [ ] **Step 4: Create `example/migrations/0001_create_pets.sql`**

```sql
CREATE TABLE pets (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL,
  species    TEXT NOT NULL,
  birth_date TEXT NOT NULL
);
```

- [ ] **Step 5: Create `example/src/schema.ts`**

```ts
import type { Generated } from 'kysely'

export interface Database {
  pets: {
    id: Generated<number>
    name: string
    species: string
    birth_date: string
  }
}
```

- [ ] **Step 6: Install example deps**

```bash
pnpm install
```

Expected: `example/node_modules` populated. `pnpm-lock.yaml` updated.

- [ ] **Step 7: Commit**

```bash
git add example/package.json example/wrangler.toml example/tsconfig.json \
  example/migrations example/src/schema.ts pnpm-lock.yaml
git commit -m "feat(example): scaffold wrangler app with pets schema"
```

---

## Task 16: Example app — worker, DO, seed and query scripts

**Files:**
- Create: `example/src/worker.ts`
- Create: `example/src/PetsDO.ts`
- Create: `example/src/scripts/seed.ts`
- Create: `example/src/scripts/query.ts`

- [ ] **Step 1: Create `example/src/PetsDO.ts`**

```ts
import { DurableObject } from 'cloudflare:workers'
import { Kysely } from 'kysely'
import { DOSqliteDialect, withDoTransaction } from '@oselvar/kysely-cloudflare/do'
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
```

- [ ] **Step 2: Create `example/src/worker.ts`**

```ts
import { Kysely } from 'kysely'
import { D1WorkersDialect } from '@oselvar/kysely-cloudflare/workers'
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
```

- [ ] **Step 3: Create `example/src/scripts/seed.ts`**

Seeds the live D1 via the REST API (the same access path `query.ts` uses), so it works from any machine without `wrangler` exec.

```ts
import { Kysely } from 'kysely'
import { D1ApiDialect } from '@oselvar/kysely-cloudflare/api'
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
```

- [ ] **Step 4: Create `example/src/scripts/query.ts`**

```ts
import { Kysely } from 'kysely'
import { D1ApiDialect } from '@oselvar/kysely-cloudflare/api'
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
```

- [ ] **Step 5: Typecheck the example**

```bash
cd example && pnpm exec tsc --noEmit && cd ..
```

Expected: no errors.

- [ ] **Step 6: Commit**

```bash
git add example/src
git commit -m "feat(example): add worker, PetsDO, seed and query scripts"
```

---

## Task 17: README, CONTRIBUTING, and release-it config

**Files:**
- Create: `README.md`
- Create: `CONTRIBUTING.md`
- Create: `.release-it.json`

- [ ] **Step 1: Create `.release-it.json`**

Verbatim copy from `/Users/aslakhellesoy/git/oselvar/sveltekit-add-worker-exports/.release-it.json`:

```json
{
  "$schema": "https://unpkg.com/release-it/schema/release-it.json",
  "git": {
    "commitMessage": "chore: release v${version}",
    "tagName": "v${version}",
    "tagAnnotation": "Release v${version}",
    "requireCleanWorkingDir": true,
    "requireBranch": "main"
  },
  "npm": { "publish": true },
  "github": { "release": true, "releaseName": "v${version}" },
  "hooks": { "after:bump": "pnpm build" },
  "plugins": {
    "@release-it/conventional-changelog": {
      "preset": { "name": "conventionalcommits" },
      "infile": "CHANGELOG.md",
      "header": "# Changelog"
    }
  }
}
```

- [ ] **Step 2: Create `README.md`**

```markdown
# @oselvar/kysely-cloudflare

[Kysely](https://kysely.dev) dialects for [Cloudflare D1](https://developers.cloudflare.com/d1/) in three flavors: the Workers binding, Durable Object SQLite storage, and the REST API.

## Which dialect should I use?

| Where your code runs                  | Dialect            | Import                                    | Transactions                              |
|---------------------------------------|--------------------|-------------------------------------------|-------------------------------------------|
| Worker with a D1 binding              | `D1WorkersDialect` | `@oselvar/kysely-cloudflare/workers`      | `db.transaction()` (buffered batch)       |
| Durable Object with SQLite storage    | `DOSqliteDialect`  | `@oselvar/kysely-cloudflare/do`           | `withDoTransaction(...)` (sync closure)   |
| Anywhere else (CI, Node scripts, dev) | `D1ApiDialect`     | `@oselvar/kysely-cloudflare/api`          | Not supported                             |

## Install

```sh
pnpm add @oselvar/kysely-cloudflare kysely
```

Optional peer (only when using `/workers` or `/do`):

```sh
pnpm add -D @cloudflare/workers-types
```

## Quick start

### `D1WorkersDialect` — inside a Worker with a D1 binding

```ts
import { Kysely } from 'kysely'
import { D1WorkersDialect } from '@oselvar/kysely-cloudflare/workers'

export default {
  async fetch(req: Request, env: { DB: D1Database }) {
    const db = new Kysely<Database>({ dialect: new D1WorkersDialect({ database: env.DB }) })
    return Response.json(await db.selectFrom('pets').selectAll().execute())
  },
}
```

### `DOSqliteDialect` — inside a Durable Object

```ts
import { DurableObject } from 'cloudflare:workers'
import { Kysely } from 'kysely'
import { DOSqliteDialect, withDoTransaction } from '@oselvar/kysely-cloudflare/do'

export class PetsDO extends DurableObject {
  private db: Kysely<Database>

  constructor(state: DurableObjectState, env: Env) {
    super(state, env)
    this.db = new Kysely<Database>({ dialect: new DOSqliteDialect({ sql: state.storage.sql }) })
  }

  async fetch() {
    return Response.json(await this.db.selectFrom('pets').selectAll().execute())
  }
}
```

### `D1ApiDialect` — from anywhere (scripts, CI, Node)

```ts
import { Kysely } from 'kysely'
import { D1ApiDialect } from '@oselvar/kysely-cloudflare/api'

const db = new Kysely<Database>({
  dialect: new D1ApiDialect({
    clientOptions: { apiToken: process.env.CLOUDFLARE_API_TOKEN },
    accountId: process.env.CLOUDFLARE_ACCOUNT_ID!,
    databaseId: process.env.CLOUDFLARE_DATABASE_ID!,
  }),
})
console.table(await db.selectFrom('pets').selectAll().execute())
```

## Transactions

### `D1WorkersDialect` — buffered batch

D1's binding has no native `BEGIN`/`COMMIT` API. `db.transaction().execute()` buffers prepared statements and dispatches them as one atomic `database.batch()` on commit:

```ts
await db.transaction().execute(async (trx) => {
  await trx.insertInto('pets').values({ name: 'Rex', species: 'dog', birth_date: '2024-01-01' }).execute()
  await trx.insertInto('pets').values({ name: 'Spot', species: 'dog', birth_date: '2023-06-12' }).execute()
})
```

**Caveat:** SELECTs inside the transaction return empty rows until commit (nothing has been sent to D1 yet). Build your transaction body around writes only, or read first and write inside the transaction.

### `DOSqliteDialect` — `withDoTransaction`

`db.transaction()` is intentionally not supported on Durable Objects, because Kysely's async/stepwise transaction model can't be safely bridged to DO's synchronous `state.storage.transactionSync(closure)` primitive — see [`kysely-durable-objects`](https://github.com/jeffwilde/kysely-durable-objects#transactions) for the long version.

Use `withDoTransaction` instead. The closure is **synchronous**; throwing rolls back. Kysely query builders still work — they're compiled and executed on the fly inside the closure:

```ts
import { withDoTransaction } from '@oselvar/kysely-cloudflare/do'

withDoTransaction(state.storage, db, (txn) => {
  txn.run(db.insertInto('pets').values({ name: 'Rex', species: 'dog', birth_date: '2024-01-01' }))
  const dogs = txn.all<Pet>(db.selectFrom('pets').selectAll().where('species', '=', 'dog'))
  if (dogs.length > 5) {
    txn.run(db.deleteFrom('pets').where('species', '=', 'dog'))
  }
})
```

### `D1ApiDialect` — not supported

The D1 REST API does not support transactions. `db.transaction()` throws.

## Example app

A deployable Wrangler app under [`example/`](./example) exercises all three dialects:

- `GET /pets` — uses `D1WorkersDialect` against a D1 binding
- `GET /pets-do` — uses `DOSqliteDialect` and `withDoTransaction` inside a Durable Object
- `pnpm --filter example query` — uses `D1ApiDialect` from your terminal

See [`example/README.md`](./example) (or `wrangler.toml`) for the deploy walkthrough.

## Related libraries

- [`kysely-d1`](https://github.com/aidenwallis/kysely-d1) — the original D1 binding dialect for Kysely; does not batch transactions.
- [`kysely-durable-objects`](https://github.com/jeffwilde/kysely-durable-objects) — same DO transaction safety design (raw-SQL closure); we additionally provide a Kysely-aware `DoTxn` so query-builder type-safety survives inside the transaction.
- [`kysely-d1-api`](https://github.com/tom-sherman/kysely-d1-api) — original inspiration for `D1ApiDialect`.
- [`workers-qb`](https://github.com/G4brym/workers-qb) — non-Kysely query builder; covers D1, DO SQLite, PostgreSQL, BYODB.
- [`drizzle-orm`](https://github.com/drizzle-team/drizzle-orm) — alternative TypeScript ORM with first-class D1/DO support.

## License

MIT
```

- [ ] **Step 3: Create `CONTRIBUTING.md`**

Mirror the structure of `/Users/aslakhellesoy/git/oselvar/sveltekit-add-worker-exports/CONTRIBUTING.md`:

```markdown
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

Runs Vitest. The `D1WorkersDialect` and `DOSqliteDialect` suites execute inside real workerd via `@cloudflare/vitest-pool-workers`. The `D1ApiDialect` suite stubs the `cloudflare` SDK and runs in-process.

### Typecheck

```bash
pnpm typecheck
```

Uses [`@typescript/native-preview`](https://www.npmjs.com/package/@typescript/native-preview) (`tsgo`) for fast typecheck. Build/declarations still use stock `tsc` via `pnpm build`.

### Example app

```bash
cd example
pnpm db:create        # one-time: create the D1 database (paste the id into wrangler.toml)
pnpm db:migrate       # apply migrations to the remote D1
pnpm deploy           # deploy the Worker
```

## Architecture

- `src/workers/` — `D1WorkersDialect`, a Kysely dialect over `D1Database` with buffered-batch transactions.
- `src/do/` — `DOSqliteDialect` (no `db.transaction()` support) + `withDoTransaction(storage, db, txn => ...)` for atomic synchronous blocks inside a Durable Object.
- `src/api/` — `D1ApiDialect`, a Kysely dialect over the Cloudflare D1 REST API.
- `src/internal/` — shared helpers (currently `toQueryResult`).
- `example/` — a deployable Wrangler app demonstrating all three dialects.

## Commit messages

This repository follows [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/). The commit type determines the next version bump and the section the change appears under in `CHANGELOG.md`:

| Type | Bump | Changelog section |
|------|------|-------------------|
| `feat:` | minor | Features |
| `fix:` | patch | Bug Fixes |
| `perf:` | patch | Performance |
| `refactor:` / `docs:` / `chore:` / `test:` / `build:` / `ci:` / `style:` | none | hidden by default |
| `feat!:` / `fix!:` / footer `BREAKING CHANGE:` | major | Breaking Changes |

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
```

- [ ] **Step 4: Lint and typecheck the docs-adjacent code**

```bash
pnpm lint
pnpm typecheck
```

Expected: both succeed.

- [ ] **Step 5: Commit**

```bash
git add README.md CONTRIBUTING.md .release-it.json
git commit -m "docs: add README, CONTRIBUTING, and release-it config"
```

---

## Task 18: GitHub Actions CI

**Files:**
- Create: `.github/workflows/ci.yml`

- [ ] **Step 1: Create `.github/workflows/ci.yml`**

```yaml
name: ci
on:
  pull_request:
  push:
    branches: [main]
jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: pnpm
      - run: pnpm install --frozen-lockfile
      - run: pnpm lint
      - run: pnpm typecheck
      - run: pnpm build
      - run: pnpm test
```

- [ ] **Step 2: Commit**

```bash
git add .github
git commit -m "ci: add PR-check workflow"
```

---

## Task 19: Final verification

- [ ] **Step 1: Run the full local verification chain**

```bash
pnpm install --frozen-lockfile
pnpm lint
pnpm typecheck
pnpm build
pnpm test
```

Expected: all four succeed. `dist/` contains six files per subpath (`{workers,do,api}/index.{js,d.ts}` plus the dialect/helper files).

- [ ] **Step 2: Inspect built artifacts**

```bash
ls dist/workers dist/do dist/api
node -e "import('./dist/workers/index.js').then(m => console.log(Object.keys(m)))"
node -e "import('./dist/do/index.js').then(m => console.log(Object.keys(m)))"
node -e "import('./dist/api/index.js').then(m => console.log(Object.keys(m)))"
```

Expected output (order may vary):
- `workers`: `[ 'D1WorkersDialect' ]`
- `do`: `[ 'DOSqliteDialect', 'withDoTransaction' ]`
- `api`: `[ 'D1ApiDialect' ]`

- [ ] **Step 3: Dry-run release-it**

```bash
GITHUB_TOKEN=$(gh auth token) pnpm release --dry-run
```

Expected: release-it reports the next version bump and a preview of the changelog entry, without publishing.

- [ ] **Step 4: Commit any verification fixes** (if needed)

If any of the above commands produced lint/format diffs, fix them and commit:

```bash
pnpm format
git add -A
git commit -m "chore: format with biome"
```

---

## Done criteria

- All 19 tasks complete and committed on `main`.
- `pnpm install && pnpm lint && pnpm typecheck && pnpm build && pnpm test` all succeed from a clean checkout.
- `dist/` contains six built files (three subpaths × `index.{js,d.ts}` plus the underlying source).
- `release-it --dry-run` previews a clean v0.1.0 release.
- A maintainer can run `wrangler d1 create kysely-cloudflare-example`, paste the id into `example/wrangler.toml`, run `pnpm --filter example db:migrate db:seed deploy`, then `pnpm --filter example query`, and see the seeded pets printed to the terminal.
