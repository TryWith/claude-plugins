# List each plugin and its version when check-marketplace succeeds: plan

**Spec:** `docs/forge/specs/2026-12-26-check-marketplace-plugin-list-design.md`

**Spec at:** b884284

**Goal:** Whoever runs `node scripts/check-marketplace.mjs` on a consistent repository sees the name and version of each plugin it checked, not only the counts.

## Global Constraints

- Commit subjects follow Conventional Commits (`type(scope): subject`), in English, without an Issue number (git log, the last 20 subjects). A commit stages the files of its task by name, never with `git add .`, `git add -A` or `git commit -a`.
- Before every commit these must pass: `node --test $(git ls-files | grep 'test\.mjs$')`, `node scripts/check-marketplace.mjs`, `node plugins/forge/evals/check-patterns.mjs`, `claude plugin validate . --strict` and `claude plugin validate plugins/forge --strict` (CLAUDE.md, Validation; confirmed: ran all five on the current code, all exit 0, 2026-12-26). CLAUDE.md and the CI name the test directories instead of the files; that form needs a newer Node than the 22 of this machine (design section 9), so the files are named here.
- Test baseline: 225 tests, 1 skipped, by `node --test $(git ls-files | grep 'test\.mjs$')`, 2026-12-26
- No change to the checks, the plugins, their versions or the existing documents (the Issue; design section 1).
- To back out, revert the commit of Task 1 (design section 8).

## Review Focus

- **The states of the command**: success with one and with several plugins (T-001, T-002), failure (T-003), no version (T-004) → Task 1: one test for each of TC-001 to TC-007
- **The order of the plugins**: a list in alphabetical order, or in the order of another catalog, would look right with one plugin → Task 1: TC-002
- **A plugin without skills**: the loop over the plugins leaves early for it, so an entry added at the end of the loop would miss it → Task 1: TC-010
- **The refusals of design section 6**: a root with no catalogs, and manifests that disagree → Task 1: TC-003 and TC-007
- **The shared part**: the existing tests and the CI use `checkMarketplace()` and the exit code → Task 1: the check of the earlier tests, and the command run on this repository
- **Provisional decisions**: not applicable: the trace has no P- row and the plan has no PL- row
- **Assumption: "no change to the documents" means the existing ones** (design section 10): if it means every document, the design and this plan have to leave the pull request → no check can show it; the gate asks
- **A check that cannot run here**: not applicable: every check of this plan runs here; the run on Node 26 is the CI's
- **Order risks**: not applicable: one task, nothing stored

## Plan decisions

not applicable: the design leaves nothing open that a user would see, store or be refused

## Tasks

### Task 1: Print each plugin and its version on success

- Trace rows: T-001, T-002, T-003, T-004, T-005
- Decisions: D-001, D-002, D-003
- Design rows: §3 Command line; §3 Test; §4 `checkMarketplace.listed`; §5 result and version; §6 argument, version, name; §7 `checkMarketplace()`
- Files:
  - Modify: `scripts/check-marketplace.mjs`
  - Modify: `scripts/check-marketplace.test.mjs`
- Check scope: `checkMarketplace()` and the command block (`scripts/check-marketplace.mjs`): the command block itself; the 20 earlier tests in `scripts/check-marketplace.test.mjs`; the CI step in `.github/workflows/ci.yml` (searched `check-marketplace` and `checkMarketplace` at 8ae8e15: 30 hits in 9 files, the rest are documents that quote no output)
- Tests changed: none
- Tests after: 235
- Takes from: none
- Hands to the next task: none: last task
- Commit: feat: list each plugin and its version when check-marketplace succeeds

Steps:

1. In `scripts/check-marketplace.test.mjs`, add a helper that runs `scripts/check-marketplace.mjs` as a command with `process.execPath` and a root directory as its argument, and returns stdout, stderr and the exit code. Add 10 tests, one for each case, each on its own temporary directory:
   - TC-001: `makeRepo()`: stdout is exactly `check-marketplace: 1 plugin(s), 1 skill(s) OK\n  demo 1.0.0\n`, stderr is empty, exit code 0.
   - TC-002: a second plugin `zeta` 2.1.0 with one skill (named as its directory); the Claude Code catalog lists `zeta`, `demo` and the other two list `demo`, `zeta`: stdout is exactly `check-marketplace: 2 plugin(s), 2 skill(s) OK\n  zeta 2.1.0\n  demo 1.0.0\n`, exit code 0.
   - TC-003: the Cursor manifest's version is 1.0.1: stdout is empty, stderr is one line that starts `plugin "demo": manifests disagree on version: `, exit code 1.
   - TC-004, TC-005, TC-011: `version` is deleted, an empty string, or `null` in all three manifests: the second line of stdout is exactly `  demo (no version)`, exit code 0.
   - TC-006: `version` is deleted from all three manifests and the Cursor catalog is named `x`: stdout is empty, stderr is exactly `.cursor-plugin/marketplace.json: name is "x", expected "trywith-dev"\n`, exit code 1.
   - TC-007: an empty directory: stdout is empty, stderr is exactly the three lines `.claude-plugin/marketplace.json: missing`, `.agents/plugins/marketplace.json: missing`, `.cursor-plugin/marketplace.json: missing`, exit code 1.
   - TC-010: `plugins/demo/skills` is deleted: stdout is exactly `check-marketplace: 1 plugin(s), 0 skill(s) OK\n  demo 1.0.0\n`, stderr is empty, exit code 0.
   - TC-012: `checkMarketplace()` is called twice in the test's process, each time on a new `makeRepo()`: `checkMarketplace.listed` equals `[{ name: 'demo', version: '1.0.0' }]`.
2. Run the test file. The tests of TC-001, TC-002, TC-004, TC-005, TC-010, TC-011 and TC-012 fail, because no plugin line is printed and `checkMarketplace.listed` does not exist (TC-009, before). The tests of TC-003, TC-006 and TC-007 pass already: they pin the failure output, which must not change.
3. In `checkMarketplace()`, collect `{ name, version }` from the first manifest of each plugin, right after its manifests are read and before the loop can leave early for a plugin without skills. Set the array as `checkMarketplace.listed` next to `checkMarketplace.counts`; each call starts a new array.
4. In the command block, after the existing line, print one line for each entry of `checkMarketplace.listed`: two spaces, the name, a space, and the version, or `(no version)` when the version is missing, `null` or empty. Leave the existing line and the failure branch as they are.
5. Run the test file again: 30 tests pass (TC-009, after). Run the other checks below.

Checks:

| Check | Run | Passes when | Runnable here |
|---|---|---|---|
| the success output (TC-001, TC-002, TC-010, TC-012; T-001, T-002) | `node --test scripts/check-marketplace.test.mjs` with Node | exit 0, 30 passed | confirmed: the same command on the current code, 20 passed, 2026-12-26 |
| no version (TC-004, TC-005, TC-011; T-004) | `node --test scripts/check-marketplace.test.mjs` with Node | exit 0, 30 passed | confirmed: shares the run of the first row |
| the failure output (TC-003, TC-006, TC-007; T-003) | `node --test scripts/check-marketplace.test.mjs` with Node | exit 0, 30 passed | confirmed: shares the run of the first row |
| the tests can fail (TC-009; T-005) | run the new test file against the script of the commit before this task, then against the changed script | before: exactly the tests of TC-001, TC-002, TC-004, TC-005, TC-010, TC-011 and TC-012 fail; after: 30 passed, the 20 earlier ones included | confirmed: shares the run of the first row |
| the command on this repository, as the CI calls it (TC-008; T-001) | in this checkout, `node scripts/check-marketplace.mjs` | exit 0; the first line is `check-marketplace: 1 plugin(s), 14 skill(s) OK`, the second and last is `  forge 3.0.1` | confirmed: ran it on the current code, exit 0 with the first line only, 2026-12-26 |
| no test was lost (225 before, 10 new) | `node --test $(git ls-files \| grep 'test\.mjs$')` | exit 0, 235 tests passed, 1 skipped | confirmed: the same command on the current code, 225 passed, 1 skipped, 2026-12-26 |
