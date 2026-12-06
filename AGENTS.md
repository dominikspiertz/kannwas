# AGENTS.md

Kannwas is a supervised, harness-agnostic runner for an agentic **ticket** pipeline. Tickets move
through stages; each transition runs a narrow agent that does one job and reports. A supervising
daemon owns all state. It is not a Kanban tool: the core has no concept of a column or a swimlane.

This file is the single source of instruction. Tool-specific files exist only to point here.

## Requirements

**Bun ≥ 1.4** — the runtime. There is no Node fallback.

**Docker with Compose** — the end-to-end checks, which run in the image the repository builds.

## Commands

```bash
bun install            # dependencies
bun run dev            # run in the foreground, restart on change
bun test               # tests (a builtin — there is no `test` script)
bun run lint           # biome: formatting and lint rules in one pass
bun run lint:fix       # the same, applying every safe fix
bun run typecheck      # tsc --noEmit
bun run build:local    # a binary for this machine → dist/kannwas
bun run build:release  # a binary for each of the eight supported platforms
docker compose build   # the image: kannwas, backlog and every harness
docker compose up      # the daemon, and the board at http://localhost:6420
docker compose run --rm kannwas kannwas <command>  # one command while no daemon runs
docker compose exec kannwas kannwas <command>      # a command beside the running daemon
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
fix: prevent a second agent starting on a ticket that is already running
```

Types: `feat`, `fix`, `chore`, `ci`, `docs`, `refactor`, `spike`.

## Layout

Feature-first: one folder per component under `src/components/`, each with an `index.ts` that nothing
reaches past. Design source: the Node.js best-practices list (2026 edition) and its Practica reference
app, last checked 2026-10-16.

```
src/
  components/
    <component>/
      entry-points/    doors, named for the mechanism: cli/, daemon/; one file per command or handler
      domain/          flat files, one per role (below)
      data-access/     <entity>-repository.ts: intent-named queries over db/sqlite/schema
      index.ts         the public interface
  db/                  the neutral door to the store: `export *` of the engine below
  db/sqlite/           the engine: schema, connection, migrations — all dialect-specific
  cli/                 the shape of the command line: the parser, and cli.ts, which maps each component's commands to names and exports `runCli`; error-handler/ is the one place a command's error is judged
  shared/              errors/, utils/ (app, error, file, format, ids, paths, process, regex, separator, zod, testing) — knows nothing about components
  assets/              static files shipped in the binary
  main.ts              runs the command line (`runCli`); the daemon starts from `kannwas up`
```

Name a file for its role. A dash gives the role in the app, a dot names a companion:

| Name | Holds |
| --- | --- |
| `load-config-use-case.ts` | a flow that reads as a short story and calls named steps |
| `parse-config-service.ts` | pure logic a flow calls |
| `config-file-client.ts` | I/O that is not the database |
| `config-schema.ts` | the shape of valid data and every rule a schema can state |
| `run-repository.ts` | queries over one entity; a list that needs a field of another table, such as the ticket's id on the board, may join it |
| `config-schema.types.ts`, `lease-service.types.ts` | types of one file, named after it |
| `config.types.ts`, `config.errors.ts`, `config.fixtures.ts` | types, errors and fixtures of the whole concept, named after it |
| `parse-config-service.spec.ts`, `*.int.spec.ts` | the spec of the file beside it |

A flow calls both services and clients; a service never calls a client. The one exception is the
object that implements an external system: a board's client composes its own config client and
parser, because nothing reaches it except through the registry.

An entry point only adapts: it reads arguments, validates them, calls one flow in `domain/` and prints
the result. Logic a second door could need (the daemon, `doctor`) lives in `domain/`, never in a command.
A flow that spans components belongs to the component that owns the concept; it reaches the others
through their `index.ts`. `main.ts` only runs `runCli`, so no component has its own process entry:
the daemon is the `up` command of `components/daemon`. `cli/` is not a component: it only gives the
command line its shape, and each component exports its own commands from `entry-points/cli`.

Place every new file by this tree; when a case is not covered, ask.

## Rules

1. Every component has an `index.ts`; nothing imports past it into another component's internals.
2. `db/sqlite` and the Drizzle tables are named only by a `data-access/` folder and the SQLite test
   helpers. Everything else imports `db` and reaches the store through `Store`, `openStore`,
   `migrateStore`, `closeStore`, `storeExists`, `locateStore` and `removeStore`, the entity types and the value sets
   (`TicketStatus`, …).
3. No module imports its own component's barrel — siblings go by direct path.
4. A component names the clients of its external systems in one registry file in its `domain/` (`registry-service.ts`). Nothing else does. `doctor` lists its checks in the same file.
5. `components/daemon` may import other components; no other component imports it.
6. `shared/` never imports a component.
7. No `index.ts` contains logic.

No test enforces these rules yet; a review keeps them. A test that does (`src/imports.spec.ts`) is planned: when it exists and fails, the layout is wrong, not the test.

## Exports

A segment's `index.ts` curates named exports; the barrel above it forwards with `export *`.

```ts
// domain/index.ts    — the gate
export { startRun } from './start-run-use-case'
export type { StartInput } from './start-run.types'

// <component>/index.ts — plumbing
export * from './domain'
```

Use named exports.

## Style

Biome formats and lints (`biome.json`); lint runs the `all` preset at `error` severity.

- Use Bun APIs: `Bun.file()`, `Bun.spawn`, `Bun.$`, `bun:sqlite`. The one `node:` import is
  `rename` in `shared/utils/file/file.ts`. Import a Bun symbol that names itself from `'bun'`
  (`CryptoHasher`, `YAML`, `Glob`, `BunFile`, `randomUUIDv7`); call a generic verb through the
  namespace (`Bun.file`, `Bun.write`, `Bun.$`).
- Import by name. A star import (`import * as x`) is for a module a spec spies on, `biome.json` allows it
  in specs only; elsewhere give a clashing name an alias (`openStore as openDbStore`).
- Write TypeScript `strict`, without semicolons, with single quotes, as `const` arrows. Use a
  `function` declaration for an assertion function (`asserts x is T`) and for a function with type
  parameters.
- Destructure parameters, results and objects. Spread what the body does not name. Write the spread
  first in an object literal, so a named key overrides it; Biome has no rule for this, review it.
  The one exception is an object whose key order is the output (`createStages` feeds `config.yaml`).
- Put a blank line before and after a statement that spans several lines, and before a `return` or
  `throw` that follows other statements.
- Keep functions self-contained: a function that holds the store reads what it needs from it, and a
  caller does not fetch rows to hand them down. Pass only what the callee cannot know. A fact several
  functions need lives as state on the row they already load (`ticket.status`), not as a set a caller
  builds.
- Name an operation with the verb its siblings use for that effect (`create*`, `update*`, `find*By*`);
  keep one word per concept across type, function, callback, result, state and spec title
  (`findExecutables`, `FindExecutablesResult`, `ExecutableState.Found`), name a union variant adjective
  first (`MissingCommand`), and never reuse a taken word (`dispatch`, `event`, `judgment`). Answer a
  naming question with the codebase's own words first; an outside convention decides only where the
  code has no word yet. Give the value of one call the same name in code and specs (`latestRuns` from
  `findLatestRuns`), and several values of one kind the shared name plus a prefix (`lastRun`,
  `runBefore`).
- Use these words for the domain, in code, config, messages and docs, and none of their synonyms: an
  **agent** is one narrow job a stage runs; a **harness** is the program that runs an agent
  (`claude-code`, `opencode`), never "provider", "runner" or "adapter"; a **board** is where the
  tickets live; a **ticket** moves through **stages**; a **run** is one agent working on one ticket.
  A file found on the PATH is an **executable**; the one a harness's command drives is its
  `drivenExecutable`. An outside key keeps its own name (`options.binary`).
- Record each fact in one field with one set of values; a new case is a new value
  (`RunStopReason.Stranded`), never a second field beside it.
- Name a step for what the code does to data (`capture`, `record`, `return`), never for a human act
  (`tell`, `say`, `ask`): `runTickAndCaptureOutcome`, not `runTickAndTell`.
- Name an id that stands alone for its entity (`ticketId`, `ticketExternalId`); on the entity, in a
  function already named for it (`findTicketByExternalId(db, externalId)`) and in a short destructure
  from it, the entity is already said, so the name stays bare.
- Make a member optional only where its absence is handled: declare it once at the source, derive it
  elsewhere, resolve the fallback in the one caller that needs a value.
- Declare a member that may be absent with `?`, never `| undefined`; `| undefined` stays for a
  function's return.
- Do not write an optional call with a fallback (`(await cb?.(x)) ?? y`): make the function a required
  parameter, or resolve its absence once at the boundary with a default value.
- Never await inside an expression with `??` or a ternary (`(await f(x)) ?? y`): bind the awaited
  result to a named variable first, then apply `??` or the ternary.
- Cast to a boolean with `!!value`, never `Boolean(value)`; cast to a string with a template literal
  (`` `${value}` ``), never `String(value)`.
- Write "one or more" as a non-empty tuple and one loop, never a first element plus a special case.
- Inline a value used once, unless its name says what the literal does not (a magic value, a long
  message). Inline a small function used once in data or configuration, such as a harness entry; the
  named steps of a use case stay.
- A number that follows from a query's shape lives in that query (`.limit(2)` with a pair as its return
  type); callers read it from the result (`latestRuns.length`). A named constant is for a number that
  stands alone (a timeout, a config cap).
- Keep every regular expression in `shared/utils/regex/regex.ts`, named for what it matches with the
  suffix `Pattern` (`trailingStopPattern`), never for its user, and import it from `shared/utils`. Every
  pattern carries the `u` flag (`useUnicodeRegex`). A `g` or `y` pattern is only passed to `replace`,
  `replaceAll`, `split` or `matchAll`; `test`, `exec` and `z.string().regex()` take one without them.
  Build a pattern from text only with `RegExp.escape`.
- Add a setting, option or file only when the job needs it; prefer the smallest set and be able to say
  why each piece is needed.
- Parse a known format with the runtime's built-in, then a package; ignore unknown keys in what an
  agent sends, reject them in config.
- Derive a type from its owner: `Parameters<typeof fn>[1]`, `ReturnType<typeof fn>`, `Pick`/`Omit`.
- Declare object shapes as `interface` and compose with `extends`. Use `type` for unions, mapped and
  conditional types, and function signatures.
- Declare a type in the concept's `.types.ts` when it is an object with two or more members, a
  composition of other types, or used by another file. Keep it inline only when one step derives it from
  its owner (`Partial<Ticket>`, `Config['stages']`, `Pick<AppErrorOptions, 'cause'>`) or it is an array of
  a named type.
- Narrow unknown input with a schema, a type derived from its consumer, or `satisfies`.
- Declare every schema in the concept's `*-schema.ts`, a small derived one included; a service or use
  case imports it.
- Declare a fixed set of named states as a const object with PascalCase members and a derived type, in
  the concept's `.types.ts`: `ConfigState.Empty`. This is the one place `as const` is used.
- Call a library's own API inline; keep a helper for logic the library lacks.
- Describe a declaration or a member of a type with a multiline `/** … */` docstring (never one line)
  that holds the description only, no `@param` or `@returns`, and only when the name and the types do
  not say it. A note on an entry inside a literal or a line inside a body is a `//` line comment.
- Mark every function that returns a Promise `async` and `return await` it (2026 list, 2.12): a
  Promise handed back without `await` leaves the function out of the stack trace.
- Never fix a timing or readiness problem with a delay, timeout, sleep, polling or a warm-up: wait on a
  signal the system gives, or accept the state and document it.
- Scope a `try` to one purpose: steps that need different handling go in functions of their own, one
  `try` each, while a `try`/`finally` that only releases a resource may hold several calls. A `catch`
  handles the error with one call, or undoes what was done and then rethrows. Never nest one `try` in
  another.
- Throw one `AppError` subclass per flow from the domain, in `<concept>.errors.ts`, and tell its causes
  apart with a const-object field (`problem`, `state`), not with a class each; data-access lets the DB
  throw.
- Keep a helper for an error's message in the class as a `static` method. Turn a thrown `unknown` into
  an `Error` with `convertToError` from `shared/utils`.
- An error message states what is wrong with its details (names, values, where) and never gives advice;
  advice belongs only to the `fix` of a `doctor` check.
- Name an object argument `payload` (data to write), `input` (what a flow is asked), `options`
  (optional tuning) or `command` (a dequeued command).
- Name a variable for what it holds: `configFiles`, not `existing`; `existing`, `found` or `valid` may
  stand in front of a noun, never as the whole name. Never use a noise word as the whole name (`data`,
  `info`, `value`, `state`, `object`, `entity`, `instance`, `manager`, `item`, `temp`), except where it
  mirrors a type or a library's key (`statsCommandValues` for `StatsCommandValues`, zod's `data`).
  Let a name's length follow its scope: short within a few lines, explicit when read far from its
  declaration. Do not restate what the type or the line beside it says (`latestRuns`, not
  `latestRunsOfStageAgentAndDefinition`), and never claim what the value is not (`daemon`, not
  `daemonHoldingLock`, for a row returned also when its lock expired). Qualify a result by its process:
  `inspectionResult`; the output of a test's act step stays a bare `result`, and two or more such
  values in one test are qualified. Start a boolean that states a fact with `is`/`has`/`can`/`should`/`was` and state
  the true case: a variable, a parameter, and a member of an entity, result or input
  (`isDaemonRunning`, `hasStageAgent`, `shouldPrintJson`). A switch that tells a callee how to work is
  named for the setting, without a prefix: a key of an `options` object and a flag or config key whose
  name an outside format or library sets (`openDb(path, { readOnly: true })`, `json`, `force`). The
  test: does `true` describe a thing, or instruct the callee? A switch taken from the input of a
  function or from the output of its schema keeps its name (`({ json, projectDir })`); a boolean the
  body derives or binds from something else takes the prefix (`const shouldPrintJson = …`). Name a
  function with a verb and its object: `writeKannwasFile`.
- Name a value the code has accepted for what it is. A callee takes the registry object plus the
  member it needs, and a config list goes in plainly under its config name
  (`requireHarness({ harnessId, harnesses, projectDir })`,
  `findExecutables({ harness, options, projectDir })`).
- Spell words out, except the ones people say: `db`, `id`, `ms`, `pid`, `ttl`, `config`, `repo`,
  `env`, `msg`, `req`, `res`, `tmp`, `cb`, `url`, `uuid`, `json`, `yaml`, `cli`, `api`, `http`, `sql`,
  and `Dir` ending a compound name (`projectDir`).
- Carry the concept `store` until the code touches SQLite. A flow takes `store: Store` and opens one
  with `openStore(projectDir)`; only `db/sqlite` and the repositories name SQLite (`openDb`, `db`).
- Build a location under a project with `shared/utils/paths` (`resolveInstanceDir(projectDir)`).
- Import by the shortest path that is not a deep import: if a barrel exports it, use the barrel.
- Name a finder `find<What>By<Key>` after the property it takes: `findLeaseByTicketId`.
- Name a concept folder in the singular and a container in the plural (`components/`, `utils/`); name a
  file by what the path has not said; name a companion by cardinality (`lease-service.types.ts` holds several types).

## Testing

- **Bun-native APIs only** — `mock()`, `spyOn()`, `mock.module()`, `setSystemTime()`. The `vi` and
  `jest` globals are migration shims and are not used here.
- Tests live beside what they test as `*.spec.ts`. There is no `test/` directory.
- `src/setup-tests.ts` restores and clears every mock after each test; a spec relies on it.
- A test sets a spy's return or implementation with the `Once` variant (`mockResolvedValueOnce`,
  `mockReturnValueOnce`, `mockImplementationOnce`), so each call is explicit. The plain variant is
  the default a `beforeEach` sets.
- Prefer **component tests**: drive a component through its `index.ts` against a real in-memory
  SQLite, with a fake client returned by a spy on the component's registry.
- A test that runs its target with its real collaborators is named `*.int.spec.ts`. It mocks only
  what the case cannot run for real or would make too complicated: a network call, a process, a
  prompt, a failure it has to inject, the clock. It never mocks a collaborator of Kannwas it could
  simply use; the question is what the test is about. A reader knows from the filename alone where
  mocking is the exception. Naming only: it runs in the same `bun test` as everything else, no
  separate command, no gate.
- Fakes are real implementations of a contract, built in the component's `domain/*.fixtures.ts` (`createTestBoard`), not mocks. Entity builders live
  in `<component>/data-access/*.fixtures.ts` and build entity data, never values shaped for one test.
- The top-level `describe` is the file under test (`'lease'`); a nested `describe` per exported
  function (`'acquireLease'`) holds its cases, even when there is only one.
- Write one `expect` per `it`; several assertions over one setup are separate `it` blocks.
- Arrange, act, assert, blank lines between the stages. A body of two lines or fewer has no blank
  line; a longer one has one before the assertion. The act is never inside `expect(...)`: wrap a
  throwing call in a named closure (`const acquireAgain = () => …`) and pass it by name.
- Multi-line text output is pinned with `toMatchInlineSnapshot()`, filled by
  `bun test --update-snapshots` — never a string literal or an array of lines.
- Many inputs to one behaviour are a table: `it.each([[description, input], …])('refuses %s', …)`, one
  `it` body per behaviour — never a `forEach` inside a test. Declare named constants for table numbers.
- Assert "never called" with `expect(fn).not.toHaveBeenCalled()`; the positive `toHaveBeenCalled()` is
  banned, use `toHaveBeenNthCalledWith(1, …)`.
- Assert a thrown error with the matcher: `toThrow(Class)` or `toThrow(expect.objectContaining({ … }))`.
  No `try`/`catch` helpers, no wrapper utilities the test framework already covers.
- **Time**: `freezeClock()` in `beforeEach` returns the frozen `Date.now()`, `advanceClock(ms)` moves
  it, `restoreClock()` in `afterEach` (`shared/utils/testing/clock`). Never a literal timestamp, never
  a direct `setSystemTime`.
- Build a test's data from the fixtures (`createTestConfig()`); write a literal only for the value the
  test is about.
- Fake every harness, network and model in a spec; `bun test` runs on the host.
- Run every end-to-end check in the container, against the real binary, board tool and harness; the
  harness login comes from the git-ignored `.env`. A test project is a folder of its own mounted over
  `/workspace` (`docker compose run --rm -v "$dir:/workspace" kannwas …`), and a command that reaches
  its daemon runs in the daemon's container, which shares its process ids.
- Fake a harness in an end-to-end check only where the case needs a failure or an exact reply the
  real one cannot give.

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
- Never commit a secret, and never put one in a config file. A config may hold plain settings, such
  as `options.env` of a harness; a secret reaches a harness through the daemon's environment
  (`forwardEnv`).
