<div align="center">

# kannwas

**Narrow AI agents do the work. A plain program runs the pipeline.**

<sub>Said *KANN-vas*: from *canvas*, the surface the work is laid out on, and the German *kann was*, "can do something".</sub>

Kannwas moves tickets through the stages of your pipeline, on the board and the agents you already
use. A stage either runs one agent or belongs to a person; the daemon, a plain program with no AI in
it, starts the runs, reads the verdicts and moves the tickets.

[![CI](https://img.shields.io/github/actions/workflow/status/dominikspiertz/kannwas/ci.yml?branch=main&label=CI)](https://github.com/dominikspiertz/kannwas/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/dominikspiertz/kannwas?label=release&color=FF312E)](https://github.com/dominikspiertz/kannwas/releases/latest)
[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-363636)](LICENSE)
[![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-363636?logo=typescript&logoColor=white)](tsconfig.json)

[Why](#why-kannwas) · [Get started](#get-started) · [Supports](#what-it-supports) · [First factory](#your-first-software-factory) · [Measure](#measure-your-factory) · [Roadmap](#roadmap)

</div>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/readme/pipeline-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="docs/readme/pipeline-light.svg">
    <img alt="Five stages: To Do and Done for a person; Plan, Build and Review each run one agent on its own harness. A pass moves the ticket on, a rework sends it back. Below, the daemon runs each agent, reads its verdict, moves the ticket and records everything in project.db." src="docs/readme/pipeline-light.svg" width="900">
  </picture>
</p>

## Why Kannwas

Coding agents are good at one job at a time. A team's work is a flow: someone plans, someone
builds, someone reviews, and a person decides when it is done. Kannwas puts that flow around the
agents you already use.

**Work with what you know.** Keep your board: a local one in plain Markdown today, the remote
tickets your team already works in next. Keep your harness, with your `CLAUDE.md` or `AGENTS.md`,
your skills and your MCP servers. We equip you where you need something; otherwise we do not force
you to rethink your stack. And the ticket is the memory: every run starts a fresh agent session, and
what the agent did and found is written to the ticket as a signed comment, so the next agent and you
read the history where the work lives, not in a hidden chat.

**No lock-in.** Each agent names its own harness: build on Claude Code, review on opencode, and
switch with one line. Harnesses are driven through the open [Agent Client Protocol](https://agentclientprotocol.com).
Agents are Markdown files, the pipeline is a YAML file, the history is a SQLite file in your project,
and the code is Apache-2.0.

**Start in minutes.** One binary, `kannwas init`, and a first agent written as a short Markdown file.
From there you build your own software factory, one stage at a time.

**Who keeps it on track?** Not an agent. The daemon is a plain program with no AI in it. It works in
short rounds called ticks, once a second by default: each tick it looks at the board and the runs,
starts an agent where a ticket waits, reads the verdict of a finished run and moves the ticket. The
agents only work and report, and you keep the last word: move a ticket by hand and the daemon
follows.

**Kannwas is**

- a plain program that runs your agents through your stages
- harness-agnostic: each agent names the harness it runs on
- local: one binary and one SQLite file in your project

**Kannwas is not**

- a Kanban tool: your board stays yours
- a coding agent: the harness does the work
- a hosted service: no account, no server, no open port

## What it supports

### Runs everywhere

<table width="100%">
<thead>
<tr>
<th align="left" width="24%"><img src="docs/readme/spacer.svg" width="2000" height="1" alt=""></th>
<th align="left" width="38%">x64</th>
<th align="left" width="38%">arm64</th>
</tr>
</thead>
<tbody>
<tr>
<td align="left"><b>macOS</b></td>
<td align="left">✅ <code>kannwas-darwin-x64</code></td>
<td align="left">✅ <code>kannwas-darwin-arm64</code></td>
</tr>
<tr>
<td align="left"><b>Linux</b> (glibc)</td>
<td align="left">✅ <code>kannwas-linux-x64</code></td>
<td align="left">✅ <code>kannwas-linux-arm64</code></td>
</tr>
<tr>
<td align="left"><b>Linux</b> (musl, e.g. Alpine)</td>
<td align="left">✅ <code>kannwas-linux-x64-musl</code></td>
<td align="left">✅ <code>kannwas-linux-arm64-musl</code></td>
</tr>
<tr>
<td align="left"><b>Windows</b></td>
<td align="left">✅ <code>kannwas-windows-x64.exe</code></td>
<td align="left">✅ <code>kannwas-windows-arm64.exe</code></td>
</tr>
</tbody>
</table>

One self-contained binary per platform, with Bun built in: nothing else to install for Kannwas itself.

### Boards

<table width="100%">
<thead>
<tr>
<th align="left" width="40%"><img src="docs/readme/spacer.svg" width="2000" height="1" alt="">Board</th>
<th align="center" width="30%">Minimum version</th>
<th align="center" width="30%">Status</th>
</tr>
</thead>
<tbody>
<tr><td>Backlog.md (local Markdown)</td><td align="center">1.49.0</td><td align="center">✅</td></tr>
<tr><td>Jira</td><td align="center">–</td><td align="center">🔜</td></tr>
<tr><td>Other remote boards</td><td align="center">–</td><td align="center">💭</td></tr>
</tbody>
</table>

### Harnesses

<table width="100%">
<thead>
<tr>
<th align="left" width="70%"><img src="docs/readme/spacer.svg" width="2000" height="1" alt="">Harness</th>
<th align="center" width="30%">Status</th>
</tr>
</thead>
<tbody>
<tr><td>Claude Code</td><td align="center">✅</td></tr>
<tr><td>opencode</td><td align="center">✅</td></tr>
<tr><td>Codex</td><td align="center">🔜</td></tr>
<tr><td>More harnesses through ACP</td><td align="center">🔜</td></tr>
</tbody>
</table>

✅ supported · 🔜 next · 💭 later

`kannwas init`, `kannwas doctor` and `kannwas up` check the board's minimum version and say when it is too old.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/readme/works-with-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="docs/readme/works-with-light.svg">
    <img alt="Kannwas in the middle: the daemon, a plain program with no AI. Around it what you keep: your board (Backlog.md today, Jira next, other remote boards later), your harnesses (Claude Code and opencode today, Codex next, more through ACP soon), your people (solo or team, with a person keeping the last word), and your repo and tools, kept as they are." src="docs/readme/works-with-light.svg" width="900">
  </picture>
</p>

## Get started

**1. Have a board and a harness.** For example [Backlog.md](https://github.com/MrLesk/Backlog.md) and
Claude Code, logged in as you normally use it, with its ACP bridge:

```bash
npm install -g backlog.md
npm install -g @anthropic-ai/claude-code @agentclientprotocol/claude-agent-acp
```

Using another board or harness? See [what it supports](#boards).

**2. Install Kannwas.** Download the binary and the checksum file from the
[latest release](https://github.com/dominikspiertz/kannwas/releases/latest), check the binary, make it
executable and move it to a folder on your `PATH`. On a Mac with Apple silicon:

```bash
curl -LO https://github.com/dominikspiertz/kannwas/releases/latest/download/kannwas-darwin-arm64
curl -LO https://github.com/dominikspiertz/kannwas/releases/latest/download/SHA256SUMS
shasum -a 256 --check --ignore-missing SHA256SUMS
chmod +x kannwas-darwin-arm64
mkdir -p ~/.local/bin
mv kannwas-darwin-arm64 ~/.local/bin/kannwas
```

On Linux (x64):

```bash
curl -LO https://github.com/dominikspiertz/kannwas/releases/latest/download/kannwas-linux-x64
curl -LO https://github.com/dominikspiertz/kannwas/releases/latest/download/SHA256SUMS
sha256sum --check --ignore-missing SHA256SUMS
chmod +x kannwas-linux-x64
mkdir -p ~/.local/bin
mv kannwas-linux-x64 ~/.local/bin/kannwas
```

For an Intel Mac, an ARM or Alpine Linux machine, or Windows, take your file from the
[platform table](#runs-everywhere). If `kannwas --version` is not found afterwards, add `~/.local/bin` to your `PATH`.

> [!IMPORTANT]
> The binaries are not code-signed yet. On macOS, clear the quarantine of a browser download with
> `xattr -d com.apple.quarantine kannwas`; on Windows, SmartScreen may warn.

<details>
<summary>Docker (advanced) and building from source</summary>

<br>

**Docker.** The image this repository builds holds Kannwas, Backlog.md and both harnesses. In a clone,
put the harness login in a `.env` beside `docker-compose.yaml` (git-ignored; it must exist, even
empty). It reaches a harness only when that harness has `options.forwardEnv: true` in the project's
config. Mount your project over `/workspace`; the last command starts the daemon:

```bash
docker compose build
docker compose run --rm -v "/path/to/project:/workspace" kannwas kannwas init
docker compose run --rm -v "/path/to/project:/workspace" kannwas
```

**From source**, with Bun 1.4 or later: `bun install`, then `bun run build:local` for `dist/kannwas`.

</details>

**3. First run**, in your project:

```bash
backlog init
kannwas init
kannwas doctor
kannwas up
```

`backlog init` creates the board, `kannwas init` turns each board column into a stage, `kannwas doctor`
checks the setup, and `kannwas up` starts the daemon (Ctrl-C or `kannwas down` stops it).

Until a stage names an agent, every stage belongs to a person, so nothing runs yet.
[Your first software factory](#your-first-software-factory) adds the agents.

## Your first software factory

Say your board has the columns **To Do, Plan, Build, Review, Done**. `kannwas init` wrote one stage
for each, and the last one is where tickets finish. Write one agent per working stage, a Markdown
file in `.kannwas/agents/`:

```markdown
---
id: builder
harness: claude-code
model: <model id, in the harness's own spelling>
tools: [Read, Edit, Write, Glob, Grep, Bash(backlog task view:*), Bash(bun test:*)]
---

Read the ticket and its plan in plans/. Implement it, keep to what the ticket asks for, and run the tests.
```

`tools` is everything the agent may use. A `planner` (say on opencode) writes the plan to `plans/`,
and a `reviewer` checks the change and answers `pass` or `rework`. Name each agent on its stage in
`.kannwas/config.yaml`; every harness an agent names must be listed under `harnesses` there
(`kannwas init` lists the ones it finds installed).

```yaml
stages:
  - { id: to-do, label: To Do }
  - { id: plan, label: Plan, agent: planner }
  - { id: build, label: Build, agent: builder }
  - { id: review, label: Review, agent: reviewer }
  - { id: done, label: Done }
```

What every agent must know besides its own job (project rules, conventions, how to report) goes into
`.kannwas/KANNWAS.md`, sent after the rules the binary ships, which it can add to but never lift, and
ahead of every agent's own instructions. Without it, the rules the binary ships are used alone. For
example:

```markdown
- Run `bun test` before you report, and quote the result.
- Never touch files under `migrations/`.
- Write every report in English.
```

Move a ticket to **Plan** while `kannwas up` runs. It travels Plan, Build, Review on its own; a
rework sends it back to Build with the reason as a comment on the ticket. A changed file is picked up
while the daemon runs; one that does not validate leaves the last good version in place.

## How it works

1. **A ticket waits in a stage that has an agent.** On its next tick the daemon claims the ticket and
   starts the agent on its harness, with the ticket to work on.
2. **The agent works.** Every message, tool call and plan the harness reports is stored as it happens.
3. **The agent gives one verdict**, asked for after the work, in the same session: `pass` moves the
   ticket on, `rework` sends it back, `blocked` and `question` hold it for a person.
4. **The daemon writes the board**, with a comment signed with the agent's `name`. Endless rework loops and
   repeated failures stop by themselves and wait for a person.

## Measure your factory

Every run is recorded in `.kannwas/project.db`: which stage, agent, harness and model ran, how long
it took, how it ended, every tool call and refused tool, and the verdict. So you can see which agent
reworks most, which stage stalls and which tools get refused, instead of guessing.

### Your factory improves by evidence, not by feel

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/readme/loop-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="docs/readme/loop-light.svg">
    <img alt="The definition loop: edit an agent file, config.yaml or the system prompt; the daemon hashes and stores it as a new definition; every run records the hash of its definition; compare with kannwas stats --definition; then change again." src="docs/readme/loop-light.svg" width="900">
  </picture>
</p>

- **Every version is kept.** Whenever the daemon picks up a change to `config.yaml`, an agent file or
  `KANNWAS.md`, the rules every agent runs under, it stores the whole set as a new *definition* under one
  hash.
- **Every run is stamped** with the hash of the definition it ran with.
- **So every result has its exact setup on record.** Compare the runs before an edit with the runs
  after it, and keep the change only if the numbers say it helped.

```bash
kannwas stats --agent reviewer --definition <before>
kannwas stats --agent reviewer --definition <after>
```

A run's hash is in `kannwas stats runs --json`.

### Read the numbers

`kannwas stats` shows runs, outcomes, rework rate and run times per stage and agent; `stats runs`
lists single runs and `stats events` the tool calls, refused tools and reports. Filter by ticket,
stage, agent, definition or time window (the last 7 days unless you pass `--since` or `--all`), and
add `--json` for a script or an agent. All options: `kannwas stats --help`.

A **retro agent** can do the reading for you, on a stage of its own, with only one tool:

```markdown
---
id: retro
harness: claude-code
model: <model id>
tools: [Bash(kannwas stats:*)]
---

Read `kannwas stats --json` and the refused tools. Name the agent that reworks or stalls most, and
propose one change to one agent file, with the numbers behind it.
```

Token counts and cost are not recorded yet.

## Security model

Kannwas restricts an agent's tools and nothing else. It passes the harness no servers and no secrets
of its own; the harness runs as you configured it.

- **Only granted tools run**, besides the harness's skills. The agent file's `tools` list becomes the
  harness's permissions, and every refused call is recorded.
- **Your secrets stay with you.** A harness gets what it needs to find your login and your tools
  (your home, `PATH`, locale and proxy settings) and no keys or tokens, unless you set
  `forwardEnv: true` for it.

> [!WARNING]
> The harness's own configuration can act outside the grants: plugins and hooks run code when they
> load and can approve a tool call, and the allow rules in your Claude Code settings can widen a narrow
> grant such as `Bash(git:*)`. A wide grant, such as a whole shell, is wide. Review both before you let
> agents run in a project.

## Commands

<table width="100%">
<thead>
<tr>
<th align="left" width="30%"><img src="docs/readme/spacer.svg" width="2000" height="1" alt="">Command</th>
<th align="left" width="70%">What it does</th>
</tr>
</thead>
<tbody>
<tr>
<td align="left"><code>kannwas init</code></td>
<td align="left">Sets up <code>.kannwas/</code> for the board in this directory</td>
</tr>
<tr>
<td align="left"><code>kannwas up</code> / <code>down</code></td>
<td align="left">Starts or stops the daemon</td>
</tr>
<tr>
<td align="left"><code>kannwas run &lt;ticket&gt;</code></td>
<td align="left">Starts a stalled or held ticket again</td>
</tr>
<tr>
<td align="left"><code>kannwas cancel &lt;ticket&gt;</code></td>
<td align="left">Stops the live run and holds the ticket for a person</td>
</tr>
<tr>
<td align="left"><code>kannwas show &lt;ticket&gt;</code></td>
<td align="left">Where a ticket stands, why, and what happens next</td>
</tr>
<tr>
<td align="left"><code>kannwas stats</code></td>
<td align="left">What your factory did, per stage and agent</td>
</tr>
<tr>
<td align="left"><code>kannwas doctor</code></td>
<td align="left">Checks the whole setup and says how to fix each problem</td>
</tr>
</tbody>
</table>

Every command has `--help`.

## Roadmap

What Kannwas will do next, in order of priority and without dates:

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/readme/roadmap-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="docs/readme/roadmap-light.svg">
    <img alt="In order of priority: 1. a Jira board; 2. on a shared board, agents take only the tickets marked for them by label or assignee; 3. install and update with Homebrew, winget or an install script; 4. a user documentation site; 5. OpenTelemetry export of the metrics, traces and logs of every run; 6. further hosted boards beside Jira." src="docs/readme/roadmap-light.svg" width="660">
  </picture>
</p>

## Contributing

Bug reports and ideas are welcome as [issues](https://github.com/dominikspiertz/kannwas/issues).
Please open an issue before you start on a code change. The rules for working on the code are in
[`AGENTS.md`](AGENTS.md); `bun run lint`, `bun run typecheck` and `bun test` pass before every commit.
