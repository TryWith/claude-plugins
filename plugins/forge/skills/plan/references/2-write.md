# Step 5 (write): Write the plan

Goal: one file that later skills can find every part of by its name, and that an implementer can
follow without the conversation. Read `references/3-check.md` when the plan has been written, not
before.

## 2.1 The layout

**Where the file goes and what it is called.**

```
docs/forge/plans/<date>-<topic>.md
```

- `<date>` is today's date, as `YYYY-MM-DD`, from the `date` command.
- `<topic>` is the design's file name without its leading `YYYY-MM-DD-` and the ending `-design.md`.
  It must match `^[a-z0-9]+(-[a-z0-9]+)*$` and be at most 50 characters; if it does not, make one up
  in your own words that does. Check the shape before you use the name anywhere: it goes into the
  commit command.
- When a plan already exists (1.1), keep its name.
- Write the plan with the Write and Edit tools; the first write creates the directory.

**The layout.** The parts, and the lines at the top of a task, stand in the order of the example in 2.3, all of
them in every task, with nothing after the last task. `- Updates document:` is on document tasks only. A task that no longer applies is
the heading alone: `### Task 4: <name> (withdrawn: <reason>)`.

**The literals that other skills read.** These stay exactly as written, whatever language the rest of
the plan is in: the skill named finds each by this spelling and by nothing else.

| Literal | Read by, and for what |
|---|---|
| Header `**Spec:**`, with the design's path in backticks, relative to the repository root | review-design, implement, verify, finalize (find the design by it) |
| Header `**Spec at:**`: a short SHA or `uncommitted` (`local <12 characters>` with `<run>/local-docs.md`) | plan, on a re-run (1.3); review-design (tells a forge plan by it) |
| The headings `## Global Constraints`, `## Review Focus`, `## Plan decisions`, `## Tasks` | implement (Global Constraints and Review Focus go to its implementers and reviewers), review-design, plan (3.1) |
| In Global Constraints, one line ``- Test baseline: <n> tests, <s> skipped, by `<command>`, <YYYY-MM-DD>``, or `- Test baseline: cannot run here: <reason>` | verify, implement (compare their count with `<n>`) |
| Plan decisions: columns `ID`, `Question`, `Chosen`, `Over`, `Basis`, `Tasks`; IDs `PL-` and at least three digits; Basis starting `repository practice:`, `user decision <YYYY-MM-DD>` or `review finding:`; Tasks as `Task <n>` separated by `, `; or the one line `not applicable: <reason>` | develop (`answers.md` may name a `PL-` ID), plan (1.3), verify |
| `### Task <n>: <name>`, and a trailing `(withdrawn: <reason>)` | implement (in the order written; skips a withdrawn task), verify, review-design |
| `- Trace rows:` with `T-` IDs (at least three digits) separated by `, `, or `none` | implement, verify, review-design, plan (3.1) |
| `- Decisions:` with `D-`, `P-` and `PL-` IDs separated by `, `, or `none` | implement (follows them), verify (checks those that are `not in trace`, and every `PL-`), plan (3.1) |
| `- Design rows:` with `§<number> <item>` separated by `; ` | review-design, implement (which part of the design to open) |
| `- Files:` with the sub-lines `  - Create:`, `  - Modify:`, `  - Delete:`, each a path in backticks and no line number (a `Delete:` path is a file, never a directory); or `- Files: none: <why>` for a check-only task | implement (the only files the task may touch without a ruling in `rulings.md`, and that its commit stages; a directory to delete is BLOCKED), review-design |
| `- Check scope:` | implement (runs the check of every use), verify, review-design |
| `- Tests changed:` `none`, or `<test file path, or path::test name>: <deleted\|renamed\|skipped\|edited>: <why>` separated by `; `; and `- Tests after: <n>` or `unknown: <reason>` | implement (a test removed and not listed is a finding), verify |
| `- Takes from:`, `- Hands to the next task:` | implement (builds the next task's instructions from them) |
| `- Updates document:` | plan (3.1), review-design |
| `- Commit:`, or `- Commit: none: nothing changes` for a check-only task | implement (the commit subject; no `'`, `"`, backtick, `$` or backslash in it) |
| The checks table: header `Check`, `Run`, `Passes when`, `Runnable here`; the values `confirmed:` and `cannot run here:` | implement, verify, plan (3.1) |

## 2.2 Write each section

Write in the order below. What the plan says about the current code was read or run first. What it
says will happen cites the `T-`, `P-`, `D-` or `PL-` ID or the design section it comes from.

**Header.** The title is the design's title without `: design`, plus `: plan`. `**Spec:**` is the
design's path, relative to the root, no `..`. `**Spec at:**` is what 1.1 sub-step 6 found.
`**Goal:**` says what changes for whom, in your own words, from section 1 of the design.

**Global Constraints.** What binds every task, each with its source in parentheses:
- The repository's rules that apply to every task (naming, language, forbidden actions such as running
  a migration against a shared database), from `CLAUDE.md` and the other documents of 1.2.
- The commit style (1.2), and that a commit stages the files of its task by name and never uses
  `git add .`, `git add -A` or `git commit -a`.
- What every commit must keep passing: the repository's checks, as commands, each with its
  `confirmed:` note (1.5), or marked `cannot run here:` with its gate line. `Fails before any change:`
  when 1.5 found one.
- The `Test baseline:` line of 1.5, sub-step 7.
- The decisions that bind all tasks (the ID with its value in a few words), the order that section 8
  requires, the backing-out of section 8.

It does not repeat the design. A constraint with no source is a decision: ask (alone) or give it a row
in Plan decisions.

**Review Focus.** Where a reviewer looks hardest. One line for each item: `- **<risk in a few
words>**: <what could go wrong> → Task <n>: <the check that shows it>`. It holds at least:
- **The states** the design handles, with their `T-` IDs: for a screen, those other than the usual one
  (empty, loading, failed save, rate limited, result unknown, discard confirmation); for an interface
  or a job, the matching responses and outcomes.
- **The error responses** of section 6: each input's refusal and the second table.
- **The shared parts** that tasks change, and the check scope a reviewer should open.
- **The `P-` values and the `PL-` rows** that tasks apply, which a person may still overturn.
- **The assumptions of design section 10**, one item each: what happens if it is wrong, and which
  task's check would show it. When none can, the item says so, and a `[unverified]` line records it
  (`plan: Review Focus`).
- **The open points of design section 10**, one item each, naming the task they touch (write no
  `[decide]` line: the design has it).
- **Every check marked `cannot run here`**, with its reason.
- **The order risks**: a migration before the code that uses it, a flag that is off at first, a step
  that cannot be undone.

An item with no task and no check is a gap: add the task or the check. A part that does not apply says
`not applicable: <reason>` and keeps its line.

**Plan decisions.** One row for each choice of 1.3, "Plan decisions". `Basis` is `repository practice:
<what the repository does, and where>`, `user decision <YYYY-MM-DD>` (an answer from `answers.md`), or
`review finding: <section>, <perspective>` (a review finding that asked for a choice). Each row has
exactly one `[decide]` line, `plan: PL-<n>` (a `user decision` row has none), and the tasks in its `Tasks` column cite the ID on their
`Decisions:` line. When there is none: `not applicable: the design leaves nothing open that a user
would see, store or be refused`.

**Tasks.** Each one has the lines of 2.1 in that order, then `Steps:`, then `Checks:`.
- **Trace rows** are the `T-` IDs (not withdrawn, not out of scope) that the task makes true. A row
  built in layers sits on each task that builds a part of it, and the check that shows the row complete
  is in the last of them and cites the ID. `none` is for a document task, or a task for a decision that
  is `not in trace` (then it cites that decision).
- **Design rows** name what in the design the task builds or tests, in the form of design's `Handled
  in`. A task that cites no design row builds what the design does not ask for: drop it, or write a
  `[decide]` line.
- **Files** has every file the steps touch, tests, fixtures, translation files and configuration
  included: paths only, relative to the repository root, in backticks. A file that does not exist yet
  is `Create:`; a file that an earlier task creates and this one changes is `Modify:`.
- **Tests changed** lists the existing tests the task deletes, renames, skips or edits, with what
  happens to each and why. The Steps say the same in more words, and what the suite count is
  afterwards. **Tests after** is the whole-suite count expected once the task is done: the count of the
  task before (for the first task, the `Test baseline:` number), plus the tests this task adds, minus
  those it deletes or skips. Each test that the runner counts is one (a data row, when the runner
  counts it); a `TC-` ID is not a test. With no numeric baseline,
  `unknown: <reason>`. A task that adds, deletes or skips tests has a check row whose `Passes when`
  includes that count as `<n> tests`.
- **Commit** is a subject in the repository's style (1.2), in your own words for the task and, when the
  repository's subjects have it, `(#<n>)` with digits only. Conventional Commits gets the type that
  fits the task (`feat`, `fix`, `test`, `docs`, `refactor`), never `feat:` by habit; any other
  repository gets no prefix. `/forge:implement` adds an attribution line if one is required.
- **Steps** are numbered, each one action with its result. Test first: name the `TC-` cases the test shows and what it asserts (the
  input, and the expected output, state, status code or message key, with the values of sections 5 and
  6), run it, and say how it fails before the change (`/forge:implement` checks that it can fail). Then
  the change, described by what each file gains. Then run the test again, and the checks of the check
  scope.
- **Checks**: one row for each thing the task must show, with the IDs it answers in the first cell, the
  command or steps in `Run`, the result in `Passes when` (with a count when it runs tests), and what
  1.5 found in `Runnable here`. A `|` inside a cell is written `\|`. Every test case of section 9 whose Trace
  rows the task carries is in a row here, by its `TC-` ID in the first cell (cases that one command shows may share a row), with its `Environment` in `Run`, and its `Done when` not
  weakened. Every use in the task's check scope has a row (1.4).

**How to write a step.** Everything an implementer needs is in the task:
- No placeholder and no vague word: `TBD`, `TODO`, "as needed", "appropriately", "similar to Task 2",
  "add error handling" and "etc." are all findings of the review. Name the error and the response.
- Exact where the exact text matters: a message, a key, a command, a name another task uses, a query.
  Prose elsewhere. The plan does not hold the code of the task.
- One name for one thing, the same in every task. A name changes only with a change on the `Hands to
  the next task:` line.
- No line numbers. Name the symbol.

## 2.3 A worked example

The texts show the shape and are not rules; the shape checks of 3.1 (check 4) pass on it.

```markdown
# Order note: plan

**Spec:** `docs/forge/specs/2026-12-21-order-note-design.md`

**Spec at:** 4f2a9c1

**Goal:** Staff can add a note of up to 500 characters to an order, and the order list shows it.

## Global Constraints

- Commit subjects are plain sentences that end with the Issue number, as in the last 20 commits (git log).
- Before every commit run `php artisan test` and `vendor/bin/pint --test`; both must pass (confirmed: ran both on the current code, 2026-12-21).
- Test baseline: 212 tests, 0 skipped, by `php artisan test`, 2026-12-21
- The note is plain text and is never rendered as HTML (P-001).

## Review Focus

- **The 501st character**: the limit is the one place a value is refused → Task 1: the feature test with 500 and 501 characters
- **Empty list and failed save**: the states of the order list (T-003, T-004) → Task 2: the browser check, which cannot run here (see its row)
- **Assumption: the list shows at most 50 orders** (design section 10): if it shows more, a long note slows the page → no check here can show it (`[unverified]` line)
- **Cut note** (PL-001): a person may prefer the full note → Task 2: the list test

## Plan decisions

| ID | Question | Chosen | Over | Basis | Tasks |
|---|---|---|---|---|---|
| PL-001 | How does the list show a note longer than 80 characters? | cut at 80 characters with an ellipsis | the full note; wrapped lines | repository practice: the title column of the same list cuts at 60 characters with an ellipsis | Task 2 |

## Tasks

### Task 1: Store the note and refuse a note that is too long

- Trace rows: T-001, T-002
- Decisions: D-001, P-001
- Design rows: §4 order note; §6 note field
- Files:
  - Create: `database/migrations/2026_12_21_add_note_to_orders.php`
  - Create: `tests/Feature/OrderNoteTest.php`
  - Modify: `app/Http/Requests/OrderRequest.php`
- Check scope: OrderRequest (`app/Http/Requests/OrderRequest.php`): order create form; order edit form; the import command (searched `OrderRequest`, 5 hits in 4 files)
- Tests changed: none
- Tests after: 215
- Takes from: none
- Hands to the next task: the column `orders.note` (nullable text); the rule `note` in OrderRequest; a note of 501 characters answers 422 with the key `validation.max.string`
- Commit: Add a note to orders (#12)

Steps:

1. Write `OrderNoteTest` (3 tests): a note of 500 characters is saved (TC-001); a note of 501 answers 422 and saves nothing (TC-002); an order with no note still saves (TC-003). Run it: it fails, because the column does not exist.
2. Add the migration (a nullable `note` text column) and the rule `note` (`nullable|string|max:500`) to `OrderRequest`.
3. Run the test again: it passes. Run the three existing tests of the create form, the edit form and the import command.

Checks:

| Check | Run | Passes when | Runnable here |
|---|---|---|---|
| the limit of the note (TC-001, TC-002, TC-003; T-002) | `php artisan test --filter=OrderNoteTest` | exit 0, 3 passed | confirmed: the same runner passed on OrderTest (12 passed), 2026-12-21 |
| the three other users of OrderRequest still pass | `php artisan test --filter='OrderCreateTest\|OrderEditTest\|ImportOrdersTest'` | exit 0, 9 passed | confirmed: ran it, 9 passed, 2026-12-21 |
| no test was lost (212 before, 3 new) | `php artisan test` | exit 0, 215 tests | confirmed: the same command on the current code, 212 tests, 2026-12-21 |

### Task 2: Show the note in the order list

- Trace rows: T-001, T-003, T-004
- Decisions: PL-001
- Design rows: §3 Orders list
- Files:
  - Create: `tests/Feature/OrderListNoteTest.php`
  - Modify: `resources/views/orders/index.blade.php`
- Check scope: none: the view has one user, the order list
- Tests changed: none
- Tests after: 216
- Takes from: Task 1: the column `orders.note`
- Hands to the next task: the list shows `note` under the order number
- Commit: Show the note in the order list (#12)

Steps:

1. Write `OrderListNoteTest` (1 test): an order with a note of 100 characters shows its first 80 characters and an ellipsis (TC-004); run it: it fails, because the view shows no note.
2. Show the note under the order number, cut at 80 characters with an ellipsis (PL-001), and nothing when the note is empty.
3. Run the test again: it passes. Open the list as a staff user: an order without a note shows no empty line.

Checks:

| Check | Run | Passes when | Runnable here |
|---|---|---|---|
| the list cuts a long note (TC-004; PL-001) | `php artisan test --filter=OrderListNoteTest` | exit 0, 1 passed | confirmed: the same runner passed on OrderTest (12 passed), 2026-12-21 |
| the list shows the note, and no empty line (TC-005, TC-006; T-003, T-004) | in the browser tool, signed in as the seeded staff user, open `/orders` | the order with a note shows it; the order without one shows nothing under its number | cannot run here: the database has no seeded staff user; run `php artisan db:seed --class=StaffSeeder` on the local database first |
| no test was lost (215 before, 1 new) | `php artisan test` | exit 0, 216 tests | confirmed: the same command on the current code, 212 tests, 2026-12-21 |

### Task 3: Update docs/api/openapi.yaml

- Trace rows: none
- Decisions: none
- Design rows: §8 Documents and API definitions to update
- Updates document: `docs/api/openapi.yaml`
- Files:
  - Modify: `docs/api/openapi.yaml`
- Check scope: none: the document is read by people only
- Tests changed: none
- Tests after: 216
- Takes from: Task 1: the rule `note`, and the 422 answer
- Hands to the next task: none: last task
- Commit: Describe the note field in the API definition (#12)

Steps:

1. Add the `note` field (string, at most 500 characters, optional) to the order request body, and the 422 answer for a note that is too long.

Checks:

| Check | Run | Passes when | Runnable here |
|---|---|---|---|
| each sentence changed is true of the code of Task 1 | read `docs/api/openapi.yaml` against `app/Http/Requests/OrderRequest.php` | the field, the limit and the answer agree | confirmed: a read of both files, nothing to run |
```
