# Forge

**English** | [日本語](./README.ja.md) | [中文](./README.zh-CN.md)

A plugin for AI coding agents, written for Claude Code, that reviews your design document before implementation, then orchestrates existing developer commands and takes a PR all the way from creation through CI / review monitoring to auto-fix.

## Install

```bash
# Claude Code
/plugin marketplace add TryWith/trywith-dev-agent-plugins
/plugin install forge@trywith-dev

# Codex
codex plugin marketplace add TryWith/trywith-dev-agent-plugins
codex plugin add forge@trywith-dev

# Grok
grok plugin marketplace add TryWith/trywith-dev-agent-plugins
grok plugin install forge --trust
```

On Cursor, run `cursor-agent plugin marketplace add https://github.com/TryWith/trywith-dev-agent-plugins` for yourself, or a team admin imports the repository as a team marketplace. forge was written for Claude Code: see [What works where](../../README.md#what-works-where) for what runs on the other agents, and the same page for moving from the old `trywith` marketplace.

## Dependencies

The following commands must be available before use:

| Command | Source |
|---------|--------|
| `/commit-commands:commit-push-pr` | `commit-commands` plugin |
| `/code-review --fix` | Claude Code built-in |
| `/security-review` | Claude Code bundled skill |

> **About `/code-review`:** whether Claude is allowed to start it is a runtime
> feature gate, not a fixed property of your Claude Code version. Step 2 simply
> tries — if the session allows it the review starts on its own; if the session
> refuses it, Step 2 pauses and asks you to type `/code-review --fix` — once per
> review iteration — then resumes automatically. If the command is not available
> at all (not found or disabled), Step 2 is skipped with a warning. In every case
> nothing else in the workflow changes.

> **About `/forge:review-design`:** it needs none of the commands above — it
> only reads a markdown file (and, when you accept a fix, edits that same file), so it
> runs on a bare Claude Code install. The
> `superpowers` plugin is optional and only shapes the two ends of the flow: it
> produces the spec and plan the review reads, and supplies the
> `superpowers:subagent-driven-development` / `superpowers:executing-plans`
> skills a `READY` plan is handed off to.

## Usage

After finishing your implementation, run:

```bash
/forge:finalize
```

It will then:

1. `/commit-commands:commit-push-pr` — commit, push, open a PR
2. `/code-review --fix` — started automatically when the session permits it, otherwise you are asked to type it once per review iteration; the applied fixes are then committed and re-reviewed until clean. Findings the review reports but chooses **not** to fix are triaged rather than dropped: genuine defects are fixed and re-reviewed, out-of-scope ones are posted to the PR as a comment so they survive the run
3. `/security-review` — conditional: run only when the diff touches a security-relevant surface; Critical/High auto-fixed, Medium/Low deferred to you
4. PR watch loop (5 min interval, exits after 2 consecutive clears)
   - CI failure → auto-fix
   - CI awaiting approval / stuck → surface & notify (no silent waiting to the cap)
   - Review comments → auto-respond
   - Changes Requested → auto-respond
5. macOS desktop notification

## Commands

| Command | Purpose |
|---------|---------|
| `/forge:finalize` | Full workflow |
| `/forge:watch` | PR watch loop only |
| `/forge:review-design` | Review a superpowers spec or plan before implementation |
| `/forge:review-pr` | Prepare a pull request for its final human review |

`/forge:review-design` reads a design document produced by
`superpowers:brainstorming` (a spec) or `superpowers:writing-plans` (a plan)
and reports whether it is ready to implement. It checks ten perspectives —
completeness, internal consistency, grounding against this repository, blind
spots, buildability, scope, assumptions, alternatives, YAGNI, and acceptance
criteria — and reports `READY` only when no `Blocker`, no `Major` and no
unresolved `Ask` remain.

By default it is interactive: after the verdict it puts every finding to you
as a multiple-choice card — apply this fix or keep the document as written,
and for a design decision, which alternative — then applies your answers in
one batch and re-reviews, up to 3 rounds. The first card also offers the full
report instead. Pass `--report-only` to stop at the report and change
nothing, which is the mode for a hook or CI; a run with no way to ask a
question (`claude -p`, a hook, an eval sandbox) falls back to it on its own.
For a fully unattended run pass `--report-only` and an explicit, self-typing
path (under `specs/` or `plans/`, or ending in `-design.md`, but not carrying
both components), since without one it may still ask which document to
review or what type it is. `--fix` is still accepted and changes nothing —
the interactive run is what it used to switch on. **Upgrading from 1.x:** a
hook or CI job that ran `/forge:review-design <path>` with no flag should now
pass `--report-only`; it keeps working without one only because a headless
session has no question tool to fall back from.

```bash
# Review the newest design document and work through the findings as cards.
# In the standard superpowers layout a feature's spec and plan share a date,
# so this normally asks which one you mean first.
/forge:review-design

# Report only — for a hook or CI gate
/forge:review-design docs/superpowers/specs/2026-08-29-foo-design.md --report-only
```

Typical flow with superpowers:

```
superpowers:brainstorming  →  /forge:review-design  →  superpowers:writing-plans
                                                    →  /forge:review-design
                                                    →  implementation
```

`/forge:review-pr` prepares a pull request for its final review by a human.
It reads the PR, its linked issues' completion criteria, the repository's own
rules (`CLAUDE.md`, `REVIEW.md`, setup docs) and every first-pass review, then
verifies everything an AI can verify — code, tests, CI logs, issue lookups,
and, after one confirmation, a local environment with E2E and browser checks.
It writes two Markdown files: a package that opens with **the reviewer's
complete to-do list** (decisions, hands-on checks with expected results,
spot-checks of the AI's evidence) followed by the full checklist as an
appendix, and a review draft, both under `.forge/review-pr/` of the
worktree it runs in, or under `.git/forge/review-pr/` when it runs in a
primary checkout (the run prints their full paths). Run inside a git
worktree, it checks the PR head out there, detached and with git hooks
off, and stops if tracked files have uncommitted changes; if the PR changes
Claude Code settings or `CLAUDE.md`, it leaves the head off disk until you
agree to run the PR's code. In a primary checkout it checks nothing out.
Files under `.forge/` are untracked, kept out of `git add` by their own `.gitignore`, and go away with the worktree. It does not post to GitHub unless
you ask it to, and never decides the verdict; it re-checks the head commit
before you submit. Building an environment runs the PR's code on your
machine, so the run asks first; pass `--no-env` to skip it.

```bash
/forge:review-pr https://github.com/OWNER/REPO/pull/123
/forge:review-pr 123 --no-env
```

## Output language

Messages, notifications, commit message bodies and review replies come back in
the language of your conversation. Nothing to configure — talk to Claude in
Japanese and the output is Japanese; in English and it is English.

> **Removed in 1.6:** earlier versions read a `FORGE_LANG` environment variable
> (`FORGE_LANG=en /forge:finalize`, or `export FORGE_LANG=en`). It is no longer
> read anywhere, and setting it now does nothing at all. Nothing replaces it —
> the conversation's language is the answer, and a variable that only restated
> that was a second place for the same fact. If a shell profile still carries
> `export FORGE_LANG=…`, the line can go.

> **Not translated:** a handful of strings stay English in every language,
> because something reads them mechanically rather than a person reading them —
> Conventional Commits prefixes (`fix:` etc.), all emoji, command and file
> names, and the internal keys each command reads back out of its own
> output. A CI gate greps `/forge:review-design`'s output for `Verdict:`
> and `NOT READY`; translating those would break it.
>
> This is deliberately not a list. Every such string is marked where it is
> defined in the command file, alongside what reads it — a roster kept here as
> well would be a second copy, and a copy of a fact like this drifts out of date
> the first time a key is added.

## Requirements

`/forge:review-design` needs one thing: a **git repository**. It resolves every
path from the repository root, so it has to be run inside one — nothing else on
this list applies to it.

`/forge:review-pr` has to be run inside a local clone of the PR's repository
(a fork works if one of its remotes points at that repository), ideally in a
git worktree of it, where the PR head is checked out for you (in a primary
checkout it only fetches the head), and needs
the `gh` CLI installed and authenticated with read access to the
repository; building a verification environment additionally
needs whatever the repository's own setup docs require.

`/forge:finalize` and `/forge:watch` additionally need:

- `gh` CLI installed and authenticated
- macOS (for the notification feature)
- A CI system such as GitHub Actions configured on the repo
- All dependency commands available
