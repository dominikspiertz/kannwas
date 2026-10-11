# AGENTS.md

Kannwas is a supervised, provider-agnostic runner for an agentic **ticket** pipeline. Tickets move
through stages; each transition runs a narrow agent that does one job and reports. A supervising
daemon owns all state. It is not a Kanban tool: the core has no concept of a column or a swimlane.

This file is the single source of instruction. Tool-specific files exist only to point here.

## Requirements

**Bun ≥ 1.4** — the runtime. There is no Node fallback.

## Commands

```bash
bun install            # dependencies
bun run dev            # run in the foreground, restart on change
bun test               # tests (a builtin — there is no `test` script)
bun run lint           # biome: formatting and lint rules in one pass
bun run lint:fix       # the same, applying every safe fix
bun run typecheck      # tsc --noEmit
bun run build:dev      # a binary for this machine → dist/kannwas
bun run build:release  # a binary for each of the eight supported platforms
```

## Contributing

All three must pass before anything is committed:

```bash
bun run lint
bun run typecheck
bun test
```

`lint` fails on warnings as well as errors. If a rule is wrong for a pattern of files, turn it off
for that pattern in `biome.json` — never work around it in the code. A single file that needs an
exception carries a `biome-ignore` comment with its reason; `biome.json` names patterns, never
one file.

**One commit per concern.** A change touching the build, the docs and a convention is three
commits. A dependency is installed in the commit of the feature that first uses it, never in a
commit of its own. A commit stands on its own: it ships something a caller or user can use, not a
piece that waits for its neighbour.

Commit messages follow [Conventional Commits](https://www.conventionalcommits.org) and are **single
line only** — no body, no bullet points, no trailers. The subject says what changes for the user,
not where the code moved.

```
chore: set up the bun and typescript toolchain
fix: prevent a second agent starting on a card that is already running
```

Types: `feat`, `fix`, `chore`, `ci`, `refactor`, `spike`.

## Layout

Feature-first. One folder per domain concept, each with an `index.ts` nothing reaches past. Place
every new file by this tree and its naming rules; never invent a structure.

```
src/
  db/sqlite/         schema, connection, migrations — all dialect-specific
  <component>/
    entry-points/    doors, named for the mechanism: cli/, daemon/
    domain/          flows first (start/, cancel/), services second (lease/)
    data-access/     `<entity>-repository.ts`: intent-named queries over db/sqlite/schema
    adapters/        implementations of contract.ts (integration components only)
    contract.ts      what an adapter must provide
    index.ts         the public interface
  cli/               parser, registry, and commands that span components
  shared/            errors/, utils/ — knows nothing about components
  assets/            static files shipped in the binary; `build.ts` embeds it, `assetsDir` finds it
  main.ts            composition root
```

A folder inside a component is a **concept** unless it is `entry-points/`, `domain/`,
`data-access/` or `adapters/`. Files are named for their concept — `lease/lease.ts`, never
`lease/index.ts`.

## Rules

1. Every component has an `index.ts`; nothing imports past it into another component's internals.
2. `db/sqlite/schema` is imported only from a `data-access/` folder.
3. No module imports its own component's barrel — siblings go by direct path.
4. Only `main.ts` names a concrete adapter.
5. `daemon/` imports components; no component imports `daemon/`.
6. `shared/` never imports a component.
7. No `index.ts` contains logic.

`src/imports.spec.ts` enforces all seven. If it fails, the layout is wrong, not the test.

## Exports

Leaf barrels curate with named exports; barrels above forward with `export *`.

```ts
// domain/start/index.ts   — the gate
export { startRun } from './start'
export type { StartInput } from './start.types'

// domain/index.ts         — plumbing
export * from './start'
```

Named exports only, no default exports. `adapters/` stays out of the barrel chain.

## Style

Biome is both formatter and linter, configured in `biome.json`. No Prettier, no ESLint. Lint runs
the `all` preset at `error` severity; `suspicious/noConsole`, `performance/noAwaitInLoops` and
`style/noTernary` are the only rules switched off.

- **Bun APIs, never `node:` imports** — `Bun.file()`, `Bun.Glob`, `Bun.spawn`, `Bun.$`, `bun:sqlite`.
  One exception: `rename` in `shared/utils/file/file.ts`, because Bun has no rename API.
- TypeScript, `strict`, no semicolons, single quotes.
- Destructure whenever possible — parameters, results, objects — and keep lines short but readable.
- Never retype a member another type owns. Derive a function's types from it —
  `Parameters<typeof fn>[1]`, `ReturnType<typeof fn>` — narrow with `Pick`/`Omit`, add only new members.
- `interface` over `type` for object shapes, composed with `extends` (also `Omit`/`Pick`), never `&`.
  `type` only for unions, mapped/conditional types, function signatures and bare aliases.
- Errors: the base `AppError` is in `shared/errors/`; a specific error extends it beside the flow that
  throws it (`lease.errors.ts`). Domain throws operational errors, data-access lets the DB throw.
- No type assertions: no `as X`, no `as const`, no `<X>value`. Annotate the declaration with a type
  derived from its consumer (`Parameters<typeof fn>[]`), fix the type at its source, or validate
  unknown input with a schema. `satisfies` is allowed.
- No `enum`. A fixed set of named states is a const object with PascalCase members and a derived
  type, in the owning concept's `.types.ts`: `export const ConfigState = { Empty: 'empty' } as const`
  and `export type ConfigState = (typeof ConfigState)[keyof typeof ConfigState]`. That is the only
  place `as const` is allowed. Use `ConfigState.Empty`, never the string `'empty'`.
- Call a library's own API inline. No local wrappers around it (`duration()`, `section()`): a reader
  should see the library call, even when that repeats a line.
- Spread what the body does not name: `({ now, ttl, ...lease })`, then `{ ...lease, expiresAt }`.
- Object arguments are `payload` (data to write), `input` (what a flow is asked), `options`
  (optional tuning) or `command` (a dequeued command). `props` is React-only; never `params`/`dto`.
- Import by the shortest path that is not a deep import: if a barrel exports it, use the barrel.
- Types live with the concept that owns them: `start.types.ts`, never a shared `types.ts`.
- Finders are `find<What>By<Key>` with the property taken as the key: `findLeaseByTicketId`, never
  `findLeaseByTicket`.
- Concept folders singular (`lease/`), containers plural (`adapters/`, `utils/`).
- Role suffixes follow cardinality: `lease.types.ts` holds several types, so it is plural.
- Name only what the path has not already said: `db/sqlite/schema/run.ts`, not `run.schema.ts`.

## Testing

- **Bun-native APIs only** — `mock()`, `spyOn()`, `mock.module()`, `setSystemTime()`. The `vi` and
  `jest` globals are migration shims and are not used here.
- Tests live beside what they test as `*.spec.ts`. There is no `test/` directory.
- Prefer **component tests**: drive a component through its `index.ts` against a real in-memory
  SQLite with fake adapters injected.
- A test that runs its target for real, with nothing mocked, is named `*.int.spec.ts` — a reader
  knows from the filename alone where mocking is expected and where it isn't. Naming only: it runs
  in the same `bun test` as everything else, no separate command, no gate.
- Fakes are real implementations of a contract (`adapters/fake/`), not mocks. Entity builders live
  in `<component>/data-access/*.fixtures.ts` and build entity data, never values shaped for one test.
- The top-level `describe` is the file under test (`'lease'`); a nested `describe` per exported
  function (`'acquireLease'`) holds its cases, even when there is only one.
- Arrange, act, assert, blank lines between the stages. A body of two lines or fewer has no blank
  line; a longer one has one before the assertion. The act is never inside `expect(...)`: wrap a
  throwing call in a named closure (`const acquireAgain = () => …`) and pass it by name.
- Multi-line text output is pinned with `toMatchInlineSnapshot()`, filled by
  `bun test --update-snapshots` — never a string literal or an array of lines.
- Many inputs to one behaviour are a table: `it.each([[description, input], …])('refuses %s', …)`, one
  `it` body per behaviour — never a `forEach` inside a test. Declare named constants for table numbers.
- Assert a thrown error with the matcher: `toThrow(Class)` or `toThrow(expect.objectContaining({ … }))`.
  No `try`/`catch` helpers, no wrapper utilities the test framework already covers.
- **Time**: `freezeClock()` in `beforeEach` returns the frozen `Date.now()`, `advanceClock(ms)` moves
  it, `restoreClock()` in `afterEach` (`shared/utils/testing/clock`). Never a literal timestamp, never
  a direct `setSystemTime`.
- Never call a real provider, a real network, or a real model in a test.

## Dependencies

Reach for a maintained package before writing a helper for a solved problem (durations, dates,
semver, slugs). Compare candidates on awkward inputs first; write only the thin check the package
leaves out.

Caret plus a complete version — `"^1.4.2"`. Never `"latest"`, never a bare major. Look the current
version up rather than guessing. Bun is the runtime, not a dependency.

## Boundaries

- **Nothing listens.** No HTTP server, no socket, no port. The CLI and the daemon talk through
  durable rows in SQLite.
- **The technology budget is nearly spent**: the binary, an embedded SQLite file, and the board
  tool. No queue, no cache, no second database, no process manager.
- **Agents report; the daemon writes.** No agent mutates board state directly.
- Never commit a secret, and never put one in a config file — configuration names environment
  variables, it does not hold values.
