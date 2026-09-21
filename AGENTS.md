# AGENTS.md

Kannwas is a supervised, provider-agnostic runner for an agentic **ticket** pipeline. Tickets move
through stages; each transition runs a narrow agent that does one job and reports. A supervising
daemon owns all state. It is not a Kanban tool — a board is one way to view a pipeline, and the core
has no concept of a column or a swimlane.

This file is the single source of instruction. Tool-specific files exist only to point here.

## Requirements

- **Bun ≥ 1.4** — the runtime. Nothing else is needed; there is no Node fallback.

## Commands

```bash
bun install            # dependencies
bun run dev            # run in the foreground, restart on change
bun test               # tests (a builtin — there is no `test` script)
bun run lint           # biome: formatting and lint rules in one pass
bun run lint:fix       # the same, applying every safe fix
bun run typecheck      # tsc --noEmit; tsc never emits, it only checks
bun run build:dev      # a binary for this machine → dist/kannwas
bun run build:release  # a binary for each of the eight supported platforms
```

## Layout

Feature-first. One folder per domain concept, each with an `index.ts` nothing reaches past.

```
src/
  db/sqlite/         schema, connection, migrations — all dialect-specific
  <component>/
    entry-points/    doors, named for the mechanism: cli/, daemon/
    domain/          flows first (start/, cancel/), services second (lease/)
    data-access/     intent-named queries over db/sqlite/schema
    adapters/        implementations of contract.ts (integration components only)
    contract.ts      what an adapter must provide
    index.ts         the public interface
  cli/               parser, registry, and commands that span components
  shared/            globals/, utils/ — knows nothing about components
  main.ts            composition root
```

A folder inside a component is a **concept** unless it is `entry-points/`, `domain/`,
`data-access/` or `adapters/`. Files are named for their concept — `lease/lease.ts`, never
`lease/index.ts`.

## Rules

1. Every component has an `index.ts`; nothing imports past it into another component's internals.
2. `db/sqlite/schema` is imported only from a `data-access/` folder.
3. No module imports its own component's barrel — siblings go by direct path, or the chain cycles.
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

Named exports only, no default exports. `adapters/` stays out of the barrel chain so `main.ts`
remains the only place an adapter is named.

## Style

**Biome is the formatter and the linter**, configured in `biome.json` — there is no Prettier and no
ESLint, and adding either would mean two tools fighting over the same files. Run `bun run lint`
before committing; `lint:fix` applies every safe fix, and unsafe ones are never applied automatically.

Lint runs the **`all` preset at `error` severity**, so anything reported blocks the commit rather
than scrolling past as a warning. Three rules are switched off, each because it contradicts a
decision already made:

| Rule | Why it is off |
| --- | --- |
| `suspicious/noConsole` | this is a CLI — printing to stdout is the product |
| `performance/noAwaitInLoops` | sequential compilation is deliberate; parallel cross-compiles fight over the same runtime downloads |
| `style/noTernary` | a ternary was chosen over `if`/`else` on purpose in `build.ts` |

Turning a rule off means adding a row here with the reason. A rule disabled without one is a rule
nobody can re-evaluate later.

- **Bun APIs, never `node:` imports.** `Bun.file()`, `Bun.Glob`, `Bun.spawn`, `Bun.$`, `bun:sqlite`.
  The `node:` compatibility layer exists for ported code; this project is not ported.
- TypeScript, `strict`, no semicolons, single quotes.
- Types live with the concept that owns them: `start.types.ts`, never a shared `types.ts`.
- Concept folders singular (`lease/`), containers plural (`adapters/`, `utils/`).
- Role suffixes follow cardinality: `lease.types.ts` holds several types, so it is plural.
- Name only what the path has not already said: `db/sqlite/schema/run.ts`, not `run.schema.ts`.

## Testing

- `bun test`. **Bun-native APIs only** — `mock()`, `spyOn()`, `mock.module()`, `setSystemTime()`.
  The `vi` and `jest` globals exist as migration shims and are not used here; `jest.useFakeTimers()`
  in particular behaves differently from Jest and would mislead.
- Tests live beside what they test as `*.spec.ts`. There is no `test/` directory.
- Prefer **component tests**: drive a component through its `index.ts` against a real in-memory
  SQLite with fake adapters injected, rather than isolating every function.
- Slow tests touching the real filesystem, a real git repository or a real binary are named
  `*.int.spec.ts` and gated behind `process.env.KANNWAS_IT`.
- Fakes are real implementations of a contract (`adapters/fake/`), not mocks. Entity builders live
  in `<component>/data-access/*.fixtures.ts` and build entity data, never values shaped for one test.
- Never call a real provider, a real network, or a real model in a test.

## Dependencies

Caret plus a complete version — `"^1.4.2"`. Never `"latest"`, never a bare major. Look the current
version up rather than guessing. Bun is the runtime, not a dependency.

## Contributing

Three commands gate every change. All three must pass before anything is committed — not most of
them, and not "it was already failing":

```bash
bun run lint        # clean, including formatting
bun run typecheck   # silent
bun test            # green
```

`lint` fails on warnings as well as errors, so there is no tier of finding you are allowed to leave
behind. If a rule is wrong for this project, turn it off in `biome.json` and add a row to the table
in *Style* saying why — do not work around it in the code, and do not silence it inline.

**One commit per concern.** A change that touches the build, the docs and a convention is three
commits, not one. Splitting costs a minute; an unrelated change buried in a large commit costs
whoever has to revert or bisect it later.

Commit messages follow [Conventional Commits](https://www.conventionalcommits.org) and are **single
line only** — no body, no bullet points, no trailers of any kind. The subject says what changes for
the user, not where the code moved. Reasoning belongs in the pull request or the design notes, not
in the log.

```
chore: set up the bun and typescript toolchain
fix: prevent a second agent starting on a card that is already running
```

Types: `feat`, `fix`, `chore`, `ci`, `refactor`, `spike`.

## Boundaries

- **Nothing listens.** No HTTP server, no socket, no port. The CLI and the daemon talk through
  durable rows in SQLite. Do not add a listener.
- **The technology budget is nearly spent**: the binary, an embedded SQLite file, and the board
  tool. No queue, no cache, no second database, no process manager.
- **Agents report; the daemon writes.** No agent mutates board state directly.
- Never commit a secret, and never put one in a config file — configuration names environment
  variables, it does not hold values.
