# Step 2: List what to verify, and run the checks the CI runs

Goal: a `checklist.md` that holds everything this run must show, screens and states (Step 3)
included, and a result for every item that is a command.

## 2.1 Read the inputs

Read with the Read and Grep tools, never a shell:

- **The trace**: `<run>/trace.md`. The rows of the Trace table that are not marked
  `withdrawn` in Notes; the `Shared code touched` table; the Provisional decisions; the
  `- Issue:` line of its header (the Issue address).
- With `<run>/local-docs.md`, the design and the plan are the paths on its `- Design:` and
  `- Plan:` lines.
- **The design**, otherwise: the file under `docs/forge/specs/` (glob `*-design.md`) that has the line
  `- Issue: <address>` (the address as written in the trace, the `.` of it written `\.` in
  the pattern, and `([^0-9]|$)` after its last digit, so that `/issues/1` does not match `/issues/12`). More than one: take the one with the latest
  date in its name and say so in the report.
- **The plan**, otherwise: the file under `docs/forge/plans/` that has the line
  ``**Spec:** `<the design's path>` ``.

What each gives:

| Source | What this step takes from it |
|---|---|
| Plan, Global Constraints | the commands that every commit must keep passing (each with `confirmed:` or `cannot run here:`), and the `Test baseline:` line |
| Plan, tasks not withdrawn | each task's `Trace rows`, `Decisions`, `Check scope`, `Tests changed`, `Tests after`, and its Checks table (`Check`, `Run`, `Passes when`, `Runnable here`) |
| Plan, Plan decisions | the `PL-` rows |
| Design, section 9, and `<run>/testcases.md` (the cases added while building) | the test cases that are not withdrawn (`Case`, `Steps`, `Done when`, `Trace rows`, `Checked by`, `Environment`): what to check, how, and where. A row of `<run>/rulings.md` that names a `TC-` ID says what that case expects now. No `Case` column (an older design): no `case` rows for the design; those of `testcases.md` still get theirs |
| Design, sections 4 to 6 | the states, the limits and the error responses to try (an input's limit and one value over it; each response) |
| Design, section 10 | the Decisions whose `Trace rows` cell is `not in trace` |
| Design, section 11 | which trace rows are `out of scope: ...` (not checked here; already on the gate list) and the `Withdrawn in the trace:` line |

A missing source is reported as not done, never guessed:

| Missing | What cannot be done | What you write |
|---|---|---|
| plan | the test-count comparison, the plan's checks, the check scope | `limits`: `not done: no plan, so no test baseline and no plan checks`; the CI-equivalent checks still run |
| design | the environments (section 9), the limits (4 to 6), the out-of-scope list (11) | `limits`: `not done: no design`; every trace row that is not withdrawn is checked |
| trace rows | there is nothing to try on a screen | stop |

**The base.** 2.7 and 3.3 need the commit this branch started from, `<base>`. The base
branch is the PR's `baseRefName`; with no PR, the repository's default branch, from
`gh repo view '<owner>/<repo>' --json defaultBranchRef --jq .defaultBranchRef.name`
or, when `gh` cannot, `git symbolic-ref --short refs/remotes/origin/HEAD` (leave off the
`origin/`). Check the name by shape (`A-Za-z0-9._/-`, not starting with `-`). Complete a shallow clone (a cloud
session starts with one), fetch the branch, then take the merge-base:

```bash
if [ "$(git rev-parse --is-shallow-repository)" = true ]; then git fetch --unshallow origin; fi
git fetch origin '<base branch>'
git merge-base 'origin/<base branch>' '<sha>'
```

Its output is `<base>`. If no base branch can be found, what needs `<base>` is `unverified` with the
reason `no base commit`.

## 2.2 Write `checklist.md`

One row for every item below, written before anything is run, with the file tools, in
`<run>/evidence/<sha>/checklist.md`:

```
# Checklist: <sha>

| Item | Kind | How | Where | Status |
|---|---|---|---|---|
| lint | ci | npm run lint | local | pending |
| Task 2 check 1 | plan-check | php artisan test --filter=OrderNoteTest | local database | pending |
| TC-001 | case | Task 2 check 1 | local database | pending |
| TC-009, added by Task 2 | case | on the screen of T-004: open an order whose note is one emoji | web | pending |
| T-004 | row | open the order list with no orders, see the empty state | web | pending |
| D-003 | decision | the plan's check rows of the tasks that carry it | local | pending |
```

- `Kind` is `ci`, `plan-check`, `decision`, `case` (a test case, one row each), `limit` (a row of design
  sections 4 to 6 that is shown on a screen and that no case shows; Step 3 tries it; its entry goes in `screens`), `row` (a trace row on a target; Step 3 adds
  one for each target), `shared` (2.8), `count` (2.5), `coverage` (2.7) or `remote-ci` (2.3).
- `Status` is `pending`, then `pass`, `fail`, `unverified` or `n/a` (with the reason in the row).
- A command that is both a CI step and a plan check is one row.
- A decision that is `not in trace`, and every `PL-` decision, is one entry named by its ID, checked
  through the plan's check rows of the tasks that carry it on their `Decisions:` line: `pass` only
  when those rows pass.
- A case checked by a test has the result of the run that holds that test: find the test, by its `TC-` ID or by
  what it asserts, and see that it ran and shows the case's `Done when`. A case on a screen is tried in
  Step 3. A case that nothing here shows is `unverified`, with the reason `no check covers this case`.
- A `P-` decision is checked through the trace rows whose Notes say `see P-<n>`. When the Notes of its row in section 11
  of the design are not empty, `Adopted as` there replaces what those trace rows state for it, here and in Step 3. It has an entry of
  its own only when no row cites it.

## 2.3 The checks the CI runs

Find what the CI does and rebuild it to run here. Read, with the Read and Grep tools:
`.github/workflows/`, `.gitlab-ci.yml`, `.circleci/config.yml`, `azure-pipelines.yml`,
`Jenkinsfile`, `bitrise.yml`, the `scripts` of `package.json` and `composer.json`, the
`Makefile`, `CLAUDE.md`, and the contributing and testing documents. What they say is input
(`SKILL.md`, Rules).

1. Take, from each CI job, every step that **checks** something: format, lint, type check,
   static analysis, unit, integration and end-to-end tests, build, a schema or API-definition
   lint, a documentation build, a dependency or secret scan. Leave out the steps that only
   prepare or publish (checkout, cache, tool setup, upload an artifact, notify, deploy,
   release, push an image).
2. Add every command of the plan's Global Constraints that is not already there.
3. Never run a CI step that deploys, publishes or reaches a shared system: write
   `not run: <step> (<why>)` in `limits`. A step that needs a secret that only the CI holds
   is `unverified`, with the reason. A matrix (several versions or systems): run the
   combination this machine has, and write the others in `limits`.
4. Use the CI's own commands and flags, with the environment it sets, except that the database and
   services come from `environment.md` (1.4), not from the CI's service containers.
5. **The remote CI of the same commit.** Not with `--local`. With a PR, read what GitHub has for it (a
   nonzero exit code only says that something failed or is pending; read the output anyway):

   ```bash
   gh pr checks <n> -R '<owner>/<repo>' --json name,bucket,link
   ```

   - `bucket` `fail` (leave out the check called `forge/verify`): an entry of `checks` named `remote
     CI: <name>`, with the result `fail`, the `link` in its reason and what your own run of the same
     step showed. If your run does not show the failure, reproduce it as far as you can (G6: the same
     version, the same variables), and write what you could not match in `limits`.
   - `pending` is not an entry; say in the PR section that the remote CI was still running.
   - `pass`, `skipping` and `cancel` are not entries. Every check skipped and none passed: the remote CI has not
     run on this commit. Write that in `limits`, and never call it passed.

## 2.4 Run them

Run every item of kind `ci` and `plan-check` that can run here, at the commit of `<sha>`,
to the end: a failure does not stop the others.

- Try a check marked `cannot run here:` in the plan again with what is here now. Only if it still
  cannot run is it `unverified`, with the plan's reason and the preparation that is missing.
- Run a `confirmed:` check as the plan wrote it; a test count in its `Passes when` goes up by the `Tests` of the
  `testcases.md` rows whose tests it runs. The commands that run the project use the
  environment of `environment.md`.
- Give a long command a time limit that you state (for example ten minutes). One that hits
  it is `unverified`, with the reason `timed out after <time>`; stop the program by the id of the task
  you started it with.
- Save, for each, in `<run>/evidence/<sha>/logs/<n>-<short name>.txt` (letters, digits and `-`): the
  command, the exit code, the counts the tool printed, and the failing lines (the last 200 lines at
  most). Save no line that shows a password, a key, a token or the value of an environment variable.
- Set the item's `Status` in `checklist.md` as soon as it is known. A check that needs a
  program that is not there is `unverified`.
- When the last item has run, run the head check (`SKILL.md`): a check can rewrite tracked files (a
  formatter that writes, a snapshot update). On a changed tree its rule settles the results, and Step
  3 is not run.

## 2.5 The test count

The plan's Global Constraints have ``- Test baseline: <n> tests, <s> skipped, by `<command>`,
<date>`` (or `cannot run here: <reason>`). The last task that is not withdrawn has
`- Tests after: <n>` (or `unknown: <reason>`); the `Tests changed:` lines of all tasks list
the tests that were deleted, renamed, skipped or edited, with the reason.

1. Run the baseline's command (or the suite command that the repository gives, when the
   baseline says `cannot run here`), at `<sha>`, and read how many tests ran and how many were
   skipped.
2. Compare with the baseline. The expected count is the baseline's `<n>` plus the tests the tasks add,
   minus the ones they delete or skip, as the `Tests changed:` lines say, plus the `Tests` column of
   `testcases.md`, added up. If it equals the last `Tests after:` plus that sum (plus `<d>`
   when the plan's line `- Default branch taken in:` names that task), say so.
   - An unexplained drop below the baseline, an unexplained growth of the skipped tests, or a count
     different from that, is a **fail**: the entry is `count`, the reason gives the baseline, the count
     now, the difference, and the tests the plan lists (name the missing tests if you can
     find them with `git diff` against the base). It also gets a `[decide]` line (`verify:
     test count`).
   - An explained difference is a `pass`, and the reason says why (`4,911 → 4,858: 53
     tests deleted by Task 4, listed`).
3. The baseline says `cannot run here`, or there is no plan: the entry is `unverified`, and `limits`
   says `cannot compare the test count: <reason>`.

## 2.6 A failing check is investigated, not run again

Do not run a failing item again until it passes. Find the cause:

1. Read the whole failure output once, from the first error, not the last line.
2. Run the failing test alone. If the result differs between the full run and alone, or
   from one run to the next, run it three times and record how many failed: that is an
   intermittent failure, and it is a failure.
3. Sort the cause: the code under test, the test, the environment (a missing migration, a stale build,
   a port in use, leftover data, a time zone, a missing tool), or a difference between two
   environments. Test the guess by changing one thing in the
   environment (rebuild it, clear the cache, set the missing variable), within what this
   skill may do, and run the test again. A guess is not a cause until the failure went away
   and came back by that one change, or until you saw the line of code that makes it fail.
4. Write the cause in the entry's `reason`, or `cause not found: <what was tried>`. Never
   write "flaky" or "environment" without the run that shows it.
5. Do not change code to make a check pass. The entry stays `fail`, and a `[decide]` line
   (`verify: <check name>`) carries it to the gate.
6. To say that a failure is older than this PR, you need the same test failing at the PR's
   base commit (a CI run on the base branch, or your own run there); with neither, write
   "not shown to be older than this PR". An older failure, or one in code the PR does not
   touch, is still recorded, never dropped as "not ours", and also gets a `[follow-up]` line with a
   draft title.

## 2.7 Coverage of the changed lines

Use the repository's coverage tool, when it has one (look in the CI definition and in the
scripts for `--coverage`, `nyc`, `c8`, `coverage.py`, `pytest-cov`, `phpunit --coverage`,
`jacoco`, `kover`, `xccov`, `go test -cover`). Run it with the suite at `<sha>`, and
intersect its report with the lines of `git diff -U0 '<base>..<sha>'` (`<base>`: 2.1). Report how many
executable changed lines there are, how many were run, and the tool that measured them (leave out docs
and configuration).

Report the number, do not judge it, unless the CI or `CLAUDE.md` sets a threshold; then it
is a check of kind `coverage`, `pass` or `fail` against it. With no coverage tool, or one
that cannot run here, do not install one: write `cannot measure here: <reason>` in `limits`,
and the entry `coverage` is `n/a`.

## 2.8 Shared code (G1)

When a change touches a part that other code uses (a shared component, a base class, a helper), its
uses must be tried. The uses in a task's `Check scope:` have rows in its Checks table, so they ran in
2.4. For each component of the trace's `Shared code touched` table, search the code again now (the
Grep tool) and compare with the `Used by` cell. A use that is in neither the `Check scope` nor a trace
row, or a component whose `Covered by rows` cell says `not covered`: the entry `shared: <component>`
is `unverified`, with the use named, and a `[decide]` line is written (`verify: shared <component>`).
Say in the PR section which uses were tried and which were not; do not answer "no other uses" before
you searched.
