# check-marketplace reports a file whose content is null: design

- Date: 2026-12-26
- Issue: https://github.com/TryWith/trywith-dev-agent-plugins/issues/30
- Trace: issue-30 (local file, not committed); written 2026-12-26 21:36:52 JST; read at forge/issue-30 @ 8ae8e15
- Size: small (all five criteria hold: one command, no stored state, no interface that others rely on, every use of the shared code is covered by a row, eight rows)

## 1. Goal and scope

`node scripts/check-marketplace.mjs` must not pass over a manifest whose whole content is `null`: it names the file and exits with 1, as it does for a manifest that is missing or is not valid JSON. Today the file is skipped and the command prints `OK`, so a broken manifest would reach the agents unnoticed.

In scope: the command's answer to a manifest or a catalog that parses to a value the command skips today, and the tests for it.

Out of scope: any change to the plugins, their versions or the existing documents (the Issue says so; P-001).

## 2. Approaches

- **Chosen: report it where the file is read (`readJson`).** `readJson` returns `null` to say "this failure is already recorded", and a file that contains `null` breaks that promise. Recording the failure there makes the promise true for both callers. Cost: a few lines in one function (D-001).
- Not chosen: check only the manifests, in the loop that reads them. It changes nothing for the catalogs, but leaves the same silent skip there (`scripts/check-marketplace.mjs:75`).
- Not chosen: check every file against a full schema. It would also change the answer for `[]`, `5` and `"x"`, which are reported today, and the Issue does not ask for it.

## 3. Design

CLI `node scripts/check-marketplace.mjs`:

- `scripts/check-marketplace.mjs`, `readJson` (lines 61-68): when the parsed value is one that the callers skip (`null`, `false`, `0`, `""`), record the failure `<path>: content is <value as JSON>, expected an object` and return `null`. The callers (lines 74 and 118) do not change.
  - One manifest is `null`: one failure line with its path, on standard error, exit code 1 (T-001, D-004).
  - All three manifests of a plugin are `null`: one line for each, exit code 1 (T-002).
  - A catalog is `null`: reported in the same way (T-005, D-002).
  - A manifest or a catalog is `false`, `0` or `""`: reported in the same way (T-006, D-003).
  - A manifest or a catalog is `[]`, `5` or `"x"`: no change, reported through the fields that differ (T-007, D-005).
  - A file is missing or is not valid JSON: no change (T-004).
  - Nothing is wrong: no change to the output, exit code 0 (T-003).
- As for a missing manifest today, the skipped file takes no part in the comparison of the fields, so it causes no second failure line.
- `scripts/check-marketplace.test.mjs`: tests for the cases of section 9 (T-008).

Permission: none. The command reads local files with the rights of whoever runs it (D-006).

## 4. Where and how it persists

not applicable: the command only reads files and writes to standard output and standard error; the change adds no state

## 5. Data state combinations

Which file it is, against what the file holds:

| | a plugin's manifest | a catalog |
|---|---|---|
| **missing** | `<path>: missing`, as today (T-004) | `<path>: missing`, as today (T-004) |
| **not valid JSON (also an empty file)** | `<path>: invalid JSON: <reason>`, as today (T-004) | `<path>: invalid JSON: <reason>`, as today (T-004) |
| **`null`** | `<path>: content is null, expected an object` (T-001, T-002, D-004) | `<path>: content is null, expected an object` (T-005, D-002) |
| **`false`, `0`, `""`** | `<path>: content is <value>, expected an object` (T-006, D-003) | `<path>: content is <value>, expected an object` (T-006, D-003) |
| **`[]`, `5`, `"x"`** | the fields that differ, as today (T-007, D-005) | `<path>: name is undefined, expected "trywith-dev"`, as today (T-007, D-005) |
| **an object** | compared as today (T-003) | compared as today (T-003) |

## 6. Input limits and error responses

| Input | Limit and format | When it is violated | Where it shows | Source |
|---|---|---|---|---|
| content of a manifest (`plugin.json`) | valid JSON whose value is not `null`, `false`, `0` or `""` | a failure line with the path, exit code 1 | standard error | T-001, T-002, T-004, T-006 |
| content of a catalog (`marketplace.json`) | valid JSON whose value is not `null`, `false`, `0` or `""` | a failure line with the path, exit code 1 | standard error | T-004, T-005, T-006 |

| Condition | Response | What the user sees and what a retry does |
|---|---|---|
| 401, 403, 404, 409, 429, 5xx, unknown result | not applicable: the command makes no request over a network and writes nothing, so a second run gives the same answer | not applicable: see the cell to the left |

## 7. Shared code and impact

- `readJson` inside `checkMarketplace` (`scripts/check-marketplace.mjs:61`): changed. Its two uses, the catalogs (line 74) and the manifests (line 118), keep skipping a `null` result; what is new is that a failure is always recorded before it. Both uses are covered (T-001, T-002, T-004, T-005, T-006, T-007).
- `checkMarketplace` (exported, line 58): same signature and same return type, a list of strings. Its uses are the command itself (line 178) and `scripts/check-marketplace.test.mjs`; `.github/workflows/ci.yml:53` runs the command (T-001, T-003, T-008).

Impact range: the command run by hand and in CI. For this repository, whose files are all objects, the output is the same as before.

## 8. Compatibility, migration and rollback

- Existing data, clients and order of release: not applicable: a development script with no stored data, not shipped with a plugin.
- Rollback: revert the commit.
- What tells that it broke: the CI jobs "Catalogs and manifests" and "Tests (scripts)".

Documents and API definitions to update:
- not applicable: searched `check-marketplace` in `docs/`, the three READMEs and `CLAUDE.md`; they give the command and what it compares, and all of that stays true

## 9. How it will be checked

The fixture is `makeRepo()` of `scripts/check-marketplace.test.mjs`: a consistent marketplace with one plugin, `demo`.

| Case | Steps | Done when | Trace rows | Checked by | Environment |
|---|---|---|---|---|---|
| TC-001 | in the fixture, set the content of one manifest to `null`; once each for the Claude, Codex and Cursor manifest | `checkMarketplace` returns exactly one line, `plugins/demo/.<agent>-plugin/plugin.json: content is null, expected an object` | T-001 | unit test | Node.js |
| TC-002 | in the fixture, set the content of all three manifests to `null` | exactly three lines, that text once for each manifest, and no other line | T-002 | unit test | Node.js |
| TC-003 | run the command on this repository, before and after the change | the output is `check-marketplace: 1 plugin(s), 14 skill(s) OK` both times, exit code 0 | T-003 | a run of the command | this checkout |
| TC-004 | in the fixture, for the Codex manifest and then for the Cursor catalog, once each: delete the file; set it to `{`; empty it | exactly one line each: `<path>: missing`; for the other two, a line that starts `<path>: invalid JSON: ` | T-004 | unit test | Node.js |
| TC-005 | the steps of the Issue: set the Cursor manifest to `null` and run the command as a program | standard error is the one line of TC-001 for that file, standard output is empty, exit code 1 | T-001 | integration test that starts the command on the fixture; the Issue's own steps in a throwaway copy of this repository | Node.js |
| TC-006 | in the fixture, set the Cursor catalog to `null` | exactly one line, `.cursor-plugin/marketplace.json: content is null, expected an object` | T-005 | unit test | Node.js |
| TC-007 | in the fixture, set all three catalogs to `null` | the line of TC-006 once for each catalog, and `plugins/demo: is in no catalog`; no other line | T-005 | unit test | Node.js |
| TC-008 | in the fixture, set the Cursor manifest, then the Cursor catalog, to `false`, `0` and `""` in turn | exactly one line each: `<path>: content is false, expected an object`, `... content is 0, ...`, `... content is "", ...` | T-006 | unit test | Node.js |
| TC-009 | in the fixture, set the Cursor manifest, then the Cursor catalog, to `[]`, `5` and `"x"` in turn | the whole list is the one that the script of 8ae8e15 returns for the same fixture: for the manifest 7 lines (the manifests disagree on name, version, description and license; its name, license and skills are `undefined`), for the catalog 2 lines (its name is `undefined`; the plugin "demo" is missing from it) | T-007 | unit test | Node.js |
| TC-010 | run `node --test scripts/` with the new tests, on the script of 8ae8e15 and on the changed script | the test of TC-001 fails on the old script and all tests pass on the changed one | T-008 | a run of the tests | Node.js |

Viewpoints:

| Row | Usual | States | Limits | Errors | Rights | Repeats | Reach |
|---|---|---|---|---|---|---|---|
| T-001 | TC-001, TC-005 | TC-001, TC-002 | TC-001, TC-004 | TC-005 | not applicable: the command has no roles, it reads local files | not applicable: the command writes nothing, so a second run reads the same files | TC-006 |
| T-002 | TC-002 | TC-002 | not applicable: the row fixes the content of all three files to `null` | TC-002 | not applicable: the command has no roles, it reads local files | not applicable: the command writes nothing, so a second run reads the same files | TC-007 |
| T-003 | TC-003 | TC-003 | not applicable: the row is the case with no wrong content | not applicable: the row is the case with no failure | not applicable: the command has no roles, it reads local files | not applicable: the command writes nothing, so a second run reads the same files | TC-003 |
| T-004 | TC-004 | TC-004 | TC-004 | TC-004 | not applicable: the command has no roles, it reads local files | not applicable: the command writes nothing, so a second run reads the same files | TC-004 |
| T-005 | TC-006 | TC-006, TC-007 | TC-008 | TC-006 | not applicable: the command has no roles, it reads local files | not applicable: the command writes nothing, so a second run reads the same files | TC-007 |
| T-006 | TC-008 | TC-008 | TC-008, TC-009 | TC-008 | not applicable: the command has no roles, it reads local files | not applicable: the command writes nothing, so a second run reads the same files | TC-008 |
| T-007 | TC-009 | TC-009 | TC-009 | TC-009 | not applicable: the command has no roles, it reads local files | not applicable: the command writes nothing, so a second run reads the same files | TC-009 |
| T-008 | TC-010 | TC-010 | not applicable: the row is about the presence of a test, which takes no input | TC-010 | not applicable: running the tests has no roles | not applicable: each test makes its own temporary directory | TC-010 |

Nothing in this list needs a tool that is missing here.

## 10. Decisions and assumptions

| ID | Question | Chosen | Over | Basis | Trace rows |
|---|---|---|---|---|---|
| D-001 | Where is the silent skip fixed? | in `readJson`, where the file is read | only in the loop that reads the manifests | the confirmed cause: `readJson` returns `null` without a recorded failure (`scripts/check-marketplace.mjs:63`) | T-001, T-002 |
| D-002 | What happens for a catalog whose content is `null`? | it is reported like a manifest | leaving it skipped, as today | rule 2: a missing or unparsable catalog is already reported exactly like a manifest (`scripts/check-marketplace.mjs:65`) | T-005 |
| D-003 | What happens for `false`, `0` and `""`? | they are reported like `null` | reporting `null` only | rule 2: the callers skip them by the same test (`scripts/check-marketplace.mjs:75`, `:119`), so the same silent success would stay | T-006 |
| D-004 | What does the failure line say? | `<path>: content is <value as JSON>, expected an object` | `<path>: invalid JSON: ...`, which would be untrue, since `null` is valid JSON | rule 2: the neighbouring lines say `name is <value>, expected ...` (`scripts/check-marketplace.mjs:78`) | T-001, T-002, T-005, T-006 |
| D-005 | Does the answer for `[]`, `5` and `"x"` change? | no | reporting them with the new line too | rule 3, the smaller change: they already fail with exit code 1 | T-007 |
| D-006 | Who may run the command? | anyone with the files; no permission is added | none: the only way | rule 2: the script checks no permission today | T-001, T-002, T-003, T-004, T-005, T-006, T-007, T-008 |

Assumptions: none. Every statement about today's behaviour was read or run at 8ae8e15.

## 11. Trace coverage

| Trace ID | Handled in | Notes |
|---|---|---|
| T-001 | §3 One manifest is `null` | D-001, D-004, D-006 |
| T-002 | §3 All three manifests are `null` | D-001, D-004, D-006 |
| T-003 | §3 Nothing is wrong | D-006 |
| T-004 | §3 A file is missing or is not valid JSON | D-006 |
| T-005 | §3 A catalog is `null` | D-002, D-004, D-006 |
| T-006 | §3 `false`, `0` or `""` | D-003, D-004, D-006 |
| T-007 | §3 `[]`, `5` or `"x"` | D-005, D-006 |
| T-008 | §3 `scripts/check-marketplace.test.mjs` | D-006 |

Withdrawn in the trace: none

| Provisional ID | Adopted as | Handled in | Notes |
|---|---|---|---|
| P-001 | 今ある文書・プラグイン・バージョンは変えない。この Issue の設計書と計画の新しいファイルだけを足す | §1 Out of scope |  |
