# forge in the cloud: implementation plan

**Goal:** every forge skill runs in a Claude Code cloud session, and a local run loses nothing.

**Spec:** `docs/forge/specs/2026-12-26-forge-cloud-design.md`

**Base:** branch `claude/forge-design-testcases` (PR 25). **Version:** 3.2.0. Node standard library only.

## Decisions made here

| ID | Decision | Why |
|---|---|---|
| PL-1 | The real `gh` is the first `gh` on `PATH` that is not forge's launcher; the launcher is known by its text | the directory can move with the user's cache |
| PL-2 | `--jq` goes through `jq`, with `gh`'s habits (null prints an empty line, strings raw, objects on one line) | `gh` carries its own jq and has no way to run it on other data |
| PL-3 | Without `-R`, the repository is read from the tail `owner/repo` of the git remotes, on any host; two different ones are an error | a cloud remote can be a local proxy, and guessing a repository is worse than stopping |
| PL-4 | `--help` of a supported command prints the program's own flags | `/forge:verify` asks the help whether `--attach` exists |
| PL-5 | `gh pr merge` needs the PR and `--match-head-commit` | the approved commit is what merges |
| PL-6 | `gh issue edit --add-label` refuses a label that does not exist | REST would create it, `gh` does not |
| PL-7 | The comparison with the real `gh` is a script run by hand, not a test in CI | it needs a login and the network |

## Tasks

1. **The program**, `plugins/forge/hooks/forge-gh.mjs`, with `forge-gh.test.mjs` (a fake `gh`): parsing, the reads, the writes, GraphQL,
   refusals; and `skill-gh.test.mjs`, which reads every `gh` command of the skills.
2. **The comparison**, `plugins/forge/hooks/compare-gh.mjs`: the same reads through both, on this repository and on cli/cli.
3. **The hooks:** `forge-gh-setup.mjs` in `hooks.json`; the guard reads through the program in the cloud.
4. **The skills:** sections 5a and 6 of the design.
5. **The documents** in three languages, `agent-support.md`, `CLAUDE.md`, the version.
6. **Checks:** everything under *Validation* in `CLAUDE.md`; then one reading of the whole diff.

Left for after the release, because they need the published version: `/forge:develop` from start to end in a cloud session, and a rebuilt VM.
