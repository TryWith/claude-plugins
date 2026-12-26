# List each plugin and its version when check-marketplace succeeds: design

- Date: 2026-12-26
- Issue: https://github.com/TryWith/trywith-dev-agent-plugins/issues/27
- Trace: issue-27 (local file, not committed); written 2026-12-26T09:01:08Z; read at claude/exciting-dijkstra-ipk4jc @ 8ae8e15
- Size: small (all five criteria hold: one command, nothing stored, no interface that others rely on, every use of the shared code covered, five trace rows)

## 1. Goal and scope

When `node scripts/check-marketplace.mjs` succeeds, it says which plugins it checked and at which version, not only how many. In scope: the success output of that command, and tests of the command's success and failure output.

Out of scope: the checks themselves, the plugins, their versions and the existing documents (the Issue excludes them).

## 2. Approaches

- **Chosen (D-001): `checkMarketplace()` records the list while it reads the manifests**, in a new property next to `checkMarketplace.counts`, and the command block prints it. It changes one file and reads each manifest once.
- Not chosen: the command block reads the Claude Code catalog and the manifests again after the check. It leaves the function alone, but repeats the reading and the source-path rules in a second place, where they can drift.

## 3. Design

**Command line: `node scripts/check-marketplace.mjs`** (`scripts/check-marketplace.mjs`)

- `checkMarketplace(root)` sets `checkMarketplace.listed`: an array with one `{ name, version }` for each plugin whose manifest it read, in the order in which the function meets the plugins. Each call starts a new array, and a plugin without a `skills/` directory is on it too. That order is the Claude Code catalog's, because that catalog is read first (`scripts/check-marketplace.mjs:31-35`, `:71-99`). Name and version come from the plugin's first manifest; on success all manifests agree. The returned failures and `checkMarketplace.counts` stay as they are.
- Success (T-001, T-002): stdout has the existing first line, unchanged, then for each entry of the list one line: two spaces, the name, a space, the version. Exit code 0.
- Success, and no manifest of the plugin has a version (T-004): the line has `(no version)` in place of the version (D-002). Exit code 0, as today.
- Failure (T-003): as today. One line for each failure on stderr, nothing on stdout, exit code 1. The command block ends before it reaches the list.
- Whoever can run the command sees the output (D-003).

**Test: `scripts/check-marketplace.test.mjs`** (T-005)

- New tests run the script as a command, with the temporary repository of `makeRepo()` as its argument, and compare stdout, stderr and the exit code. The existing tests stay.

## 4. Where and how it persists

| State | Store | Scope | Lifetime | Who can read it | Notes |
|---|---|---|---|---|---|
| `checkMarketplace.listed` | memory, a property of the function | one process | until the next call of the function, or until the process ends | the code of that process; the command prints it to stdout | names and versions of public manifests, nothing personal or secret; T-001, D-001 |

## 5. Data state combinations

The result of the check, and whether the manifests have a version:

| | the manifests have a version | no manifest has a version |
|---|---|---|
| **consistent** | the first line, then `  <name> <version>` (T-001, T-002) | the first line, then `  <name> (no version)` (T-004, D-002) |
| **inconsistent** | the failures on stderr, no plugin line (T-003) | the failures on stderr, no plugin line (T-003) |

## 6. Input limits and error responses

| Input | Limit and format | When it is violated | Where it shows | Source |
|---|---|---|---|---|
| argument `[repo-root]` | optional, a path; default: the parent directory of `scripts/`; unchanged | a path with no catalogs: one `<catalog>: missing` line for each of the three catalogs, exit code 1, no plugin line | stderr | T-003 |
| `version` in the manifests | not checked, as today, except that all manifests agree; printed as it is | missing, `null` or empty in every manifest: `(no version)` is printed, exit code 0 | the plugin's line on stdout | T-004, D-002 |
| `name` in the manifests | equal to the name in the catalogs; unchanged | a failure line, exit code 1, no plugin line | stderr | T-003 |

| Condition | Response | What the user sees and what a retry does |
|---|---|---|
| 401, 403, 404, 409, 429, 5xx, result unknown | not applicable: a local command that sends no request | not applicable: it only reads files, so a second run gives the same output |

## 7. Shared code and impact

`checkMarketplace()` and the command block of `scripts/check-marketplace.mjs`: the function gains the property `listed`, and the block prints it.

| Use | Effect |
|---|---|
| the command block, `scripts/check-marketplace.mjs:178` and `:183` | changed: prints the list after the first line |
| `scripts/check-marketplace.test.mjs:52`, `:59`, `:60`, `:88`, `:144` | still correct: they use only the returned failures, which do not change |
| `.github/workflows/ci.yml:53` | still correct: it uses only the exit code, which does not change |

Impact range: the success output of the command, on a developer's machine and in the CI log. Searched with `git grep -E 'check-marketplace|checkMarketplace'`: 30 lines in 9 files; the rest are documents that name the command and quote no output.

## 8. Compatibility, migration and rollback

- Existing data: not applicable: nothing is stored.
- Other versions in use: a script that compares the whole stdout would see the new lines; the search of section 7 found none in this repository.
- Rollback: revert the commit.
- What tells that it broke: the tests of section 9, and the CI step that runs the command.

Documents and API definitions to update:
- not applicable: no document quotes the output. Searched `CLAUDE.md`, the READMEs and `docs/` for `check-marketplace`, `plugin(s)` and `skill(s) OK`

## 9. How it will be checked

All cases run here with `node --test scripts/check-marketplace.test.mjs` or by calling the command. `makeRepo()` is the test file's temporary repository with one plugin, `demo` 1.0.0, and one skill.

| Case | Steps | Done when | Trace rows | Checked by | Environment |
|---|---|---|---|---|---|
| TC-001 | run the script with the path of `makeRepo()` | stdout is exactly `check-marketplace: 1 plugin(s), 1 skill(s) OK\n  demo 1.0.0\n`, stderr is empty, exit code 0 | T-001 | integration test | Node |
| TC-002 | a second plugin `zeta` 2.1.0 with one skill; the Claude Code catalog lists `zeta`, `demo`; the other two catalogs list `demo`, `zeta`; run the script | stdout is exactly `check-marketplace: 2 plugin(s), 2 skill(s) OK\n  zeta 2.1.0\n  demo 1.0.0\n`, exit code 0 | T-002 | integration test | Node |
| TC-003 | set the Cursor manifest's version to 1.0.1; run the script | stdout is empty; stderr is the one line that starts `plugin "demo": manifests disagree on version: `; exit code 1 | T-003 | integration test | Node |
| TC-004 | delete `version` from all three manifests; run the script | the second line of stdout is exactly `  demo (no version)`, exit code 0 | T-004 | integration test | Node |
| TC-005 | set `version` to an empty string in all three manifests; run the script | the second line of stdout is exactly `  demo (no version)`, exit code 0 | T-004 | integration test | Node |
| TC-006 | delete `version` from all three manifests and name the Cursor catalog `x`; run the script | stdout is empty; stderr is exactly `.cursor-plugin/marketplace.json: name is "x", expected "trywith-dev"\n`; exit code 1 | T-003, T-004 | integration test | Node |
| TC-007 | run the script with the path of an empty directory | stdout is empty; stderr has exactly three lines, one `<catalog>: missing` for each catalog; exit code 1 | T-003 | integration test | Node |
| TC-008 | in this repository, run `node scripts/check-marketplace.mjs` with no argument | the first line is `check-marketplace: 1 plugin(s), 14 skill(s) OK`, the second and last is `  forge 3.0.1`; exit code 0 | T-001 | command run | this checkout |
| TC-009 | run the new tests against the script as it was before the change, then against the changed script | before: the tests of TC-001, TC-002, TC-004, TC-005, TC-010, TC-011 and TC-012 fail; after: every test of the file passes, the 20 earlier ones included | T-005 | test run | Node |
| TC-010 | delete `plugins/demo/skills` from `makeRepo()`; run the script | stdout is exactly `check-marketplace: 1 plugin(s), 0 skill(s) OK\n  demo 1.0.0\n`, stderr is empty, exit code 0 | T-001 | integration test | Node |
| TC-011 | set `version` to `null` in all three manifests; run the script | the second line of stdout is exactly `  demo (no version)`, exit code 0 | T-004 | integration test | Node |
| TC-012 | call `checkMarketplace()` twice in one process, each time on a new `makeRepo()` | `checkMarketplace.listed` equals `[{ name: 'demo', version: '1.0.0' }]` | T-001 | unit test | Node |

Viewpoints:

| Row | Usual | States | Limits | Errors | Rights | Repeats | Reach |
|---|---|---|---|---|---|---|---|
| T-001 | TC-001 | TC-002, TC-004, TC-010 | TC-005 | not applicable: the command sends no request; its failures are T-003 | not applicable: a local command that knows no roles (D-003) | TC-012 | TC-008 |
| T-002 | TC-002 | TC-001 | not applicable: the number of plugins has no limit in the script | not applicable: the command sends no request; its failures are T-003 | not applicable: a local command that knows no roles (D-003) | not applicable: it only reads files, so a second run changes nothing | TC-008 |
| T-003 | TC-003 | TC-006 | TC-007 | TC-003, TC-007 | not applicable: a local command that knows no roles (D-003) | not applicable: it only reads files, so a second run changes nothing | TC-009 |
| T-004 | TC-004 | TC-006 | TC-005, TC-011 | not applicable: a missing version is no failure today and the Issue excludes a new check | not applicable: a local command that knows no roles (D-003) | not applicable: it only reads files, so a second run changes nothing | TC-009 |
| T-005 | TC-009 | TC-009 | not applicable: a test file takes no input | TC-003 | not applicable: a test file knows no roles | not applicable: each test makes its own temporary repository | TC-009 |

The CI uses Node 26; this machine has Node 22, where `node --test scripts/` (a directory) fails, so the tests are run here by file name. The run on Node 26 is the CI's.

## 10. Decisions and assumptions

| ID | Question | Chosen | Over | Basis | Trace rows |
|---|---|---|---|---|---|
| D-001 | How does the command get the list? | `checkMarketplace()` records it in `checkMarketplace.listed` | the command block reads the catalog and the manifests again | what the repository does: `counts` is handed over the same way (`scripts/check-marketplace.mjs:172`, `:183`) | T-001, T-002 |
| D-002 | What stands on the line when no manifest has a version (missing, `null` or empty)? | `(no version)` | the word `undefined`, or leaving the line out | no source and no precedent; the sizes are equal and each is easy to undo, so the first listed was taken (a tie). A new failure was not an option: the Issue excludes changes to the checks | T-004 |
| D-003 | Who may run the command and see the list? | whoever can run it, as today | a restriction | what the repository does: the script checks no user, and the CI runs it on a public repository (`.github/workflows/ci.yml:53`) | T-001, T-002, T-003, T-004 |

Assumptions:

- "No change to the documents" in the Issue means the existing documents. This design and its plan are new files that forge commits, as the repository already does under `docs/forge/`. If it means every document, the two files have to leave the pull request.

## 11. Trace coverage

| Trace ID | Handled in | Notes |
|---|---|---|
| T-001 | §3 Command line | D-001, D-003 |
| T-002 | §3 Command line | D-001, D-003 |
| T-003 | §3 Command line | D-003 |
| T-004 | §3 Command line | D-002, D-003 |
| T-005 | §3 Test | |

Withdrawn in the trace: none

| Provisional ID | Adopted as | Handled in | Notes |
|---|---|---|---|
