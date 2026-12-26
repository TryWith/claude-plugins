# check-marketplace reports a file whose content is null: plan

**Spec:** `docs/forge/specs/2026-12-26-check-marketplace-null-content-design.md`

**Spec at:** 1549b58

**Goal:** Whoever runs `node scripts/check-marketplace.mjs`, by hand or in CI, is told the path of a manifest or catalog whose whole content is `null` (or `false`, `0`, `""`), and the command exits with 1 instead of printing `OK`.

## Global Constraints

- Change no plugin, no version and no existing document (the Issue; P-001). The design and this plan are the only new documents.
- Commit subjects follow Conventional Commits in English and end with the Issue number (git log). A commit stages the files of its task by name; never `git add .`, `git add -A` or `git commit -a`.
- Before every commit these must pass, each from the repository root (CLAUDE.md, Validation; confirmed: ran all of them on the current code, 2026-12-26): `node --test plugins/forge/hooks/`, `node --test plugins/forge/skills/`, `node --test scripts/`, `node scripts/check-marketplace.mjs`, `node plugins/forge/evals/check-patterns.mjs`, `claude plugin validate . --strict`, `claude plugin validate plugins/forge --strict`.
- Test baseline: 226 tests, 0 skipped, by `node --test plugins/forge/hooks/ plugins/forge/skills/ scripts/`, 2026-12-26
- Backing out is reverting the commit (design section 8).

## Review Focus

- **A second, untrue line for one file**: a missing or unparsable file must not also be reported as `content is null` → Task 1: the test of TC-004, which compares the whole list for a manifest and for a catalog
- **The states of a file's content** (T-001, T-002, T-004, T-005, T-006, T-007): each has an exact expected list → Task 1: the tests of TC-001, TC-002, TC-004, TC-006 to TC-009
- **The exit code**: the function returns a list, only the command sets the code → Task 1: the test of TC-005, which starts the command
- **The shared part `readJson`**: it reads the catalogs and the manifests → Task 1: the tests of TC-001 and TC-006
- **P-001**: a person may decide that the two new documents do not belong in this pull request → Task 1: `git diff --name-only` lists only the two script files besides them
- **Assumptions, open points, checks that cannot run here, order risks**: not applicable: the design has no assumption and no open point, every check was run here, and there is one task

## Plan decisions

not applicable: the design leaves nothing open that a user would see, store or be refused

## Tasks

### Task 1: Report a file whose content the checker skips today

- Trace rows: T-001, T-002, T-003, T-004, T-005, T-006, T-007, T-008
- Decisions: D-001, D-002, D-003, D-004, D-005, D-006, P-001
- Design rows: §3 CLI `node scripts/check-marketplace.mjs`; §5 Which file it is, against what the file holds; §6 content of a manifest; §6 content of a catalog; §7 `readJson`; §7 `checkMarketplace`
- Files:
  - Modify: `scripts/check-marketplace.mjs`
  - Modify: `scripts/check-marketplace.test.mjs`
- Check scope: `readJson` and `checkMarketplace` (`scripts/check-marketplace.mjs`): the catalogs loop; the manifests of a plugin; the command itself, which `.github/workflows/ci.yml` runs; `scripts/check-marketplace.test.mjs` (searched `check-?[mM]arketplace` and `readJson` in all files; `readJson` has 2 calls in the script, the functions of that name in `forge-guard.mjs` and in the test file are others)
- Tests changed: none
- Tests after: 234
- Takes from: none
- Hands to the next task: none: last task
- Commit: fix(scripts): report a manifest or catalog whose content is null (#30)

Steps:

1. In `scripts/check-marketplace.test.mjs`, at the end under the comment `// Broken input`, add 8 tests that use `makeRepo` and compare the whole list that `checkMarketplace` returns with `assert.deepEqual` (for `invalid JSON` in TC-004: the list has one line, and its start is compared):
   1. TC-001: one manifest is `null`, once each for the Claude, Codex and Cursor manifest: exactly `plugins/demo/.<agent>-plugin/plugin.json: content is null, expected an object`.
   2. TC-002: all three manifests are `null`: exactly three such lines, in the order Claude, Codex, Cursor.
   3. TC-004: for the Codex manifest and then for the Cursor catalog, the file deleted, set to `{`, and emptied: exactly one line; `<path>: missing` for the first, a line that starts `<path>: invalid JSON: ` for the other two.
   4. TC-005: the Cursor manifest is `null` and the command is started with `spawnSync(process.execPath, [<path of check-marketplace.mjs>, <fixture>])`, the script's path built from `repoRoot`: exit code 1, standard output empty, standard error exactly the line of TC-001 for the Cursor manifest and a newline.
   5. TC-006: the Cursor catalog is `null`: exactly `.cursor-plugin/marketplace.json: content is null, expected an object`.
   6. TC-007: all three catalogs are `null`: that line once for each catalog in the order Claude, Codex (`.agents/plugins/marketplace.json`), Cursor, then `plugins/demo: is in no catalog`.
   7. TC-008: the Cursor manifest and then the Cursor catalog set to `false`, `0` and `""` in turn: exactly `<path>: content is false, expected an object`, `<path>: content is 0, expected an object`, `<path>: content is "", expected an object`.
   8. TC-009: the Cursor manifest and then the Cursor catalog set to `[]`, `5` and `"x"` in turn: exactly the list the script returns before the change, written out in the test: 7 lines for the manifest (the manifests disagree on name, version, description, license; then name, license and skills of the Cursor manifest are `undefined`), 2 lines for the catalog (its name is `undefined`; plugin "demo" is missing from it).
2. Run `node --test scripts/`: the tests of TC-001, TC-002, TC-005, TC-006, TC-007 and TC-008 fail, because the script returns no line for the skipped file; those of TC-004 and TC-009 pass, because they pin what must not change.
3. In `readJson` of `scripts/check-marketplace.mjs`, when the parsed value is falsy (`null`, `false`, `0`, `""`), push `<file>: content is <JSON.stringify of the value>, expected an object` to `failures` and return `null`; otherwise return the value. A comment says why: the callers skip a `null` result as already reported.
4. Run `node --test scripts/` again: 28 tests pass. Run the other checks of Global Constraints.
5. In a throwaway copy of this repository outside the checkout, set `plugins/forge/.cursor-plugin/plugin.json` to `null` and run the copy's command from inside the copy: it names the file and exits with 1.

Checks:

| Check | Run | Passes when | Runnable here |
|---|---|---|---|
| the content of a manifest (TC-001, TC-002, TC-004, TC-008, TC-009; T-001, T-002, T-004, T-006, T-007) and of a catalog (TC-004, TC-006, TC-007, TC-008, TC-009; T-005) | `node --test scripts/` | exit 0, 28 passed, the 8 new tests among them | confirmed: the same command on the current code, 20 passed, 2026-12-26 |
| the command names the file and fails (TC-005; T-001) | `node --test scripts/`, and step 5 by hand in the throwaway copy | the test passes; by hand: standard error `plugins/forge/.cursor-plugin/plugin.json: content is null, expected an object`, no standard output, exit 1 | confirmed: ran the same steps on a copy of the current code, it printed OK and exited 0, 2026-12-26 |
| nothing changes for this repository (TC-003; T-003) | `node scripts/check-marketplace.mjs` | `check-marketplace: 1 plugin(s), 14 skill(s) OK`, exit 0 | confirmed: ran it on the current code, that output, exit 0, 2026-12-26 |
| the new test fails without the change (TC-010; T-008) | `node --test scripts/` with the new tests, on the script of 8ae8e15 and on the changed script | the test of TC-001 fails on the old script; all 28 pass on the changed one | confirmed: the runner is the one of the first row, 2026-12-26 |
| no test was lost (226 before, 8 new) | `node --test plugins/forge/hooks/ plugins/forge/skills/ scripts/` | exit 0, 234 tests | confirmed: the same command on the current code, 226 tests, 2026-12-26 |
| only the two script files change besides the two documents (P-001) | `git diff --name-only origin/main...HEAD` | the two files of this task, the design and this plan | confirmed: ran it, it listed the design, 2026-12-26 |
