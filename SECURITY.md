# Security policy

## Reporting a vulnerability

Please report a vulnerability privately, not in a public issue.

Use **Report a vulnerability** under the [Security tab](https://github.com/dominikspiertz/kannwas/security/advisories/new)
of this repository. Only you and the maintainer see the report. If you cannot use that form, open an
issue that asks for a private channel and leave out the details.

A report helps most when it says which version you ran (`kannwas --version`), what you did, and what
happened instead of what you expected.

You can expect an answer within a few days. A fix ships as a new release, and the advisory is
published once the fix is out. Tell us if you want to be credited.

## Supported versions

Kannwas is in its `0.x` releases. Only the latest release gets fixes.

## What counts

Kannwas restricts an agent's tools and nothing else (see the
[security model](README.md#security-model)). These are in scope:

- a way for an agent to use a tool its agent file does not grant
- a secret reaching a harness without `forwardEnv`
- a way to run code or write outside the project through Kannwas itself
- a flaw in the release files, such as a binary that does not match its `SHA256SUMS`

These are not:

- what a harness does under its own configuration: its plugins, hooks and project settings
- an agent doing harm within a wide grant, such as a whole shell
- a vulnerability in Backlog.md, Claude Code, opencode or another tool Kannwas drives; report it to
  that project
