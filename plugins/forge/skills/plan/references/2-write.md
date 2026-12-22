# Step 5 (write): Write the plan

Goal: one file that later skills can find every part of by its name, and that an
implementer can follow without the conversation. Read `references/3-check.md`
(the checks) when this file has been written, and not before.

## 2.1 The layout

**Where the file goes and what it is called.**

```
docs/forge/plans/<date>-<topic>.md
```

- `<date>` is today's date, as `YYYY-MM-DD`, from the `date` command.
- `<topic>` is the design's topic: the design's file name without its leading
  `YYYY-MM-DD-` and without the ending `-design.md`. It must match
  `^[a-z0-9]+(-[a-z0-9]+)*$` and be at most 50 characters. If it does not (a design
  that another tool wrote), make one up in your own words that does, as the design
  skill does. Check the shape before you use the name anywhere: it is the only
  part of the path that is not fixed, and it goes into the commit command in single
  quotes (`references/4-finish.md`, 4.2).
- The path has a `plans/` component and ends in `.md`, so `/forge:review-design`
  types it as a plan without asking.
- When a plan already exists (1.1), keep its name.
- Write the plan with the Write and Edit tools. The directory is created by the
  first write.

**The layout.** Later skills find what they need by the names, labels and
literals here. Change one and you break them. The parts, in this order: a title,
three header lines (`**Spec:**`, `**Spec at:**`, `**Goal:**`), `## Global
Constraints`, `## Review Focus`, `## Plan decisions`, `## Tasks`, and nothing after
the last task. A task is a heading `### Task <n>: <name>`, then these lines in this
order: `- Trace rows:`, `- Decisions:`, `- Design rows:`, `- Updates document:`
(document tasks only), `- Files:` (with its `Create:`, `Modify:` and `Delete:`
sub-lines), `- Check scope:`, `- Tests changed:`, `- Tests after:`, `- Takes from:`,
`- Hands to the next task:`, `- Commit:`; then `Steps:` (a numbered list), then
`Checks:` (a table). A task that no longer applies is the heading alone: `### Task
4: <name> (withdrawn: <reason>)`. A worked example is in 2.3.

**The literals that other skills read.** These stay exactly as written, in every
language, whatever language the rest of the plan is in; the text around them is in
the plan's language. Each is read by the skill named, which finds it by this
spelling and by nothing else:

| Literal | Read by, and for what |
|---|---|
| Header `**Spec:**`, with the design's path in backticks, relative to the repository root | review-design (finds the design by it, and checks that every requirement has a task and no task exceeds the design); implement, verify, finalize (find the design, and through it the Issue address and sections 8 to 11) |
| Header `**Spec at:**`: a short SHA or `uncommitted` | plan, on a re-run: which version of the design the tasks were built from (1.3); review-design (a plan that carries it is a forge plan) |
| The headings `## Global Constraints`, `## Review Focus`, `## Plan decisions`, `## Tasks` | implement (Global Constraints go to every implementer and reviewer; Review Focus is where the reviewer looks hardest; Tasks are the work); review-design; the checks of 3.1 read from `## Tasks` to the end of the file, so nothing follows it |
| In Global Constraints, one line ``- Test baseline: <n> tests, <s> skipped, by `<command>`, <YYYY-MM-DD>``, or `- Test baseline: cannot run here: <reason>` | verify (compares the count after the work with `<n>`, so a deleted or skipped test shows); implement (the count its reviewer expects) |
| Plan decisions: columns `ID`, `Question`, `Chosen`, `Over`, `Basis`, `Tasks`; IDs `PL-` and at least three digits; Basis starting `repository practice:`, `user decision <YYYY-MM-DD>` or `review finding:`; Tasks as `Task <n>` separated by `, `; or the one line `not applicable: <reason>` | develop (a line of `answers.md` may name a `PL-` ID; each row has its `[decide]` line, `-- plan: PL-<n>`), plan (applies the answer on a re-run, 1.3), verify (a decision to check on its own, through its tasks) |
| `### Task <n>: <name>`, and a trailing `(withdrawn: <reason>)` | implement (the tasks in the order written; a withdrawn task is skipped), verify, review-design (a withdrawn task carries no trace row). The number is an identity (1.3) |
| `- Trace rows:` with `T-` IDs (at least three digits) separated by `, `, or `none` | implement (the rows the task's reviewer is given), verify (which task answers which row), plan (the coverage check of 3.1), review-design (every trace row that is not out of scope is on some task's line) |
| `- Decisions:` with `D-`, `P-` and `PL-` IDs separated by `, `, or `none` | implement (the decisions the implementer and the reviewer must follow; a `P-` value is not changed), verify (a decision that is `not in trace`, and every `PL-` decision, is checked through the task that carries it), plan (3.1) |
| `- Design rows:` with `§<number> <item>` separated by `; ` | review-design (the mapping from task to design), implement (which part of the design to open) |
| `- Files:` with the sub-lines `  - Create:`, `  - Modify:`, `  - Delete:`, each a path in backticks and no line number (a `Delete:` path is a file, never a directory: implement removes it without `-r` and reports a directory as BLOCKED); or `- Files: none: <why>` for a check-only task | implement (the files the task may touch; another file needs a ruling in `rulings.md`; the task's commit stages these files by name); review-design (the files against a search of the repository for other users of what changes) |
| `- Check scope:` | implement (the reviewer runs the check of every use listed), verify (the uses to try), review-design (the uses listed, against a search of the repository) |
| `- Tests changed:` `none`, or `<test file path, or path::test name>: <deleted\|renamed\|skipped\|edited>: <why>` separated by `; `; and `- Tests after: <n>` or `unknown: <reason>` | implement (its reviewer compares the whole-suite count after the task with `<n>`; a test that was removed and is not listed is a finding), verify (compares the final count with the baseline) |
| `- Takes from:`, `- Hands to the next task:` | implement (it builds the next task's instructions from them, and adds what earlier reviews found) |
| `- Updates document:` | plan (3.1: against the `to update:` lines of section 8), review-design (the same comparison) |
| `- Commit:`, or `- Commit: none: nothing changes` for a check-only task | implement (the commit subject; no `'`, `"`, backtick, `$` or backslash in it, so that it can be passed unchanged) |
| The checks table: header `Check`, `Run`, `Passes when`, `Runnable here`; the values `confirmed:` and `cannot run here:` | implement (runs a confirmed check as written; reports a check that cannot run as unverified and never skips it), verify (what to try, and what it cannot), plan (3.1) |

## 2.2 Write each section

Write in the order below. Everything the plan says about the current code was
read or run first. Everything it says about what will happen cites the row or
decision it comes from, by `T-`, `P-`, `D-` or `PL-` ID or by design section.

**Header.** The title is the design's title without `: design`. `**Spec:**` is
the design's path as it is in the repository (relative to the root, no `..`; Step 0
made an absolute path relative). `**Spec at:**` is what 1.1 sub-step 6 found.
`**Goal:**` says what changes for whom, in your own words, from section 1 of the
design.

**Global Constraints.** What binds every task, each with its source in
parentheses:
- The repository's rules that apply to every task (naming, language, forbidden
  actions such as running a migration against a shared database), from `CLAUDE.md`
  and the other documents of 1.2.
- The commit style (what 1.2 found), and that a commit stages the files of its
  task by name and never uses `git add .`, `git add -A` or `git commit -a`.
- What every commit must keep passing: the repository's checks, as commands, each
  with its `confirmed:` note (1.5), or marked `cannot run here:` with its gate
  line. `Fails before any change:` when 1.5 found one.
- The `Test baseline:` line of 1.5, sub-step 7, in the shape of 2.1.
- The decisions that bind all tasks (a `D-`, `P-` or `PL-` ID with its value in a
  few words), the order that section 8 requires, the backing-out of section 8.

It does not repeat the design. A constraint with no source is a decision: ask (alone)
or give it a row in Plan decisions.

**Review Focus.** Where a reviewer looks hardest. One line for each item, in
this form: `- **<risk in a few words>**: <what could go wrong> → Task <n>: <the check
that shows it>`. It holds at least:
- **The states** the design handles: for a screen, the states of the trace table
  other than the usual one (empty, loading, failed save, rate limited, result
  unknown, discard confirmation); for an interface or a job, the matching
  responses and outcomes. Each with its `T-` IDs and the task and check that show it.
- **The error responses** of section 6: each input's refusal and the second table,
  with the task whose test shows each.
- **The shared parts** that tasks change, and the check scope a reviewer should
  open.
- **The `P-` values and the `PL-` rows** that tasks apply, so that a reviewer knows
  what a person may still overturn.
- **The assumptions of design section 10**, one item each: if the assumption is
  wrong, what happens, and which task's check would show it. When no check can show
  it, the item says so, and a `[unverified]` line records it (`plan: Review Focus`).
- **The open points of design section 10**, one item each, naming the task they
  touch. The design already has their `[decide]` lines.
- **Every check marked `cannot run here`**, with its reason.
- **The order risks**: a migration before the code that uses it, a flag that is off
  at first, a step that cannot be undone.

An item with no task and no check is a gap: add the task or the check. A part that
does not apply says `not applicable: <reason>` (no screen, no input) and keeps its
line.

**Plan decisions.** The table of 1.3, "Plan decisions", one row for each choice the
plan made where the design leaves a task open and the choice changes what a user
sees, what is stored or what is refused. Columns `ID`, `Question`, `Chosen`, `Over`,
`Basis`, `Tasks`. `Basis` is `repository practice: <what the repository does, and
where>`, `user decision <YYYY-MM-DD>` (an answer from `answers.md`), or `review
finding: <section>, <perspective>` (a finding of the review that asked for a
choice). Each row has exactly one `[decide]` line, `plan: PL-<n>`, and the tasks
in its `Tasks` column cite the ID on their `Decisions:` line. When there is none:
`not applicable: the design leaves nothing open that a user would see, store or be
refused`.

**Tasks.** Each one has the lines of 2.1 in that order, then `Steps:`, then
`Checks:`.
- **Trace rows** are the `T-` IDs (not withdrawn, not out of scope) that the task
  makes true. A row built in layers (storage in one task, the screen in a later
  one) sits on each task that builds a part of it, and the check that shows the row
  complete is in the last of them and cites the ID. `none` is for a task that
  answers no row: a document task, or a task for a decision that is `not in trace`
  (then it cites that decision).
- **Design rows** name what in the design the task builds or tests, in the form of
  design's `Handled in`: `§<number> <item>`, separated by `; `. A task that cites
  no design row builds what the design does not ask for: drop it, or write a
  `[decide]` line.
- **Files** has every file the steps touch, tests, fixtures, translation files and
  configuration included. Paths only, relative to the repository root, in
  backticks: a line number is wrong as soon as an earlier task runs. A file that
  does not exist yet is `Create:`; a file that an earlier task of this plan creates
  and this one changes is `Modify:`.
- **Tests changed** is `none`, or the list of the existing tests the task deletes,
  renames, skips or edits, each as the test file's path (`path::test name` for one
  test of it) with what happens to it and why. The Steps say the
  same in more words: which test, why, and what the suite count is afterwards.
  **Tests after** is the whole-suite count expected once the task is done: the count
  of the task before (or the `Test baseline:` number for the first task), plus the
  tests this task adds, minus those it deletes or skips. Count what is certain: each
  test or case the Steps name counts one. With no numeric baseline, `unknown:
  <reason>`. A task that adds, deletes or skips tests has a check row whose
  `Passes when` includes that count as `<n> tests`.
- **Commit** is a subject in the repository's style (1.2), built from your own
  words for the task and, when the repository's subjects have it, `(#<n>)` with
  digits only. A repository that uses Conventional Commits gets the type that fits
  the task (`feat`, `fix`, `test`, `docs`, `refactor`); any other repository gets
  no prefix. Never `feat:` by habit. An attribution line, if the instructions
  require one, is added by `/forge:implement` when it commits.
- **Steps** are numbered, and each is one action with its result. Test first: say
  what the test asserts (the input, and the expected output, state, status code or
  message key, with the values of sections 5 and 6), run it, and say how it fails
  before the change (`/forge:implement` checks that it can fail). Then the change,
  described by what each file gains. Then run the test again, and the checks of the
  check scope.
- **Checks** is the table of 2.1: one row for each thing the task must show, with
  the IDs it answers in the first cell, the command or steps in `Run`, the result in
  `Passes when` (with a count when it runs tests), and what 1.5 found in `Runnable
  here`. A `|` inside a cell is written `\|`. Every row of section 9 whose Trace
  rows the task carries becomes a row here, with its `Environment` in `Run`, and its
  `Done when` not weakened. Every use in the task's check scope has a row (1.4).

**How to write a step.** Everything an implementer needs is in the task:
- No placeholder and no vague word: `TBD`, `TODO`, "as needed", "appropriately",
  "similar to Task 2", "add error handling" and "etc." are all findings of the
  review. Name the error and the response.
- Exact where the exact text matters: a message, a key, a command, a name another
  task uses, a query. Prose elsewhere. The plan does not hold the code of the task.
- One name for one thing, the same in every task. A name changes only with a change
  on the `Hands to the next task:` line.
- No line numbers. Name the symbol.

## 2.3 A worked example

The texts are an example of the shape, not rules; the shape checks of 3.1 (check 4)
pass on it.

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

1. Write `OrderNoteTest` (3 tests): a note of 500 characters is saved; a note of 501 answers 422 and saves nothing; an order with no note still saves. Run it: it fails, because the column does not exist.
2. Add the migration (a nullable `note` text column) and the rule `note` (`nullable|string|max:500`) to `OrderRequest`.
3. Run the test again: it passes. Run the three existing tests of the create form, the edit form and the import command.

Checks:

| Check | Run | Passes when | Runnable here |
|---|---|---|---|
| a note of 501 characters is refused (T-002) | `php artisan test --filter=OrderNoteTest` | exit 0, 3 passed | confirmed: the same runner passed on OrderTest (12 passed), 2026-12-21 |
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

1. Write `OrderListNoteTest` (1 test): an order with a note of 100 characters shows its first 80 characters and an ellipsis; run it: it fails, because the view shows no note.
2. Show the note under the order number, cut at 80 characters with an ellipsis (PL-001), and nothing when the note is empty.
3. Run the test again: it passes. Open the list as a staff user: an order without a note shows no empty line.

Checks:

| Check | Run | Passes when | Runnable here |
|---|---|---|---|
| the list cuts a long note (PL-001) | `php artisan test --filter=OrderListNoteTest` | exit 0, 1 passed | confirmed: the same runner passed on OrderTest (12 passed), 2026-12-21 |
| the list shows the note, and no empty line (T-003, T-004) | in the browser tool, signed in as the seeded staff user, open `/orders` | the order with a note shows it; the order without one shows nothing under its number | cannot run here: the database has no seeded staff user; run `php artisan db:seed --class=StaffSeeder` on the local database first |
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
