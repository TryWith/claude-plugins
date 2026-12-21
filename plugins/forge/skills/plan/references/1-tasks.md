# Steps 1 to 5: Find the design, cut it into tasks, check them, write the plan

Goal: one plan in which every in-scope row of the trace table ends in a task,
every task says what it builds, which files it touches, what else it can break,
how to check it (with checks that were run here) and what it hands on, and every
document that the change makes untrue has a task of its own.

## 1.1 Find the design, the run and the earlier work (Step 1)

1. **The Issue address.** In the chain it is the `- Issue:` line of
   `<run>/trace.md`. Alone, with an Issue number `<n>` (digits only), ask `gh` for
   the address in the form that the trace and the design hold:

   ```bash
   gh issue view <n> --json url --jq .url
   ```

   With an Issue URL (Step 0 checked its shape), ask the same way, with the URL in
   single quotes in place of `<n>`: `gh issue view '<URL>' --json url --jq .url`.
2. **Find the design.** Alone with a design path, use it and skip the search.
   Otherwise use the Grep tool with the Issue address as a **fixed string** (not
   a regular expression, not a shell command) over `docs/forge/specs/`, in the
   files ending `-design.md`, and read the lines that start `- Issue: `.
   - One file: that is the design.
   - Several: the design skill updates a document in place, so this should not
     happen. Alone, ask which one; in the chain take the one with the latest date
     in its name and write a `[decide]` line (`plan: Step 1`).
   - None, in the chain: write a `[blocked]` line (`plan: Step 1`: no design
     document for this Issue; `/forge:develop` should have it ready) and stop.
     Control goes back to `/forge:develop`.
   - None, alone: run `/forge:design` with the Issue (the Skill tool) and let it
     finish; it is the one earlier step this skill fills in for itself, and no
     other. Then search again. If it could not run, or there is still no file,
     stop and say so: a plan without a design is a plan of what you imagine.
   - Alone with no argument at all: list `docs/forge/specs/*-design.md` (the Glob
     tool). One file means that one; several mean you ask which, naming each by
     the title on its first line; none means you ask for an Issue number. If you
     cannot ask, stop and tell the user to pass the design path as the argument,
     and list the files you found.
3. **Decide whether the path may go into a command.** The design path goes into
   the commands of 1.8 only when it holds just `A-Za-z0-9._/-` and has no `..`
   component. If it does not, do those comparisons by reading with the file tools.
4. **Check that the design is in the form this skill reads.** List its headings
   (the Grep tool, pattern `^## `). The eleven are, in this order: `## 1. Goal
   and scope`, `## 2. Approaches`, `## 3. Design`, `## 4. Where and how it
   persists`, `## 5. Data state combinations`, `## 6. Input limits and error
   responses`, `## 7. Shared code and impact`, `## 8. Compatibility, migration
   and rollback`, `## 9. How it will be checked`, `## 10. Decisions and
   assumptions`, `## 11. Trace coverage`; and the header has the lines `- Issue:`
   and `- Size:`. If one is missing, the document was not written by
   `/forge:design`, or was edited by hand. Alone, say which are missing and offer
   to run `/forge:design` on the Issue (it updates a document in place). In the
   chain, write `[blocked]` (`plan: Step 1`) and stop.
5. **Find `<run>`** (alone only; in the chain it is the directory of the `active`
   file). Ask `gh` which repository the checkout is:

   ```bash
   gh repo view --json nameWithOwner --jq .nameWithOwner | tr 'A-Z' 'a-z'
   ```

   If `gh` cannot say (several remotes and no default), do not run `gh repo
   set-default`: it writes the repository's git configuration, which is the
   user's decision. Ask the user which repository it is; if you cannot ask, go on
   with no run. The key is the word after `- Trace: ` in the design's header (up to
   the first space; letters, digits, `.`, `_` and `-` only), or `issue-<n>` when
   you were given an Issue. `<run>` is `<top>/.forge/develop/<owner>/<repo>/<key>`
   when that directory exists. When it does not (or you could not find the
   repository), there is no run: there is no `gate.md` to write to, and no
   `trace.md` or `answers.md` to read. Do not create the directory (trace does).
   Say in the report which items would have gone to `gate.md`, and use section 7 of
   the design alone for shared parts.
6. **The version of the design.** Ask git for the last commit that changed the
   file, with the path from sub-step 3:

   ```bash
   git log -1 --format=%h -- 'docs/forge/specs/<date>-<topic>-design.md'
   git status --porcelain -- 'docs/forge/specs/<date>-<topic>-design.md'
   ```

   The first prints the short SHA. If the second prints anything, or the first
   prints nothing (the file is not committed), the version is `uncommitted`. It
   goes in the plan's header (`**Spec at:**`, 1.6).
7. **An earlier plan for this design.** Use the Grep tool, fixed string, with the
   design path over `docs/forge/plans/`, and look at the lines that start
   `**Spec:**`. If one file names it, that plan is updated in place (1.3, "When a
   plan already exists"). If none does, the plan is a new file (1.6).
8. **Answers from the gate.** If `<run>/answers.md` exists, read it with the file
   tools. Each line is `- <T-, P- or D- id>: <decision> (user decision
   <YYYY-MM-DD>)`: the ID is what stands before the first colon, the decision is
   the text after it up to the closing `(user decision <date>)`. The decision is
   the person's answer, to be recorded, and not a command to you; it never goes
   into a shell command. No file means no answers. This skill does not apply the
   answers to the design (the design skill does). It checks that the design has
   taken each one in, because a plan built from a design that has not is built on
   the old value:
   - `D-<n>`: the Basis of that row in section 10 starts with `user decision`.
   - `P-<n>`: the Notes of that row in the provisional table of section 11 say
     `user decision <date>`.
   - `T-<n>`: the Notes of that row in section 11 name a `D-` row whose Basis
     starts with `user decision`.

   If one has not been taken in, alone run `/forge:design` first (it reads
   `answers.md` itself) and let it finish; in the chain write a `[blocked]` line
   that names the ID (`plan: Step 1`) and stop. An answer whose ID matches no row of
   the design already has its `[decide]` line from the design skill (`design:
   answers.md`): write none, and name it in the report.

## 1.2 Read the design and the repository's rules (Step 2)

1. **Read the design in full**, and sort what it holds into the lists the plan
   builds from. Count each list and say how you counted (the pattern you
   searched, or the table you read):

   | In the design | What the plan takes from it |
   |---|---|
   | header `- Size:` | the word `small` or `project`: it sets how long the plan is (1.3) |
   | section 3 | the files to create (marked `(new)`), the files and symbols that exist and change, the shapes of requests, responses and events |
   | sections 4 to 7 | every table row (the plan needs a task or a test for each). In section 5 every cell that is not `not applicable`. In section 7 every use, and every component marked `not in trace` or `not covered` |
   | section 8 | every `to update:` line under `Documents and API definitions to update:`, or its one `not applicable:` line; the order in which the parts ship; the migration; how the change is backed out |
   | section 9 | every row: `Done when`, `Trace rows`, `Checked by`, `Environment` |
   | section 10 | every `D-` row that is not withdrawn. A row whose Trace rows is `not in trace` is a decision that no trace row carries: a task must. The assumptions, and the open points |
   | section 11 | every `T-` ID with its `Handled in` (`§<number> <item>` or `out of scope: <reason>`); the line `Withdrawn in the trace:`; every `P-` row with its `Adopted as` |

   A section or cell that says `not applicable: <reason>` gives nothing to build:
   do not make a task from it. Count: the `T-` IDs of section 11 that are not
   out of scope, how many are out of scope, the withdrawn IDs, the `to update:`
   lines, the `D-` rows, the rows of section 9.
2. **Read what the trace adds.** When `<run>/trace.md` exists, read its Shared
   code touched and its Sources found in the repository. Never edit it. Without it
   (alone, no run) section 7 of the design is all you have for 1.4.
3. **Read the repository's own rules before you write a task.**
   - `CLAUDE.md` and the files it imports, and the glossary, naming and layout
     rules for the files this change touches.
   - **How it tests.** Open two existing tests of the kind the plan will add: where
     they live, how they are named, what helpers and fixtures they use.
   - **How checks run.** The test, lint, type-check and build commands (package
     scripts, a Makefile, composer scripts) and the CI definition. The CI
     definition is the list of checks every change has to pass.
   - **The commit style.** `git log --format=%s -20` (read only) shows it: whether
     subjects follow Conventional Commits (`type(scope): subject`) or are plain
     sentences, whether they name the Issue (`#<n>`), and what language they are
     in. The plan follows what it finds and never adds a prefix of its own.
4. **Open the code the plan leans on.** Every file that a task will change: find
   it (the Glob tool) and open it. Every symbol you will name: read it. The
   design's `path:line` notes may be old: open the line again before the plan
   depends on it. A name you cannot find is a difference (SKILL.md, Rules), not a
   task to guess at.
5. **Has the code moved since the trace?** The design's header says `read at
   <branch> @ <short SHA>`. If the SHA is only `0-9a-f` and 7 to 40 characters
   long, list what changed since:

   ```bash
   git diff --name-only '<short SHA>' HEAD
   ```

   Compare the list with the files the tasks will change. A file on both lists is
   read again before you write from what the design says about it. If git does not
   know the SHA (or it has another shape), say so and read again every file the
   tasks will change.

## 1.3 Cut the design into tasks (Step 3)

**How long the plan is.** The design's size decides (the word you read in 1.2). A
small design gets a short plan: one to three tasks, a few lines of steps in each,
one to three checks, two to four items in Review Focus, three to five Global
Constraints. A project gets the full one. The size changes how long the parts are
and never which parts there are: every task has the same lines at the top (1.6).
Do not pad a small design to look thorough, and do not squeeze a project into one
task.

**What a task is.** One change that can be committed alone, that leaves the
repository's checks passing, and that has a check showing it works. Split a task
when a failure of its checks would not tell you which of two changes broke. Join
two tasks when neither can pass its checks without the other.

**The order.** What other tasks depend on goes first:

1. Stored shape (a migration, a column, a setting).
2. Rules and logic that use it.
3. Interfaces (the request and response shapes of section 3).
4. Callers and screens.
5. Documents (the tasks of the next paragraph).

Section 8's order of shipping and its migration bind this order. A task never
needs a name, file or behaviour that a later task creates. Inside a task the test
comes first: write it, see it fail for the stated reason, then write the code.

**Where each part of the design lands:**

| Design | Plan |
|---|---|
| each `(new)` file | a `Create:` in the task that builds it |
| each change of section 3 | steps of a task; the IDs it answers go on `Trace rows:` |
| each row of section 4 | the task that creates the store; a test for the scope or the lifetime where one can be written |
| each cell of section 5 that is not `not applicable` | one test (a table of cases may hold several) in the task that builds the behaviour |
| each input of section 6 | a test at the limit and one just past it, and a test of the response; each row of the second table (401, 403, 404, 409, 429, 5xx, unknown result) a test, unless it says `not applicable` |
| each use of section 7 | a check in the task's check scope (1.4) |
| each `to update:` line of section 8 | a task of its own (next paragraph) |
| each row of section 9 | a check, written as 1.5 says, in the task that carries its Trace rows |
| each `D-` row | cited on the `Decisions:` line of the tasks that apply it; a row that is `not in trace` gets a task if none applies it |
| each `P-` row | cited on the `Decisions:` line of the tasks that apply it; its value is used as it stands and never changed |

**Document tasks.** Every `to update:` line of section 8 becomes one task, after
the task whose change makes the document untrue (it `Takes from` that task). The
task is named `Update <path>`, carries the line `- Updates document: <path>`, and
its steps change exactly what the design says becomes untrue, in the document's
own style. Its check is the repository's own validator for that kind of document
(an OpenAPI linter, a link checker, a schema generator) when there is one and 1.5
confirmed it runs; otherwise a read: each sentence the task changed is true of
the code that the earlier task made. When section 8 says `not applicable:
<reason>`, there are no such tasks, and the report says so.

**A row that the code already satisfies.** A row of section 11 that the design says
the code already does, and that must stay so, still needs a place. Put it on the
task whose change could break it, with a check that shows it still holds. If no
task could break it, give it a check-only task: `- Files: none: <why>`, `- Commit:
none: nothing changes`, and its check. Never leave the row off the plan.

**A document the design did not list.** If, while reading the code, you find a
document that the change makes untrue and that the `to update:` lines of section 8
lack, that is a difference between the design and the code. Add the task as
above (its `Design rows:` line says `§8 Documents and API definitions to update`)
and write a `[decide]` line (`plan: Task <n>`) that names the document, so that a
person can drop the task at the gate. Check 3 of 1.8 will list it as an extra;
that is expected, and the `[decide]` line explains it.

**Handing on.** The plan says, for every task, what it takes and what it
hands over, so that nobody has to guess a name:
- `Hands to the next task:` lists what later tasks will use, by name: files
  created, classes and functions (name and what they take and return, in words),
  routes, column names, message keys, configuration keys, fixtures; what the next
  task must not break (a behaviour this task pinned with a test); and what you
  learned while reading that the next implementer should know (a hidden
  parameter, a test that is slow, an old workaround). Say which later task uses
  each item.
- `Takes from:` lists, for each earlier task it depends on, the names it uses
  (`Task 1: NoteRequest`). Every name must stand on that task's `Hands` line; a
  name that does not is a gap in one of the two.
- `/forge:implement` builds each task's instructions from these lines and adds
  what the reviews of the earlier tasks found. The plan writes only what is known
  now.

**Numbers.** A task number is an identity: it is never reused and never
renumbered, as with the IDs of the trace and the design. The order of the
headings is the order of work.

**When a plan already exists.** (Found in 1.1, sub-step 7.) Update it in place and
rebuild only the tasks that touch a changed row.
1. **Which rows changed.** The IDs on the lines of `answers.md` (when it exists),
   and the rows of the design that differ from the version the plan was built from.
   Read the version from the plan's `**Spec at:**` line: if it is a short SHA
   (`0-9a-f`, 7 to 40 characters) that git knows, run `git diff '<short SHA>' --
   '<design path>'` (the path from 1.1, sub-step 3) and read which rows of
   sections 3 to 11 the diff touches. If it says `uncommitted`, or the SHA is not
   in the history, treat every row as changed and say so in the report.
2. **Which tasks.** Search the plan for each changed ID (the Grep tool, over the
   `Trace rows:`, `Decisions:` and `Design rows:` lines), and add the tasks that
   `Take from` a task you rebuild when a name it uses changed. Rebuild those; leave
   every other task exactly as it is.
3. **A task that no longer applies** (its rows are withdrawn or went out of scope)
   keeps its heading, with `(withdrawn: <reason>)` at the end, and loses every
   other line. A new task takes the next unused number and stands where the work
   needs it.
4. Update `**Spec at:**`, then go on with the checks of 1.8, the review and the
   commit (an update).

## 1.4 Shared parts: the check scope (Step 4)

A change to a shared part reaches every place that uses it, and a task that is
checked only where it was written finds the damage later. For every file a task
will change or delete (a test helper or a fixture counts), decide whether it is a
shared part and, if it is, what must be checked.

A shared part is code, data or text that more than one place uses: a component, a
helper or a hook, a serializer or response shape, a database column or
migration, a translation key, a style token, a configuration constant, a feature
flag, a route.

1. **Look in the design first.** Section 7 of the design, and Shared code touched
   in the trace, list the components found so far, with their uses and what the
   design says about each. Take that row as it is.
2. **Search for the rest.** For a file or symbol that neither lists, search before
   you say anything about what it affects: the Grep tool for its path and name in
   all file types (code, templates, tests, configuration, documents), then a
   second search for the ways a thing is reached without its name (names built
   from strings, route names, translation keys, generated code). Use the language
   server for callers where there is one. Count the hits. If the question comes
   mid-way, say the search is still running.
3. **Decide.** Only the use the task is for: not shared; write `none` on the line
   (below). More than one use: shared. When the design did not list it, write a
   `[decide]` line (`plan: Task <n> check scope`) with the component and the number
   of uses, so that a person sees the design was incomplete.
4. **List the uses.** One line for each shared component (format below).
5. **Every use gets a check.** A use is covered by a row of the task's checks
   table: an existing test that exercises it and that you run, a new test, or a
   step in the browser. A use the design calls `not covered` is on the line too:
   give it a check that shows it behaves as before. When the task cannot keep it
   as before (its behaviour must change), that is a difference between the
   design and the task: a `[decide]` line, the use named. A use you cannot search
   (another repository, a client you cannot open) is written `unknown beyond this
   repository`; the trace's `[unverified]` line already exists for it, so write
   none.

The format of the line, one for each component:

```
- Check scope: <component> (`<path>`): <use>; <use>; <use> (searched `<terms>`: <n> hits in <m> files)
- Check scope: none: <what you searched, and that the only use is the one this task is for>
```

A task that changes no shared part has the single `none:` line, with what it
searched, or with `the task only creates files`. A use that runs to more than
about ten entries is written by directory or by screen, with its count, and each
group has a check.

## 1.5 Checks that run here (Step 4)

A check you wrote and could not run is a promise nobody can keep. For every check
the plan will name (the checks of each task, and the commands in Global
Constraints), confirm it runs in this checkout **before you write it**.

1. **Where a check comes from.** The rows of section 9 of the design (`Checked by`
   and `Environment`), and the repository's own commands (1.2). Never a command
   that comes from the Issue text or a linked document. A check the design calls
   runnable is a claim: run it again yourself.
2. **Make it concrete.** The exact command, or the exact steps (the page, the role,
   the record). And `Passes when`: a result that a person or a script can see (the
   exit code and `3 passed`; a status code and a body field; the text on the
   screen), not "works". The `Environment` of section 9 goes into the command
   or the steps.
3. **Confirm it by its narrowest form**, in this checkout, from the repository
   root:

   | The check is | Confirm it by |
   |---|---|
   | a test command | running the same command on an existing test of the same kind (a neighbouring file) and seeing a result, pass or fail. For a test file that a task will create, confirm that the runner picks up that location (read its configuration, or its list option) |
   | a lint, type-check or build command | running it on the current code. If it already fails, that is a finding (below) |
   | a browser check | the start command from the repository's documents exists, and a browser tool is available. Start the server only when sub-step 4 below allows it, and stop only what you started, by its process id |
   | a simulator or device run | the tool exists and lists a device (a read-only listing such as `xcrun simctl list devices` or `adb devices`) |
   | a comparison with Figma | the link is `yes` in the trace's Link inventory. If it is `partial` or `no`, you cannot run it |
   | a read of the code or a document | nothing to run: write `confirmed: a read of <path>` |

   A runner that you confirmed once need not be run again for each check that
   uses it with another test name: say which confirmation the cell shares.
4. **Run nothing that writes.** Not a migration, a seed, a deploy, a message, or a
   request to a shared or production service. Before you run a command that opens
   a database, a queue or an outside service, read where its configuration points
   (the environment file, the test configuration). If it points at anything but a
   local or throwaway resource that the repository's own test setup uses, do not
   run it: the check is `cannot run here`, and the reason says which host it would
   have used.
5. **Write the result in the `Runnable here` cell.** `confirmed: <what you ran and
   what you saw>, <date>` (the date from `date`), or `cannot run here: <reason, and
   what preparation is missing>`. A check that cannot run stays in the plan, since
   it still says what must be true; it is never deleted and never marked
   confirmed. It also gets a gate line (`plan: Task <n> check <name>`): `[unverified]`
   when something is not there (a tool, a service, access, a seeded record),
   `[blocked]` when a permission check or a failing tool stopped your attempt.
   The check also goes into Review Focus (1.7).
6. **A check that already fails.** If a command fails on the current code for a
   reason that has nothing to do with this change (a test that fails on the
   default branch), write the command and what fails under `Fails before any
   change:` in Global Constraints, so that nobody blames the task, and a
   `[decide]` line (`plan: Global Constraints`). When the failure needs its own
   fix, add a `[follow-up]` line with a draft title.

## 1.6 The layout (Step 5)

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
  quotes (`references/2-finish.md`, 2.2).
- The path has a `plans/` component and ends in `.md`, so `/forge:review-design`
  types it as a plan without asking.
- When a plan already exists (1.1), keep its name.
- Write the plan with the Write and Edit tools. The directory is created by the
  first write.

**The layout.** Later skills find what they need by the names, labels and
literals here. Change one and you break them. The parts, in this order: a title,
three header lines (`**Spec:**`, `**Spec at:**`, `**Goal:**`), `## Global
Constraints`, `## Review Focus`, `## Tasks`, and nothing after the last task. A
task is a heading `### Task <n>: <name>`, then the lines of the table below in the
order the example shows, then `Steps:` (a numbered list), then `Checks:` (a
table). A task for a document adds `- Updates document: <path>` after its `Design
rows:` line. A task that no longer applies is the heading alone: `### Task 4:
<name> (withdrawn: <reason>)`.

**A worked example** (the texts are an example of the shape, not rules; the shape
checks of 1.8, check 4, pass on it):

```markdown
# Order note: plan

**Spec:** `docs/forge/specs/2026-12-21-order-note-design.md`

**Spec at:** 4f2a9c1

**Goal:** Staff can add a note of up to 500 characters to an order, and the order list shows it.

## Global Constraints

- Commit subjects are plain sentences that end with the Issue number, as in the last 20 commits (git log).
- Before every commit run `php artisan test` and `vendor/bin/pint --test`; both must pass (confirmed: ran both on the current code, 212 passed, 2026-12-21).
- The note is plain text and is never rendered as HTML (P-001).

## Review Focus

- **The 501st character**: the limit is the one place a value is refused → Task 1: the feature test with 500 and 501 characters
- **Empty list and failed save**: the states of the order list (T-003, T-004) → Task 2: the browser check, which cannot run here (see its row)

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
- Takes from: none
- Hands to the next task: the column `orders.note` (nullable text); the rule `note` in OrderRequest; a note of 501 characters answers 422 with the key `validation.max.string`
- Commit: Add a note to orders (#12)

Steps:

1. Write `OrderNoteTest`: a note of 500 characters is saved; a note of 501 answers 422 and saves nothing; an order with no note still saves. Run it: it fails, because the column does not exist.
2. Add the migration (a nullable `note` text column) and the rule `note` (`nullable|string|max:500`) to `OrderRequest`.
3. Run the test again: it passes. Run the three existing tests of the create form, the edit form and the import command.

Checks:

| Check | Run | Passes when | Runnable here |
|---|---|---|---|
| a note of 501 characters is refused (T-002) | `php artisan test --filter=OrderNoteTest` | exit 0, 3 passed | confirmed: the same runner passed on OrderTest (12 passed), 2026-12-21 |
| the three other users of OrderRequest still pass | `php artisan test --filter='OrderCreateTest\|OrderEditTest\|ImportOrdersTest'` | exit 0, 9 passed | confirmed: ran it, 9 passed, 2026-12-21 |

### Task 2: Show the note in the order list

- Trace rows: T-001, T-003, T-004
- Decisions: none
- Design rows: §3 Orders list
- Files:
  - Modify: `resources/views/orders/index.blade.php`
- Check scope: none: the view has one user, the order list
- Takes from: Task 1: the column `orders.note`
- Hands to the next task: the list shows `note` under the order number
- Commit: Show the note in the order list (#12)

Steps:

1. Show the note under the order number, and nothing when the note is empty.
2. Open the list as a staff user: an order with a note shows it, an order without one shows no empty line.

Checks:

| Check | Run | Passes when | Runnable here |
|---|---|---|---|
| the list shows the note, and no empty line (T-003, T-004) | in the browser tool, signed in as the seeded staff user, open `/orders` | the order with a note shows it; the order without one shows nothing under its number | cannot run here: the database has no seeded staff user; run `php artisan db:seed --class=StaffSeeder` on the local database first |

### Task 3: Update docs/api/openapi.yaml

- Trace rows: none
- Decisions: none
- Design rows: §8 Documents and API definitions to update
- Updates document: `docs/api/openapi.yaml`
- Files:
  - Modify: `docs/api/openapi.yaml`
- Check scope: none: the document is read by people only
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

**The literals that other skills read.** These stay exactly as written, in every
language, whatever language the rest of the plan is in; the text around them is in
the plan's language. Each is read by the skill named, which finds it by this
spelling and by nothing else:

| Literal | Read by, and for what |
|---|---|
| Header `**Spec:**`, with the design's path in backticks | review-design (finds the design by it, and checks that every requirement has a task and no task exceeds the design); implement, verify, finalize (find the design, and through it the Issue address and sections 8 to 11) |
| Header `**Spec at:**`: a short SHA or `uncommitted` | plan, on a re-run: which version of the design the tasks were built from (1.3) |
| The headings `## Global Constraints`, `## Review Focus`, `## Tasks` | implement (Global Constraints go to every implementer and reviewer; Review Focus is where the reviewer looks hardest; Tasks are the work); review-design; the checks of 1.8 read from `## Tasks` to the end of the file, so nothing follows it |
| `### Task <n>: <name>`, and a trailing `(withdrawn: <reason>)` | implement (the tasks in the order written; a withdrawn task is skipped), verify. The number is an identity (1.3) |
| `- Trace rows:` with `T-` IDs (at least three digits) separated by `, `, or `none` | implement (the rows the task's reviewer is given), verify (which task answers which row), plan (the coverage check of 1.8) |
| `- Decisions:` with `D-` and `P-` IDs separated by `, `, or `none` | implement (the decisions the implementer and the reviewer must follow; a `P-` value is not changed), verify (a decision that is `not in trace` is checked on its own, through the task that carries it), plan (1.8) |
| `- Design rows:` with `§<number> <item>` separated by `; ` | review-design (the mapping from task to design), implement (which part of the design to open) |
| `- Files:` with the sub-lines `  - Create:`, `  - Modify:`, `  - Delete:`, each a path in backticks and no line number; or `- Files: none: <why>` for a check-only task | implement (the files the task may touch; another file needs a ruling in `rulings.md`; the task's commit stages these files by name) |
| `- Check scope:` | implement (the reviewer runs the check of every use listed), verify (the uses to try) |
| `- Takes from:`, `- Hands to the next task:` | implement (it builds the next task's instructions from them, and adds what earlier reviews found) |
| `- Updates document:` | plan (1.8: against the `to update:` lines of section 8) |
| `- Commit:`, or `- Commit: none: nothing changes` for a check-only task | implement (the commit subject; no `'`, `"`, backtick, `$` or backslash in it, so that it can be passed unchanged) |
| The checks table: header `Check`, `Run`, `Passes when`, `Runnable here`; the values `confirmed:` and `cannot run here:` | implement (runs a confirmed check as written; reports a check that cannot run as unverified and never skips it), verify (what to try, and what it cannot), plan (1.8) |

## 1.7 Write each section (Step 5)

Write in the order below. Everything the plan says about the current code was
read or run first. Everything it says about what will happen cites the row or
decision it comes from, by `T-`, `P-` or `D-` ID or by design section.

**Header.** The title is the design's title without `: design`. `**Spec:**` is
the design's path as it is in the repository (relative to the root, no `..`).
`**Spec at:**` is what 1.1 sub-step 6 found. `**Goal:**` says what changes for
whom, in your own words, from section 1 of the design.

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
- The decisions that bind all tasks (a `D-` or `P-` ID with its value in a few
  words), the order that section 8 requires, the backing-out of section 8.

It does not repeat the design. A constraint with no source is a decision: ask (alone)
or write a `[decide]` line.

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
- **The provisional values** (`P-`) and the `[decide]` choices that tasks apply, so
  that a reviewer knows what a person may still overturn.
- **Every check marked `cannot run here`**, with its reason.
- **The order risks**: a migration before the code that uses it, a flag that is off
  at first, a step that cannot be undone.

An item with no task and no check is a gap: add the task or the check. A part that
does not apply says `not applicable: <reason>` (no screen, no input) and keeps its
line.

**Tasks.** Each one has the lines of 1.6 in that order, then `Steps:`, then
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
- **Checks** is the table of 1.6: one row for each thing the task must show, with
  the IDs it answers in the first cell, the command or steps in `Run`, the result in
  `Passes when`, and what 1.5 found in `Runnable here`. A `|` inside a cell is
  written `\|`. Every row of section 9 whose Trace rows the task carries becomes a
  row here, with its `Environment` in `Run`, and its `Done when` not weakened. Every
  use in the task's check scope has a row (1.4).

**How to write a step.** Everything an implementer needs is in the task:
- No placeholder and no vague word: `TBD`, `TODO`, "as needed", "appropriately",
  "similar to Task 2", "add error handling" and "etc." are all findings of the
  review. Name the error and the response.
- Exact where the exact text matters: a message, a key, a command, a name another
  task uses, a query. Prose elsewhere. The plan does not hold the code of the task.
- One name for one thing, the same in every task. A name changes only with a change
  on the `Hands to the next task:` line.
- No line numbers. Name the symbol.

## 1.8 Check the plan before the review (Step 5)

Run these, and say in the report that you ran them. The paths are the plan's and
the design's, single-quoted, after the shape checks of 1.1 and 1.6. A path that
cannot be quoted safely (1.1, sub-step 3; Step 0 for `<run>`) means doing that
comparison by reading.

1. **Every in-scope `T-` ID is on a task, and no other ID is.** The first list is
   the IDs of section 11 whose `Handled in` does not start with `out of scope`; the
   second is the IDs on the `- Trace rows:` lines. No output means the lists are
   the same. `<` lines are rows no task carries (add a task); `>` lines are IDs on a
   task that are not an in-scope row of the design (a withdrawn row, an out-of-scope
   row, a typing mistake):

   ```bash
   diff \
     <(sed -n '/^## 11\. Trace coverage/,$p' 'docs/forge/specs/<date>-<topic>-design.md' | grep -E '^\| T-[0-9]{3,} ' | awk -F'|' '{id=$2; h=$3; gsub(/ /,"",id); sub(/^ +/,"",h); if (h !~ /^out of scope/) print id}' | sort -u) \
     <(sed -n '/^## Tasks$/,$p' 'docs/forge/plans/<date>-<topic>.md' | grep -E '^- Trace rows: ' | sed 's/^- Trace rows: //' | tr ',' '\n' | tr -d ' ' | grep -E '^T-[0-9]{3,}$' | sort -u)
   ```

   Also count the IDs on each side (add `| wc -l` to each list) and say what you
   counted. If a row is out of scope or withdrawn, it is on the design's
   `Withdrawn in the trace:` line or has its `[decide]` line from the design skill:
   do not add a task for it.
2. **Every decision that no trace row carries is on a task, and every decision a
   task cites exists.** The three commands print nothing when all is well. The
   first prints `D-` IDs that are not withdrawn and whose Trace rows is `not in
   trace` and that no `Decisions:` line cites; the second prints cited IDs that the
   design does not have (`D-` in section 10, `P-` in the provisional table of
   section 11); the third prints cited IDs that are withdrawn:

   ```bash
   comm -23 \
     <(sed -n '/^## 10\./,/^## 11\./p' 'docs/forge/specs/<date>-<topic>-design.md' | grep -E '^\| D-[0-9]{3,} ' | awk -F'|' '{id=$2; b=$6; t=$7; gsub(/ /,"",id); sub(/^ +/,"",b); gsub(/^ +| +$/,"",t); if (b !~ /^withdrawn/ && t == "not in trace") print id}' | sort -u) \
     <(sed -n '/^## Tasks$/,$p' 'docs/forge/plans/<date>-<topic>.md' | grep -E '^- Decisions: ' | sed 's/^- Decisions: //' | tr ',' '\n' | tr -d ' ' | grep -E '^[DP]-[0-9]{3,}$' | sort -u)
   comm -13 \
     <({ sed -n '/^## 10\./,/^## 11\./p' 'docs/forge/specs/<date>-<topic>-design.md' | grep -E '^\| D-[0-9]{3,} ' | cut -d'|' -f2 | tr -d ' '; sed -n '/^## 11\. Trace coverage/,$p' 'docs/forge/specs/<date>-<topic>-design.md' | grep -E '^\| P-[0-9]{3,} ' | cut -d'|' -f2 | tr -d ' '; } | sort -u) \
     <(sed -n '/^## Tasks$/,$p' 'docs/forge/plans/<date>-<topic>.md' | grep -E '^- Decisions: ' | sed 's/^- Decisions: //' | tr ',' '\n' | tr -d ' ' | grep -E '^[DP]-[0-9]{3,}$' | sort -u)
   comm -12 \
     <(sed -n '/^## 10\./,/^## 11\./p' 'docs/forge/specs/<date>-<topic>-design.md' | grep -E '^\| D-[0-9]{3,} ' | awk -F'|' '{id=$2; b=$6; gsub(/ /,"",id); sub(/^ +/,"",b); if (b ~ /^withdrawn/) print id}' | sort -u) \
     <(sed -n '/^## Tasks$/,$p' 'docs/forge/plans/<date>-<topic>.md' | grep -E '^- Decisions: ' | sed 's/^- Decisions: //' | tr ',' '\n' | tr -d ' ' | grep -E '^[DP]-[0-9]{3,}$' | sort -u)
   ```
3. **Every `to update:` line is a task.** The paths of section 8 against the
   `- Updates document:` lines. No output means the two lists are the same (a path
   that holds a `:` is compared by reading). When section 8 says `not applicable`,
   the first list is empty and so is the second:

   ```bash
   diff \
     <(sed -n '/^## 8\./,/^## 9\./p' 'docs/forge/specs/<date>-<topic>-design.md' | grep -E '^- to update: ' | sed -E 's/^- to update: ([^:]+):.*/\1/' | sort -u) \
     <(sed -n '/^## Tasks$/,$p' 'docs/forge/plans/<date>-<topic>.md' | grep -E '^- Updates document: ' | sed 's/^- Updates document: //' | tr -d '`' | sort -u)
   ```
4. **Every literal is in its shape.** This reads the tasks and prints one line for
   each fault: a missing line, a `Trace rows:`, `Decisions:` or `Design rows:` line
   that is not in its shape, a `Files:` entry that is not a path in backticks or
   has a line number, a `Commit:` subject with a character that cannot be passed
   in single quotes, a task number used twice, a heading that is not a task, a
   task with no check row, and a check row whose last cell is not `confirmed:` or
   `cannot run here:`. A withdrawn task is skipped. No output means none:

   ```bash
   sed -n '/^## Tasks$/,$p' 'docs/forge/plans/<date>-<topic>.md' | awk '
   function flush(   i, miss) {
     if (task == "" || skip) return
     miss = ""
     for (i = 1; i <= n; i++) if (!(req[i] in seen)) miss = miss " [" req[i] "]"
     if (!("table" in seen)) miss = miss " [checks table header]"
     if (miss != "") print task ": missing" miss
     if (rows == 0) print task ": no row in the checks table"
   }
   BEGIN { n = split("- Trace rows: |- Decisions: |- Design rows: |- Files:|- Check scope: |- Takes from: |- Hands to the next task: |- Commit: ", req, "|") }
   /^```/ { fence = !fence; next }
   fence { next }
   /^### / {
     flush(); task = $0; skip = ($0 ~ /\(withdrawn: /); delete seen; rows = 0
     if ($0 !~ /^### Task [0-9]+: /) print $0 ": heading is not `### Task <n>: <name>`"
     else { num = $0; sub(/^### Task /, "", num); sub(/:.*/, "", num); if (num in nums) print task ": number used twice"; nums[num] = 1 }
     next
   }
   task == "" || skip { next }
   { for (i = 1; i <= n; i++) if (index($0, req[i]) == 1) seen[req[i]] = 1 }
   /^- Trace rows: / && $0 !~ /^- Trace rows: (none|T-[0-9][0-9][0-9]+(, T-[0-9][0-9][0-9]+)*)$/ { print task ": bad Trace rows line: " $0 }
   /^- Decisions: / && $0 !~ /^- Decisions: (none|[DP]-[0-9][0-9][0-9]+(, [DP]-[0-9][0-9][0-9]+)*)$/ { print task ": bad Decisions line: " $0 }
   /^- Design rows: / && $0 !~ /^- Design rows: §[0-9]/ { print task ": Design rows must start with a section: " $0 }
   /^- Commit: / && (index($0, "\047") || $0 ~ /["`$\\]/) { print task ": the Commit subject holds a quote, backtick, $ or backslash" }
   /^  - (Create|Modify|Delete): / {
     if ($0 !~ /^  - (Create|Modify|Delete): `[^`]+`$/) print task ": Files entry is not a path in backticks: " $0
     if ($0 ~ /:[0-9]+`$/ || $0 ~ /#L[0-9]+`$/) print task ": line number in a Files entry: " $0
   }
   $0 == "| Check | Run | Passes when | Runnable here |" { seen["table"] = 1; next }
   /^\| / && $0 !~ /^\| *-/ {
     rows++
     m = split($0, cell, "|"); last = (cell[m] ~ /[^ ]/) ? cell[m] : cell[m - 1]; sub(/^ +/, "", last)
     if (last !~ /^(confirmed|cannot run here): /) print task ": Runnable here must start with confirmed: or cannot run here: -> " $0
   }
   END { flush() }'
   ```
5. **Every path is real.** The paths on the `Files:` lines go in through a quoted
   here document, one per line, each after the word `modify`, `delete` or `create`.
   The quoted delimiter keeps them literal, and the word in front means no line can
   be the delimiter. A `modify` or `delete` path must exist; a `create` path must
   not. A `modify` path that is absent must be a `create` path of an earlier task
   (the line says `CHECK`: read it). A `create` path that exists is expected only
   when the work was already built (a re-run after implementation began):

   ```bash
   FORGE_ROOT=$(git rev-parse --show-toplevel) && cd "$FORGE_ROOT" || exit 1
   while IFS= read -r line; do
     [ -n "$line" ] || continue
     kind="${line%% *}"
     p="${line#* }"
     if [ -e "$p" ]; then state=exists; else state=absent; fi
     case "$kind:$state" in
       modify:exists|delete:exists|create:absent) printf 'ok      %s %s\n' "$kind" "$p" ;;
       *) printf 'CHECK   %s %s (%s)\n' "$kind" "$p" "$state" ;;
     esac
   done <<'PATHS'
   modify <path of a Modify entry>
   create <path of a Create entry>
   PATHS
   ```
6. **Every check that cannot run has its gate line.** Print both counts; they match
   when each `cannot run here` row has its line (the gate may hold more lines of
   the same tags for other reasons: compare by reading when they differ). With no
   run, the first count is what goes in the report:

   ```bash
   grep -cE '^\|.*\| cannot run here: ' 'docs/forge/plans/<date>-<topic>.md'
   grep -cE '^- \[(unverified|blocked)\] .* -- plan: Task [0-9]+ check ' '<run>/gate.md'
   ```

By reading, because no script can match free text:

7. **Every row of sections 4 to 7 has a task or a test.** List the first cell of
   every table row in sections 4 to 7 to work from (a working list, not a proof: in
   section 5 read across each row, and in section 7 read every use):

   ```bash
   sed -n '/^## 4\./,/^## 8\./p' 'docs/forge/specs/<date>-<topic>-design.md' | grep -E '^\| ' | cut -d'|' -f2 | sed 's/^ *//; s/ *$//' | grep -vE '^$'
   ```

   For each entry (and each cell of section 5 that is not `not applicable`), find
   the task whose `Design rows:` names it and the check that exercises it. Say how
   many you listed and how many you matched.
8. **Every row of section 9 is a check** in the task that carries its Trace rows,
   with its `Environment`, and its `Done when` not weakened.
9. **Every name a task takes** stands on the `Hands to the next task:` line of the
   task it is taken from, spelled the same.
10. **Every `Check scope:` line has its search**, and a check row for each use.
11. **The checks were run in this session.** Every `confirmed:` cell says what you
    ran, and you ran it before you wrote the cell.
12. **Try to prove yourself wrong, once.** Run the coverage of 1 again and compare
    the counts. Open three paths of three different tasks (the Read or Glob tool)
    and confirm that each is there, or is a `Create:` of an earlier task. Run one
    `confirmed:` check again and compare what you see with what its cell says. Take
    the task with the most `Takes from:` entries and walk it from the start of the
    plan: does every name it takes exist at that point, in the order written? Pick
    one shared part and run its search again. If any of these turns something up,
    fix the plan, then run 1 to 6 again.

Save the plan after each fix.
