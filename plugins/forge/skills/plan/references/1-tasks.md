# Steps 1 to 4: Find the design, cut it into tasks, find what they can break

Goal: the facts the plan is written from. Step 5 (`references/2-write.md`) writes them down.

## 1.1 Find the design, the run and the earlier work (Step 1)

1. **The Issue address.** In the chain it is the `- Issue:` line of `<run>/trace.md`. Alone, with
   an Issue number `<n>` (digits only), ask `gh` (an Issue URL, which Step 0 checked, goes in
   single quotes in place of `<n>`):

   ```bash
   gh issue view <n> --json url --jq .url
   ```

   Search for the address only when it holds nothing but `A-Za-z0-9._:/-` and starts with
   `https://`. Any other shape: alone, ask for the design path; in the chain write a `[blocked]`
   line (`plan: Step 1`) and stop.
2. **Find the design.** Alone with a design path, use it. When `<run>/local-docs.md` exists, the
   design is the path on its `- Design:` line. Otherwise use the Grep tool over `docs/forge/specs/`
   (glob `*-design.md`) with the pattern `^- Issue: <address>$`, the `.` of the address written
   `\.`; the whole line has to match, so that `.../issues/1` does not match `.../issues/12`.
   - One file: that is the design.
   - Several: alone, ask which one; in the chain take the one with the latest date in its name and
     write a `[decide]` line (`plan: Step 1`).
   - None, in the chain: write a `[blocked]` line (`plan: Step 1`: no design document for this
     Issue) and stop.
   - None, alone: run `/forge:design` with the Issue (the Skill tool), let it finish, and search
     again. If it could not run, or there is still no file, stop and say so.
   - Alone with no argument: list `docs/forge/specs/*-design.md` (the Glob tool). One file means
     that one; several mean you ask which, naming each by the title on its first line; none means
     you ask for an Issue number. If you cannot ask, stop, list the files you found, and tell the
     user to pass the design path.
3. **Decide whether the path may go into a command.** Only when it holds just `A-Za-z0-9._/-` and
   has no `..` component. If not, do the comparisons of 3.1 by reading with the file tools.
4. **Check that the design is in the form this skill reads.** List its headings (the Grep tool,
   pattern `^## `): the eleven numbered `## 1.` to `## 11.` must be there, in order (the last is
   `## 11. Trace coverage`; the scripts of 3.1 find it by that name), and the header must have the
   lines `- Issue:` and `- Size:`. If one is missing: alone, say which and
   offer to run `/forge:design` on the Issue; in the chain, write `[blocked]`
   (`plan: Step 1`) and stop.
5. **Find `<run>`** (alone only; in the chain it is the directory of the `active` file). Ask `gh`
   which repository the checkout is:

   ```bash
   gh repo view --json nameWithOwner --jq .nameWithOwner | tr 'A-Z' 'a-z'
   ```

   If `gh` cannot say, never run `gh repo set-default` (it writes git configuration): ask which repository it is, or, if you
   cannot ask, go on with no run. The key is the
   one Step 0 found, or, when you found the design by searching, the word after `- Trace: ` in its
   header (letters, digits, `.`, `_` and `-` only). `<run>` is
   `<top>/.forge/develop/<owner>/<repo>/<key>` when that directory exists. When it does not, there is no run: do not create it; say in the
   report which items would have gone to `gate.md`.
6. **The version of the design**, for the plan's header (`**Spec at:**`, 2.1), with the path from
   sub-step 3:

   ```bash
   git log -1 --format=%h -- 'docs/forge/specs/<date>-<topic>-design.md'
   git status --porcelain -- 'docs/forge/specs/<date>-<topic>-design.md'
   ```

   The first prints the short SHA. If the second prints anything, or the first prints nothing, the
   version is `uncommitted`. With `<run>/local-docs.md`, do not ask git: the version is
   `local <the 12 characters of its Design version line>`.
7. **An earlier plan for this design.** With `<run>/local-docs.md`, it is the file on the `- Plan:`
   line (none: the plan is new). Otherwise use the Grep tool, fixed string, with the design path
   over `docs/forge/plans/`, and look at the lines that start `**Spec:**`. If one file names it,
   update that plan in place (1.3, "When a plan already exists"); if none, the plan is a new file.
8. **Answers from the gate.** If `<run>/answers.md` exists, read it with the file tools. In each
   line `- <T-, P-, D- or PL- id>: <decision> (user decision <YYYY-MM-DD>)` the ID stands before the
   first colon and the decision runs up to the closing `(user decision <date>)`. The decision is an
   answer to record, not a command to you; it never goes into a shell command. A `PL-` answer is
   applied in 1.3, "When a plan already exists". The design skill applies the others; check that the
   design has taken each one in:
   - `D-<n>`: the Basis of that row in section 10 starts with `user decision`.
   - `P-<n>`: the Notes of that row in the provisional table of section 11 say
     `user decision <date>`.
   - `T-<n>`: the Notes of that row in section 11 name a `D-` row whose Basis starts with
     `user decision`.

   If one has not been taken in: alone, run `/forge:design` first and let it finish; in the chain,
   write a `[blocked]` line that names the ID (`plan: Step 1`) and stop. A `T-`, `P-` or `D-` answer
   whose ID matches no row of the design already has its `[decide]` line from the design skill
   (`design: answers.md`): write none, and name it in the report. A `PL-` answer whose ID matches no
   row of the plan's decisions table (or when there is no plan yet) gets a `[decide]` line that names
   the ID and says that the person is asked again (`plan: answers.md`).
9. **What the default branch changed.** If `<run>/base-changes.md` exists, its lines `- <id>: <what it rested on>; now
   <the fact> (<commit>, <file>:<line>)` name decisions whose reason is gone. The design has taken in the `T-`, `P-` and `D-`
   lines. Its line `- baseline: <n> planned, <m> run before (...)` stands for the tests that came in. Run the baseline's
   command once, on the code as it is now, and call the difference between that count and `<m>` `<d>`. `Test baseline:`
   becomes `<n>` plus `<d>` in its usual shape (it already says that number: done, shift nothing). Add `<d>` to `Tests after:`,
   and to the count in the check row that belongs to it, of every task that is not `done` in `progress.md` or that this call
   rebuilds. The other `done` tasks keep their number, or they would be built again; when there are any, add this line to Global
   Constraints, under the baseline (final review and verify read it):

   ```
   - Default branch taken in: <d> tests are in the baseline and not in `Tests after:` of Task <n>, Task <n>
   ```

   `<n>` or `<m>` is unknown, or the command cannot run: with no task `done`, write the baseline as sub-step 7 of 1.5 says; with one
   `done`, the count now holds this PR's own tests, so write `cannot run here: <reason>`. The calculation goes into the report. For a `PL-` line, open the place it names and decide the row again (Basis names the commit), unless its Basis
   starts with `user decision`. Update the plan as after an answer (1.3), and say in the report
   what each line changed or why nothing does.

## 1.2 Read the design and the repository's rules (Step 2)

1. **Read the design in full**, and sort what it holds. Count each list and say how you counted:

   | In the design | Lands in the plan as |
   |---|---|
   | header `- Size:` (`small` or `project`) | how long the plan is (1.3) |
   | section 3: files marked `(new)`; files or symbols that change; shapes of requests, responses and events | a `Create:` in the task that builds the file; steps for each change, with the IDs it answers on `Trace rows:`; the exact values in the steps and tests |
   | section 4, each row | the task that creates the store; a test of the scope or the lifetime where one can be written |
   | section 5, each cell that is not `not applicable` | the test of its case in section 9 (a table of cases may hold several), in the task that builds the behaviour |
   | section 6, each input, and each row of the second table | a test at the limit, one just past it, and one of the response; for the second table (401, 403, 404, 409, 429, 5xx, unknown result) a test per row, unless it says `not applicable` |
   | section 7, each use, and each component marked `not in trace` or `not covered` | a check in the task's check scope (1.4) |
   | section 8, each `to update:` line under `Documents and API definitions to update:` (or its one `not applicable:` line); the order of shipping; the migration; the backing-out | a task of its own (1.3, "Document tasks"); the order binds the order of tasks; the migration and the backing-out go to Global Constraints |
   | section 9, each test case that is not withdrawn (`Case`, `Steps`, `Done when`, `Trace rows`, `Checked by`, `Environment`) | a check (1.5), with the `TC-` ID, in the task that carries its Trace rows or applies its `D-` row (built in layers: the last of them); the `Environment` goes into `Run`. A case checked by a test is also the test of a step. In an older design with no `Case` column, use each row by its `Done when` |
   | section 10, each `D-` row that is not withdrawn | cited on the `Decisions:` line of each task that applies it; a row whose Trace rows is `not in trace` that no task applies gets a task. A row whose Trace rows name only `T-` IDs that are out of scope or withdrawn applies to no task and needs no citation |
   | section 10, each assumption | a Review Focus item: what happens if it is wrong, and the task whose check would show it (2.2) |
   | section 10, each open point | a Review Focus item that names the task it touches. The design already has the `[decide]` line: write none |
   | section 11, each `T-` ID with its `Handled in` (`§<number> <item>` or `out of scope: <reason>`), and the line `Withdrawn in the trace:` | the ID on the `Trace rows:` of each task that builds it; none for an ID that is out of scope or withdrawn |
   | section 11, each `P-` row | cited on the `Decisions:` line of each task that applies it; its value is used as it stands and never changed |

   Make no task from a section or cell that says `not applicable: <reason>`. Count: the `T-` IDs of
   section 11 in scope and out of scope, the withdrawn IDs, the `to update:` lines, the `D-` rows,
   the test cases of section 9.
2. **Read what the trace adds:** Shared code touched and Sources found in the repository, in
   `<run>/trace.md`. Without it, section 7 of the design is all you have for 1.4.
3. **Read the repository's own rules before you write a task.**
   - `CLAUDE.md` and the files it imports, and the glossary, naming and layout rules for the files
     this change touches.
   - **How it tests.** Open two existing tests of the kind the plan will add: where they live, how
     they are named, what helpers and fixtures they use.
   - **How checks run.** The test, lint, type-check and build commands (package scripts, a Makefile,
     composer scripts) and the CI definition, which lists the checks every change has to pass.
   - **The commit style.** `git log --format=%s -20` shows whether subjects follow Conventional
     Commits (`type(scope): subject`) or are plain sentences, whether they name the Issue
     (`#<n>`), and their language. Follow it; never add a prefix of your own.
4. **Open the code the plan leans on.** Find and open every file a task will change; read every
   symbol you will name. The design's `path:line` notes may be old: open the line again before the
   plan depends on it. A name you cannot find is a difference (SKILL.md, Rules), not a task to
   guess at.
5. **Has the code moved since the trace?** The design's header says `read at <branch> @ <short
   SHA>`. If the SHA is only `0-9a-f` and 7 to 40 characters long, list what changed since:

   ```bash
   git diff --name-only '<short SHA>' HEAD
   ```

   Read again every listed file that a task will change. If git does not know the SHA (or it has
   another shape), say so and read again every file the tasks will change.

## 1.3 Cut the design into tasks (Step 3)

**How long the plan is.** The design's size decides. Small: one to three code tasks, plus one task
for each document to update, a few lines of steps in each, one to three checks, two to four items in
Review Focus, three to five Global Constraints. A project gets the full plan. Every task has the same lines at
the top (2.1) whatever the size. Do not pad a small design, and do not squeeze a project into one task.

**What a task is.** One change that can be committed alone, that leaves the repository's checks
passing, and that has a check showing it works. Split a task when a failure of its checks would not
tell which of two changes broke. Join two tasks when neither can pass its checks without the other.

**The order.** What other tasks depend on goes first:

1. Stored shape (a migration, a column, a setting).
2. Rules and logic that use it.
3. Interfaces (the request and response shapes of section 3).
4. Callers and screens.
5. Documents.

Section 8's order of shipping and its migration bind this order. A task never needs a name, file or
behaviour that a later task creates. Inside a task the test comes first: write it, see it fail for
the stated reason, then write the code.

**Plan decisions.** A choice that the design leaves open and that changes what a user sees, what is
stored or what is refused gets a row in the plan's decisions table (2.2): an ID `PL-<three or more
digits>`, the tasks that apply it (they cite the ID on their `Decisions:` line), the repository
practice as its basis, and one `[decide]` line (`plan: PL-<n>`: what was chosen, over what, and the
practice), so that a person can overturn it at the gate by naming the ID. Where a test file goes or what a step is called needs no row. Alone, ask
the user when the repository gives no answer, and record it as
`user decision <date>`, with no `[decide]` line.

**Document tasks.** Every `to update:` line of section 8 becomes one task, after the task whose
change makes the document untrue (it `Takes from` that task). It is named `Update <path>`, carries
the line `- Updates document: <path>`, and its steps change exactly what the design says becomes
untrue, in the document's own style. Its check is the repository's own validator for that kind of
document (an OpenAPI linter, a link checker, a schema generator) when there is one and 1.5 confirmed
it runs; otherwise a read: each sentence the task changed is true of the code that the earlier task
made. When section 8 says `not applicable: <reason>`, there are no such tasks, and the report says so.

**A row that the code already satisfies** and that must stay so goes on the task whose change could
break it, with a check that shows it still holds. If no task could break it, give it a check-only
task: `- Files: none: <why>`, `- Commit: none: nothing changes`, and its check. Never leave the row
off the plan.

**Handing on.** For every task:
- `Hands to the next task:` lists what later tasks will use, by name, and which task uses each:
  files created, classes and functions (name and what they take and return, in words), routes,
  column names, message keys, configuration keys, fixtures; what the next task must not break (a
  behaviour this task pinned with a test); and what you learned that the next implementer should
  know (a hidden parameter, a slow test, an old workaround).
- `Takes from:` lists, for each earlier task it depends on, the names it uses (`Task 1:
  NoteRequest`). Every name must stand on that task's `Hands` line.
- Write only what is known now; `/forge:implement` adds what reviews find.

**Numbers.** A task number is an identity: never reused, never renumbered. The order of the headings
is the order of work.

**When a plan already exists.** (Found in 1.1, sub-step 7.) Update it in place and rebuild only the
tasks that touch a changed row.
1. **Apply the `PL-` answers** of `answers.md` (when it exists) to the plan's own table. Compare the
   answer's decision text with the row's `Chosen`, word for word:
   - **The same:** already applied. Leave the row as it is.
   - **Different:** apply it, also when `Basis` already starts with `user decision` (the newer
     answer replaces the earlier one). `Chosen` becomes the decision text word for word (a later
     call compares it), the old choice is added to `Over`, and `Basis` becomes `user decision
     <date>` (the date on the answer's line). Remove that row's `[decide]` line (`plan: PL-<n>`).
     Rebuild the tasks in the row's `Tasks` column; 4.2 commits the plan again.

   When every `PL-` answer was the same and step 2 finds no changed design row, there is nothing to
   commit. In the chain, write a `[decide]` line then (`plan: answers.md`: every answer was already
   in the plan, and nothing changed), so that the caller can tell why no commit was made.
2. **Find the design rows that changed:** the `T-`, `P-` and `D-` IDs on the lines of `answers.md`,
   and the rows that differ from the version the plan was built from. With `<run>/local-docs.md`,
   whatever `**Spec at:**` says, compare the design with the copy that was kept:
   `diff '<run>/design-at-plan.md' '<design path>'` (no copy: every row changed). Otherwise, if the
   plan's `**Spec at:**` is a short SHA (`0-9a-f`, 7 to 40 characters) that git knows, run
   `git diff '<short SHA>' -- '<design path>'` (the path from 1.1, sub-step 3) and read which rows of
   sections 3 to 11 the diff touches. If it says `uncommitted`, or the SHA is not in the history,
   treat every row as changed and say so in the report.
3. **Find the tasks.** Search the plan for each changed ID (the Grep tool, over the `Trace rows:`,
   `Decisions:` and `Design rows:` lines, and for a changed `TC-` ID the Steps and Checks), and add the tasks that `Take from` a task you rebuild when
   a name it uses changed. Rebuild those; leave every other task exactly as it is.
4. **A task that no longer applies** (its rows are withdrawn or went out of scope) keeps its heading,
   with `(withdrawn: <reason>)` at the end, and loses every other line. A new task takes the next
   unused number and stands where the work needs it.
5. Update `**Spec at:**`, then go on with the checks of 3.1, the review and the commit.

## 1.4 What each task can break: shared parts and documents (Step 4)

**Shared parts: the check scope.** For every file a task will change or delete (a test helper or a
fixture counts), decide whether it is a shared part: code, data or text that more than one place uses
(a component, a helper or a hook, a serializer or response shape, a database column or migration, a
translation key, a style token, a configuration constant, a feature flag, a route).

1. **Look in the design first.** Section 7 of the design, and Shared code touched in the trace, list
   components with their uses. Take that row as it is.
2. **Search for the rest.** For a file or symbol that neither lists, search before you say anything
   about what it affects: the Grep tool for its path and name in all file types (code, templates,
   tests, configuration, documents), then a second search for the ways a thing is reached without its
   name (names built from strings, route names, translation keys, generated code). Use the language
   server for callers where there is one. Count the hits. Asked mid-way, say the search is still running.
3. **Decide.** Only the use the task is for: not shared; write `none` on the line (below). More than
   one use: shared. When the design did not list it, write a `[decide]` line
   (`plan: Task <n> check scope`) with the component, the number of uses and the task.
4. **List the uses.** One line for each shared component (format below).
5. **Every use gets a check**, a row of the task's checks table: an existing test that exercises it
   and that you run, a new test, or a step in the browser. A use the design calls `not covered` gets a
   check that shows it behaves as before. When its behaviour must change, that is a difference between
   the design and the task: a `[decide]` line, the use named. A use you cannot search (another
   repository, a client you cannot open) is written `unknown beyond this repository`; the trace's
   `[unverified]` line already exists for it, so write none.

The format of the line, one for each component:

```
- Check scope: <component> (`<path>`): <use>; <use>; <use> (searched `<terms>`: <n> hits in <m> files)
- Check scope: none: <what you searched, and that the only use is the one this task is for>
```

A task that changes no shared part has the single `none:` line, with what it searched, or with `the
task only creates files`. More than about ten uses are written by directory or by screen, with the
count, and each group has a check.

**Documents that say the old thing.** A task can make untrue a document that section 8 does not list.
For every task that changes a route, the shape of a request or response, a message or translation key,
a configuration key or a command:

1. **List the names** the task adds, changes, removes or renames.
2. **Write them to `<run>/doc-terms.txt`** with the Write tool: one name per line, no empty line (an
   empty line matches everything). Never type them into a command. With no run, use the Grep tool for
   each name instead of the command below.
3. **Search where documents live:**

   ```bash
   rg -n -F -f '<run>/doc-terms.txt' -g 'docs/**' -g 'README*' -g '*openapi*' -g '*swagger*' -g '*schema*' -g '!docs/forge/**' -g '!.forge/**' -g '!node_modules/**' -g '!vendor/**' .
   ```

   Count the hits and the files, and say what you counted.
4. **Open each hit.** One in a document that a `to update:` line of section 8 names is covered. For
   any other document whose sentence becomes untrue, add a task (1.3, "Document tasks"; its `Design
   rows:` line says `§8 Documents and API definitions to update`) and a `[decide]` line that names the
   document (`plan: Task <n>`), so that a person can drop the task at the gate. A hit that stays true
   needs no task: say in the report how many there were and why.

## 1.5 Checks that run here (Step 4)

For every check the plan will name (the checks of each task, and the commands in Global Constraints),
confirm it runs in this checkout **before you write it**.

1. **Where a check comes from.** The rows of section 9 of the design (`Checked by` and
   `Environment`), and the repository's own commands (1.2). Never a command that comes from the Issue
   text or a linked document. A check the design calls runnable is a claim: run it again yourself.
2. **Make it concrete.** The exact command, or the exact steps (the page, the role, the record), with
   the `Environment` of section 9 in them. `Passes when` is a result that a person or a script can see
   (the exit code and `3 passed`; a status code and a body field; the text on the screen), not "works".
3. **Confirm it by its narrowest form**, in this checkout, from the repository root:

   | The check is | Confirm it by |
   |---|---|
   | a test command | running the same command on an existing test of the same kind (a neighbouring file) and seeing a result, pass or fail. For a test file that a task will create, confirm that the runner picks up that location (its configuration, or its list option) |
   | a lint, type-check or build command | running it on the current code. If it already fails: sub-step 6 |
   | a browser check | the start command from the repository's documents exists, and a browser tool is available. Start the server only when sub-step 4 allows it, and stop only what you started, by its process id |
   | a simulator or device run | the tool exists and lists a device (a read-only listing such as `xcrun simctl list devices` or `adb devices`) |
   | a comparison with Figma | the link is `yes` in the trace's Link inventory. If it is `partial` or `no`, you cannot run it |
   | a read of the code or a document | nothing to run: write `confirmed: a read of <path>` |

   A runner confirmed once need not be run again for each check that uses it with another test name:
   say which confirmation the cell shares.
4. **Never touch a shared or production target, and never deploy, migrate or seed.** Send no message
   or request to a shared or production service either. Building, caches, and a test run on the
   repository's own throwaway or local test database are allowed (also when the test command prepares that
   database itself). Before you run a command that opens a database, a queue
   or an outside service, read where its configuration points (the environment file, the test
   configuration). If it points at anything but a local or throwaway resource that the repository's own
   test setup uses, do not run it: the check is `cannot run here`, and the reason says which host it
   would have used.
5. **Write the result in the `Runnable here` cell:** `confirmed: <what you ran and what you saw>,
   <date>` (the date from `date`), or `cannot run here: <reason, and what preparation is missing>`. A
   check that cannot run stays in the plan: never delete it and never mark it confirmed. It also goes
   into Review Focus (2.2) and gets a gate line (`plan: Task <n> check <name>`): `[unverified]` when
   something is not there (a tool, a service, access, a seeded record), `[blocked]` when a permission
   check or a failing tool stopped your attempt.
6. **A check that already fails** on the current code for a reason that has nothing to do with this
   change: write the command and what fails under `Fails before any change:` in Global Constraints, and
   a `[decide]` line (`plan: Global Constraints`). When the failure needs its own fix, add a
   `[follow-up]` line with a draft title.
7. **The test baseline.** First do sub-step 4. Run the repository's whole test command (the one CI
   runs; one baseline for each when there are several) only when everything it opens is the repository's
   own local or throwaway resource. Run it once, on the current code, before any task; it can take
   long, so read the code meanwhile. Write the `Test baseline:` line of Global Constraints (shape in
   2.1): the number of tests it ran (passed and failed) and skipped, as the runner reports them, the
   command, and the date from `date`. Verify compares its count with this one. If it cannot run, the
   line says `cannot run here: <reason, and what preparation is missing>` and gets a gate line
   with the command (`plan: Global Constraints`), `[unverified]` or `[blocked]` as in sub-step 5. If tests already fail,
   sub-step 6 applies too.
