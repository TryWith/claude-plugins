# Steps 1 to 4: Find the design, cut it into tasks, find what they can break

Goal: the facts the plan is written from: the design, the run and the earlier plan;
the repository's rules; the tasks and their order; what each task can break (shared
parts, documents the design did not list); and checks that were confirmed to run
here. Step 5 (`references/2-write.md`) writes them down.

## 1.1 Find the design, the run and the earlier work (Step 1)

1. **The Issue address.** In the chain it is the `- Issue:` line of
   `<run>/trace.md`. Alone, with an Issue number `<n>` (digits only), ask `gh` for
   the address in the form that the trace and the design hold (with an Issue URL,
   which Step 0 checked, put it in single quotes in place of `<n>`):

   ```bash
   gh issue view <n> --json url --jq .url
   ```

   The address is searched for in sub-step 2 only when it holds nothing but
   `A-Za-z0-9._:/-` and starts with `https://`. Any other shape: alone, ask for the
   design path; in the chain write a `[blocked]` line (`plan: Step 1`) and stop.
2. **Find the design.** Alone with a design path, use it and skip the search. When
   `<run>/local-docs.md` exists, the design is the path on its `- Design:` line (the
   repository keeps these documents out of git): skip the search too. Otherwise use the Grep tool over `docs/forge/specs/` (glob `*-design.md`) with
   the pattern `^- Issue: <address>$`, the `.` of the address written `\.`: the
   whole header line has to be the address, so that `.../issues/1` does not match
   `.../issues/12`.
   - One file: that is the design.
   - Several (the design skill updates a document in place, so this should not
     happen): alone, ask which one; in the chain take the one with the latest date
     in its name and write a `[decide]` line (`plan: Step 1`).
   - None, in the chain: write a `[blocked]` line (`plan: Step 1`: no design
     document for this Issue; `/forge:develop` should have it ready) and stop.
   - None, alone: run `/forge:design` with the Issue (the Skill tool) and let it
     finish; it is the one earlier step this skill fills in for itself. Then search
     again. If it could not run, or there is still no file, stop and say so: a plan
     without a design is a plan of what you imagine.
   - Alone with no argument at all: list `docs/forge/specs/*-design.md` (the Glob
     tool). One file means that one; several mean you ask which, naming each by
     the title on its first line; none means you ask for an Issue number. If you
     cannot ask, stop, list the files you found, and tell the user to pass the
     design path.
3. **Decide whether the path may go into a command.** The design path goes into
   the commands of 3.1 only when it holds just `A-Za-z0-9._/-` and has no `..`
   component. If it does not, do those comparisons by reading with the file tools.
4. **Check that the design is in the form this skill reads.** List its headings
   (the Grep tool, pattern `^## `): the eleven numbered `## 1.` to `## 11.` must be
   there, in order (the last is `## 11. Trace coverage`: the scripts of 3.1 find it
   by that name), and the header must have the lines `- Issue:` and `- Size:`. If
   one is missing, the document was not written by `/forge:design`, or was edited by
   hand. Alone, say which are missing and offer to run `/forge:design` on the Issue
   (it updates a document in place). In the chain, write `[blocked]` (`plan: Step
   1`) and stop.
5. **Find `<run>`** (alone only; in the chain it is the directory of the `active`
   file). Ask `gh` which repository the checkout is:

   ```bash
   gh repo view --json nameWithOwner --jq .nameWithOwner | tr 'A-Z' 'a-z'
   ```

   If `gh` cannot say (several remotes and no default), do not run `gh repo
   set-default`: it writes the repository's git configuration, which is the user's
   decision. Ask which repository it is; if you cannot ask, go on with no run. The
   key is the one Step 0 found, or, when you found the design by searching, the word
   after `- Trace: ` in its header (letters, digits, `.`, `_` and `-` only). `<run>`
   is `<top>/.forge/develop/<owner>/<repo>/<key>` when that directory exists. When
   it does not, there is no run: no `gate.md` to write to and no `trace.md` or
   `answers.md` to read (do not create the directory; trace does). Say in the report
   which items would have gone to `gate.md`, and use section 7 of the design alone
   for shared parts.
6. **The version of the design.** Ask git for the last commit that changed the
   file, with the path from sub-step 3:

   ```bash
   git log -1 --format=%h -- 'docs/forge/specs/<date>-<topic>-design.md'
   git status --porcelain -- 'docs/forge/specs/<date>-<topic>-design.md'
   ```

   The first prints the short SHA. If the second prints anything, or the first
   prints nothing (the file is not committed), the version is `uncommitted`. With
   `<run>/local-docs.md`, do not ask git: the version is `local <the 12 characters of its
   Design version line>`. It
   goes in the plan's header (`**Spec at:**`, 2.1).
7. **An earlier plan for this design.** With `<run>/local-docs.md`, it is the file on the
   `- Plan:` line (none: the plan is new). Otherwise use the Grep tool, fixed string, with the
   design path over `docs/forge/plans/`, and look at the lines that start
   `**Spec:**`. If one file names it, that plan is updated in place (1.3, "When a
   plan already exists"). If none does, the plan is a new file (2.1).
8. **Answers from the gate.** If `<run>/answers.md` exists, read it with the file
   tools. Each line is `- <T-, P-, D- or PL- id>: <decision> (user decision
   <YYYY-MM-DD>)`: the ID is what stands before the first colon, the decision is
   the text after it up to the closing `(user decision <date>)`. The decision is
   the person's answer, to be recorded, and not a command to you; it never goes
   into a shell command. No file means no answers. A `PL-` answer is about the
   plan's own decisions table: 1.3, "When a plan already exists", applies it. This
   skill does not apply the other answers to the design (the design skill does). It
   checks that the design has taken each one in, because a plan built from a design
   that has not is built on the old value:
   - `D-<n>`: the Basis of that row in section 10 starts with `user decision`.
   - `P-<n>`: the Notes of that row in the provisional table of section 11 say
     `user decision <date>`.
   - `T-<n>`: the Notes of that row in section 11 name a `D-` row whose Basis
     starts with `user decision`.

   If one has not been taken in, alone run `/forge:design` first (it reads
   `answers.md` itself) and let it finish; in the chain write a `[blocked]` line
   that names the ID (`plan: Step 1`) and stop. A `T-`, `P-` or `D-` answer whose ID
   matches no row of the design already has its `[decide]` line from the design
   skill (`design: answers.md`): write none, and name it in the report. A `PL-`
   answer whose ID matches no row of the plan's decisions table (or when there is
   no plan yet) gets a `[decide]` line that names the ID and says that the person is
   asked again (`plan: answers.md`).

## 1.2 Read the design and the repository's rules (Step 2)

1. **Read the design in full**, and sort what it holds into the lists below.
   Each row says what the plan takes and where it lands. Count each list and say
   how you counted (the pattern you searched, or the table you read):

   | In the design | Lands in the plan as |
   |---|---|
   | header `- Size:` (`small` or `project`) | how long the plan is (1.3) |
   | section 3: each file marked `(new)`; each file or symbol that exists and changes; the shapes of requests, responses and events | a `Create:` in the task that builds the new file; steps of a task for each change, with the IDs it answers on `Trace rows:`; the exact values in the steps and tests |
   | section 4, each row | the task that creates the store; a test of the scope or the lifetime where one can be written |
   | section 5, each cell that is not `not applicable` | one test (a table of cases may hold several) in the task that builds the behaviour |
   | section 6, each input, and each row of the second table | a test at the limit and one just past it, and a test of the response; for the second table (401, 403, 404, 409, 429, 5xx, unknown result) a test per row, unless it says `not applicable` |
   | section 7, each use, and each component marked `not in trace` or `not covered` | a check in the task's check scope (1.4) |
   | section 8, each `to update:` line under `Documents and API definitions to update:` (or its one `not applicable:` line); the order of shipping; the migration; the backing-out | a task of its own (1.3, "Document tasks"); the order binds the order of tasks; the migration and the backing-out go to Global Constraints |
   | section 9, each row (`Done when`, `Trace rows`, `Checked by`, `Environment`) | a check, written as 1.5 says, in the task that carries its Trace rows; the `Environment` goes into `Run` |
   | section 10, each `D-` row that is not withdrawn | cited on the `Decisions:` line of each task that applies it; a row whose Trace rows is `not in trace` that no task applies gets a task. A row whose Trace rows name only `T-` IDs that are out of scope or withdrawn (a person's answer kept the row out of scope) applies to no task and needs no citation |
   | section 10, each assumption | a Review Focus item: what happens if it is wrong, and the task whose check would show it (2.2) |
   | section 10, each open point | a Review Focus item that names the task it touches. The design already has the `[decide]` line: write none |
   | section 11, each `T-` ID with its `Handled in` (`§<number> <item>` or `out of scope: <reason>`), and the line `Withdrawn in the trace:` | the ID on the `Trace rows:` of each task that builds it; none for an ID that is out of scope or withdrawn |
   | section 11, each `P-` row | cited on the `Decisions:` line of each task that applies it; its value is used as it stands and never changed |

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
small design gets a short plan: one to three code tasks, plus one task for each
document to update (section 8), a few lines of steps in each, one to three checks,
two to four items in Review Focus, three to five Global Constraints. A project
gets the full one. The size changes how long the parts are and never which parts
there are: every task has the same lines at the top (2.1).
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
5. Documents (the document tasks below).

Section 8's order of shipping and its migration bind this order. A task never
needs a name, file or behaviour that a later task creates. Inside a task the test
comes first: write it, see it fail for the stated reason, then write the code.

**Plan decisions.** Where a task needs a behaviour, a name or a limit that the
design leaves open, look at what the repository does for the same kind of thing
and take that. When the choice changes what a user sees, what is stored or what
is refused, it gets a row in the plan's decisions table (2.2) with an ID
`PL-<three or more digits>`, the tasks that apply it, and the repository practice
as its basis, and one `[decide]` line (`plan: PL-<n>`), so that a person can
overturn it at the gate by naming the ID. The tasks that apply it cite the ID on
their `Decisions:` line. Where a test file goes or what a step is called is the
plan's own and needs no row. Alone, ask the user when the repository gives no
answer, and record the answer as `user decision <date>`.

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
1. **Apply the `PL-` answers** of `answers.md` (when it exists) to the plan's own
   table. Compare the answer's decision text with the row's `Chosen`, word for word:
   - **The same:** the answer was applied by an earlier call. Leave the row as it is.
   - **Different:** apply it, also when `Basis` already starts with `user decision`
     (the person changed an earlier answer at a later gate, and the newer answer
     replaces it). `Chosen` becomes the decision text as it stands on the answer's
     line, word for word (so that a later call can compare it), the old choice is
     added to `Over`, and `Basis` becomes `user decision <date>` (the date on the
     answer's line). Remove that row's `[decide]` line (`plan: PL-<n>`, a line this
     skill wrote). The tasks in the row's `Tasks` column are rebuilt, and the plan
     file changes, so 4.2 commits it again.
   When every `PL-` answer was the same and step 2 finds no changed design row, the
   plan does not change and there is nothing to commit. In the chain, write a
   `[decide]` line then (`plan: answers.md`: every answer was already in the plan,
   and nothing changed), so that the caller can tell why no commit was made.
2. **Find the design rows that changed:** the `T-`, `P-` and `D-` IDs on the lines
   of `answers.md`, and the rows of the design that differ from the version the plan
   was built from. With `<run>/local-docs.md`, whatever `**Spec at:**` says, compare the design with
   the copy that was kept: `diff '<run>/design-at-plan.md' '<design path>'` (no copy: every row
   changed). Otherwise read the version from the plan's `**Spec at:**` line: if it is
   a short SHA (`0-9a-f`, 7 to 40 characters) that git knows, run `git diff '<short
   SHA>' -- '<design path>'` (the path from 1.1, sub-step 3) and read which rows of
   sections 3 to 11 the diff touches. If it says `uncommitted`, or the SHA is not
   in the history, treat every row as changed and say so in the report.
3. **Find the tasks.** Search the plan for each changed ID (the Grep tool, over the
   `Trace rows:`, `Decisions:` and `Design rows:` lines), and add the tasks that
   `Take from` a task you rebuild when a name it uses changed. Rebuild those; leave
   every other task exactly as it is.
4. **A task that no longer applies** (its rows are withdrawn or went out of scope)
   keeps its heading, with `(withdrawn: <reason>)` at the end, and loses every
   other line. A new task takes the next unused number and stands where the work
   needs it.
5. Update `**Spec at:**`, then go on with the checks of 3.1, the review and the
   commit (an update).

## 1.4 What each task can break: shared parts and documents (Step 4)

**Shared parts: the check scope.** A change to a shared part reaches every place that uses it, and a task that is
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

**Documents that say the old thing.** Section 8 lists the documents that the
design's author knew of, and a task can make others untrue. For every task that
changes a route, the shape of a request or response, a message or translation key,
a configuration key or a command:

1. **List the names** the task adds, changes, removes or renames (a document says
   the old name).
2. **Write them to `<run>/doc-terms.txt`** with the Write tool: one name per line,
   no empty line (an empty line matches everything). The names come from the
   design and the code, so they are never typed into a command. With no run, use
   the Grep tool for each name instead of the command below.
3. **Search where documents live.** `-F` takes each line of the file literally:

   ```bash
   rg -n -F -f '<run>/doc-terms.txt' -g 'docs/**' -g 'README*' -g '*openapi*' -g '*swagger*' -g '*schema*' -g '!docs/forge/**' -g '!.forge/**' -g '!node_modules/**' -g '!vendor/**' .
   ```

   Count the hits and the files, and say what you counted.
4. **Open each hit.** A hit in a document that a `to update:` line of section 8
   names is covered. A hit in any other document whose sentence becomes untrue is
   a document the design did not list: add a task for it (1.3, "Document tasks";
   its `Design rows:` line says `§8 Documents and API definitions to update`) and
   a `[decide]` line that names the document (`plan: Task <n>`), so that a person
   can drop the task at the gate. The checks of 3.1 list that task as an extra
   against section 8; the `[decide]` line explains it. A hit that stays true after
   the change needs no task: say in the report how many there were and why.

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
4. **Never touch a shared or production target, and never deploy, migrate or
   seed.** Do not send a message or make a request to a shared or production
   service either. Building, caches, and a test run on the repository's own
   throwaway or local test database are allowed (a test command that prepares its
   own test database is the repository's setup, not a migration you run). Before
   you run a command that opens a database, a queue or an outside service, read
   where its configuration points (the environment file, the test configuration).
   If it points at anything but a local or throwaway resource that the
   repository's own test setup uses, do not run it: the check is `cannot run here`,
   and the reason says which host it would have used.
5. **Write the result in the `Runnable here` cell.** `confirmed: <what you ran and
   what you saw>, <date>` (the date from `date`), or `cannot run here: <reason, and
   what preparation is missing>`. A check that cannot run stays in the plan, since
   it still says what must be true; it is never deleted and never marked
   confirmed. It also gets a gate line (`plan: Task <n> check <name>`): `[unverified]`
   when something is not there (a tool, a service, access, a seeded record),
   `[blocked]` when a permission check or a failing tool stopped your attempt.
   The check also goes into Review Focus (2.2).
6. **A check that already fails.** If a command fails on the current code for a
   reason that has nothing to do with this change (a test that fails on the
   default branch), write the command and what fails under `Fails before any
   change:` in Global Constraints, so that nobody blames the task, and a
   `[decide]` line (`plan: Global Constraints`). When the failure needs its own
   fix, add a `[follow-up]` line with a draft title.
7. **The test baseline.** First do sub-step 4: read what the test configuration
   points at (the database, a queue, an outside service). Run the repository's whole
   test command only when everything it opens is the repository's own local or
   throwaway resource, never against a shared or production target. Run it once, on
   the current code, before any task (the command that CI runs; one baseline for
   each such command when there are several). It can take long: start it and read
   the code while it runs. Write what it counted as the `Test baseline:` line of
   Global Constraints (the shape is in 2.1): the number of tests it ran (passed and
   failed), the number it skipped, the command and the date from `date`. Later,
   verify compares the count after the work with this number, so that a test that
   was deleted or skipped on the way shows. If it cannot run (sub-step 4 says so, a
   missing tool, a service that is not there), the line says `cannot run here: <reason, and
   what preparation is missing>` and gets a gate line (`plan: Global Constraints`),
   `[unverified]` or `[blocked]` as in sub-step 5. If tests already fail, sub-step 6
   applies too, and the count is what the runner reports.
