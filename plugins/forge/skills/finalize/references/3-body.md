# The PR body (Step 6, sub-step 2.3; refreshed in Step 7 after a stop)

Goal: a body that a reviewer can use without the conversation. It says what the PR
changes and for whom, what each row of the trace table became, which shared code it
touches, where it differs from the design (decisions that were made in a person's
place included), what it leaves alone, which links could not be opened, and it keeps an
empty place for `/forge:verify`'s result. It is built from the run's records, and from
the diff when there are none. Every statement in it comes from a file you read or a
command you ran in this call; what you could not look at is written as not checked.

Write every file of this step with the file tools (Write, Edit), never with `echo`,
`printf` or a here document: the text comes from an Issue, a trace, a design and a diff,
which other people wrote. Give the body to GitHub only with `--body-file`.

## 3.1 Find the inputs

Read them with the Read and Grep tools. Each may be missing; a missing one is said so
in the section it would have filled, never guessed.

- **The run's records**, in `<run>/`: `trace.md`, `gate.md`, `rulings.md`,
  `progress.md`, and `finalize/checks.md` (Step 1).
- **The Issue address**: the `- Issue:` line of `trace.md`. It is used only if it has
  the shape `https://github.com/<owner>/<repo>/issues/<digits>`, with nothing else in
  it. With no trace, use the Issue that Step 0 found (the argument, or the Issue
  that the PR already closes); with none, there is no Issue.
- With `<run>/local-docs.md`, the design and the plan are the paths on its `- Design:` and `- Plan:`
  lines. They are not in the repository, so the body does not link them or name their paths: it says in
  one line that the design was kept on the author's machine.
- **The design**, otherwise: the file under `docs/forge/specs/` (glob `*-design.md`) that has the
  line `- Issue: <address>`, the address written as it is in the trace and its `.`
  written `\.` in the pattern, so that `/issues/1` does not match `/issues/12`. More
  than one: take the one with the latest date in its name and say so in the report.
- **The plan**, otherwise: the file under `docs/forge/plans/` that has the line
  ``**Spec:** `<the design's path>` ``.
- **The diff**: what this branch adds to the base (`<default>` is from 2.1):

  ```bash
  git -c core.quotepath=false diff --name-status 'origin/<default>...HEAD'
  git diff --stat 'origin/<default>...HEAD'
  ```

## 3.2 The layout

The body is two parts, one after the other: the part this skill writes, between two
markers, and an empty pair that `/forge:verify` fills. The headings are fixed English
text (3.4 says what reads them); the text under them is in the conversation's
language.

```markdown
<!-- forge:finalize:start -->
## Summary
...
## Trace table
...
## Shared code touched
...
## Differences from the design
...
## Not touched by this PR
...
## Unopened links
...

Closes #<n>
<!-- forge:finalize:end -->

<!-- forge:verify:start -->
<!-- forge:verify:end -->
```

`<run>/finalize/pr-block.md` holds what lies between the two finalize markers (the
sections and the `Closes` line), without the markers. A section that does not apply keeps
its heading and says `not applicable: <reason>`: a missing section reads as "nobody looked".

## 3.3 Each section

**Summary.** What the PR changes and for whom, in your own words, in three to six lines
(the goal in the design's section 1, the Issue, the commits). Then these lines:

- `Issue:` the address, when there is one.
- `Local checks:` the one line of 1.6 of `references/1-checks.md` (what passed, what was
  not run, and why). A check that failed and was pushed anyway at the user's request is
  named here, with its failure.
- `Verified before the push:` from `evidence/<sha>/result.json` of the commit being pushed: how many
  entries passed, failed and could not be checked, on which targets (browser, simulator, emulator,
  device), and each failure and each unchecked entry by name. When Step 5 did not run, say that no
  screen was tried and why.
- `Status:` that the PR is a draft, and that it becomes ready for review only when everything was
  verified or a person accepts what was not.
- `Stopped:` only when this call ended in a stop after the PR existed (3.7): one line that
  says what stopped it and why, in the words of the `[blocked]` line or of the report.
  Without a stop the line is not there.

**Trace table.** With `trace.md`: one row for every row of its Trace table that is not
marked `withdrawn` in Notes, in the trace's order. Columns: `ID | Screen | State |
Action | Permission | Transition | Source | Built in`. The first seven are copied from the
trace. `Built in` is the task that builds the row: the `Task <n>` whose `Trace rows:`
line (in the plan, or in `progress.md`) names the ID, or `not found in the plan`. With no plan,
leave that column out. A `|` in a cell is written `\|`. Under the table, copy the trace's
line `States considered, no row:` (every such line), so that a state that was looked at and
has no row is visible. If the body would pass 60,000 bytes, drop `Source`, then
`Permission`, and say which column was dropped.

Without `trace.md` the heading stays, and under it: `No trace file for this change; a
summary of the diff instead.` Then the changed files grouped by directory, one line for each
group saying what changed in it (read the diff; the counts come from `--stat`, and the line
says that they are file counts). The trace file is local (`.forge/` is not committed), which is
why this section holds the table.

**Shared code touched (G1).** Do not say what the change reaches before you have searched.

1. Start from the trace's `Shared code touched` table (`Component | Used by | Covered by
   rows`), copied as it stands. A row `none found` means that the trace found none.
2. The trace was written before the code, so the diff can touch shared code that it did
   not list. For each changed source file (not a test, not a document) that is not a
   Component or in a `Used by` cell already, find out whether other code uses it, with the
   Grep tool: by the file's module path, and by the names of what the change added,
   removed or renamed (functions, classes, routes, translation keys; search again for
   names built from strings). Names from the diff, the Issue or the documents go to Grep
   as patterns, never into a shell command. A file that code outside the diff uses is shared:
   add a row `<component>` | `<each use as path:line>` | `not in trace`, and say what you
   searched for and how many results you counted.
3. For each shared component that the diff touches, say what the change does to it
   (changed how, or removed) and, for each use, whether it is covered: the `T-` rows of the
   trace, or a task's `Check scope:` in the plan, or `not covered`. A use that nothing covers
   is a gap: write a `[decide]` line in the chain (`finalize: shared <component>`), and say
   so in the cell.
4. If the diff is too large to search every file, search the deleted and renamed files
   first, then the files whose exported names changed, and list the rest under
   `Not searched:`. Never leave that out silently.
5. If no changed file is used outside the diff and the trace says `none found`, write
   `none found` and where you looked (how many changed source files you searched).

**Differences from the design (G9).** Where this PR does something other than what the
design says, or settles what the design left open. It includes every decision that was made
in a person's place and may be overturned at the gate.

1. Collect, from the records that exist:
   - the trace's `Provisional decisions` rows (`P-`): `Conflict`, `Chosen`,
     `Order rule applied`;
   - the plan's `Plan decisions` rows (`PL-`): `Question`, `Chosen`, `Over`, `Basis`,
     `Tasks`;
   - the rows of `rulings.md` (`R-`): `Decision`, `Reason`, `Task`;
   - the rows of the design's section 11 whose `Handled in` starts `out of scope:` (the trace
     rows the design does not build) and its `Withdrawn in the trace:` line;
   - the tasks of the plan that are withdrawn after they had a commit (`progress.md`
     has `withdrawn` and a commit that is not `none`);
   - every check of `<run>/finalize/checks.md` whose Result is `fail` and that was pushed
     anyway (alone, when the user chose that in 1.5 of `references/1-checks.md`): the
     check and its failing output in one line. In the chain nothing is pushed with a check
     failing, so there is none.
2. Check them against `gate.md`: each decision has a `[decide]` line. A `[decide]` line
   that none of the tables explains becomes an entry of its own, in the line's own words.
3. Compare the files. From the design's section 3: the files it names (with `(new)` after
   a file to be created) against the diff. A changed file that the design does not name, and
   a file that the design names that the diff does not hold, are each an entry. In the chain
   write one `[decide]` line (`finalize: design files`) that lists them.
4. Write one table: `ID | Decision | Instead of | Applied in | Status`. `ID` is the
   `P-`, `PL-` or `R-` ID, or `§3` for a file difference, or `§11` for an out-of-scope
   row, or `check` for a check that failed and was pushed anyway. `Instead of` is the
   conflicting value, the alternative it was chosen over, what the design says, or (for a
   `check` row) `every local check passing`. `Applied in` is the task or the file (for a
   `check` row, the command). `Status` is `provisional: a person may overturn it at the
   gate`, or `user decision <date>` when the record says a person answered (the date from
   the `date` command; a `check` row is always a user decision).
5. No design: `No design document was found for this change, so there is nothing to compare
   against.`, and still the rows of the trace, the plan and `rulings.md`, if they exist.
   Nothing differs: say what you compared (how many decisions, which sections, how many
   files), not just `none`.

**Not touched by this PR (G9).** What a reader might expect in this PR and does not find.

1. From the diff's file names, one row for each area, `Area | State | Detail`, with
   `State` `touched` (and the paths) or `not touched`. Match by path and name only and say
   so in one line under the table:
   - database migrations and schema files (`migrations/`, `migrate/`, `db/`, `*.sql`,
     `schema.*`, `*.prisma`);
   - API definitions (OpenAPI, Swagger, GraphQL schemas, `*.proto`);
   - configuration and environment examples;
   - CI and build files (`.github/`, `Dockerfile`, `Makefile`, build configuration);
   - infrastructure definitions (Terraform, CDK, CloudFormation, Kubernetes manifests);
   - dependency manifests and lock files;
   - the documents that the design's section 8 says to update (the `to update:` lines
     under `Documents and API definitions to update:`): each path, in the diff or not.
2. Under the table, what the design or the plan asks for that this PR does not do: the
   migration or data step of the design's section 8 that has no file in the diff, the
   `out of scope:` rows of section 11, the `to update:` documents that are not in the diff,
   the withdrawn tasks, and the `[follow-up]` lines of `gate.md`. For a migration that is
   needed and is not in this PR, say who applies it and when, as section 8 says.
3. With no design, the table of sub-step 1 is still written, and the rest says that
   there is no design to ask.

**Unopened links.** Every link that was not read in full. From the trace's Link inventory,
the rows whose `Opened` is `no` or `partial`: `Link | Opened | Why not opened | Where it was
found`, the last from the start of the `What was read` cell. Add the `[unopened]` lines of
`gate.md` that no row explains. With no trace: `No trace file, so there is no inventory of
links to compare with.` All opened: `All links were opened (<how many>).` A link you could not
open is never written as "nothing there".

**Closes.** When there is an Issue (3.1) in the checkout's own repository (the owner and
repo of the address equal the run's, ignoring case), the last line of the block is
`Closes #<n>`, with the digits of the Issue address. An Issue of another repository gets
`Related: <address>` instead: this PR does not close it. No Issue: no line.

## 3.4 The literals that other skills read

These stay exactly as written, in every language. Each is read by the skill named, and
by nothing else:

| Literal | Read by |
|---|---|
| `<!-- forge:finalize:start -->` and `<!-- forge:finalize:end -->` | `/forge:finalize` itself, on a later call: it finds the part it owns by the pair and replaces only what lies between (3.6) |
| `<!-- forge:verify:start -->` and `<!-- forge:verify:end -->` | `/forge:verify` (the `splice` command of its tools puts the verification section between them and finds it again), `/forge:review-pr` (it finds the section by the pair and reads the verified commit inside) and `/forge:retro` (a body with the pair was made by forge); defined by `verify-tools.mjs`, repeated here so that finalize writes the pair exactly. Finalize writes the pair empty and empties it again when it pushes |
| `## Summary` | `/forge:review-pr` (the purpose and the scope of the PR) |
| `## Trace table` | `/forge:retro` (how many rows) |
| `## Shared code touched` | `/forge:retro` |
| `## Differences from the design` | `/forge:retro` (how many were made and how many the gate overturned) |
| `provisional` and `user decision`, as the first words of a `Status` cell (3.3; the rest of the cell is in the conversation's language) | `/forge:retro` (it counts the rows by them) |
| `## Not touched by this PR` | `/forge:retro` (whether the section is there) |
| `## Unopened links` | `/forge:review-pr`, `/forge:retro`, and `/forge:develop` after the gate (it keeps the links that stayed unopened) |
| `Closes #<n>` | GitHub (it closes the Issue when the PR is integrated) and `/forge:review-pr` (the PR's close conditions) |

The text around them (the table cells, the sentences) is in the conversation's language.

## 3.5 Limits on the text

- No password, key, token, secret value or value of an environment variable, and no name
  that a person gave a device. A finding about a secret names the file and the line only.
- The body stays under 60,000 bytes (GitHub refuses 65,536 characters). Check with
  `wc -c` (3.6). If it is over, shorten the trace table as 3.3 says, then the lists.
- A figure in it says what it counted and how.

## 3.6 Write the file, and give it to GitHub

**A new PR.** Write `<run>/finalize/pr-body.md` with the file tools: the start marker, the
content of `pr-block.md`, the end marker, a blank line, then the empty verify pair (the two
verify markers on two lines, nothing between). Check that each of the four markers is in it
once, and that it is under 60,000 bytes (`wc -c '<run>/finalize/pr-body.md'`). Step 2.5 creates the PR from it.

**An existing PR.** Update only the part this skill owns, and leave the rest of the body as it is
(a person may have written above or below it).

1. Save the body as it is now, byte for byte. `--template` prints it exactly (`-q .body`
   adds a newline, so the body would grow at every run):

   ```bash
   gh pr view <n> -R '<owner>/<repo>' --json body --template '{{.body}}' > '<run>/finalize/pr-body.before.md'
   ```

   If this fails (a non-zero exit), **stop** (see "How a stop ends" in `SKILL.md`): the file may
   be empty or partial, and building from it could replace the whole body. Leave the body
   alone. In the chain write a `[blocked]` line (`finalize: Step 6`: the PR body could not be
   read); alone, say so.
2. Count the markers in it (each command prints a number):

   ```bash
   grep -c -F -- '<!-- forge:finalize:start -->' '<run>/finalize/pr-body.before.md'
   grep -c -F -- '<!-- forge:finalize:end -->' '<run>/finalize/pr-body.before.md'
   grep -c -F -- '<!-- forge:verify:start -->' '<run>/finalize/pr-body.before.md'
   grep -c -F -- '<!-- forge:verify:end -->' '<run>/finalize/pr-body.before.md'
   ```

   Each pair must be 0 and 0, or 1 and 1, with the start before the end. Anything else (a
   marker without its partner, a pair twice): leave the body alone and **stop**. Alone, say
   what is wrong. In the chain write a `[blocked]` line (`finalize: Step 6`).
3. Write, once, the program that swaps what lies between two marker lines. Write it to
   `<run>/finalize/swap.awk` with the file tools (its text is fixed; the file exists
   so that no command has to carry it), and make an empty file `<run>/finalize/empty.md`
   with the file tools too:

   ```awk
   # swap.awk: copy the input, but put the lines of `blockfile` between the line
   # `start` and the line `end`, and drop what was between them. Variables, from
   # the command line: start, end, blockfile.
   { line = $0; sub(/\r$/, "", line) }
   skip && line == end { skip = 0; next }
   skip { next }
   line == start {
     print start
     while ((getline b < blockfile) > 0) print b
     close(blockfile)
     print end
     skip = 1
     next
   }
   { print }
   ```

4. Build the new body in two or three small steps, each to its own file. The marker
   texts are fixed; the files hold the only variable text.

   - **The finalize part.** If the count in step 2 was 1 and 1:

     ```bash
     [ -f '<run>/finalize/pr-block.md' ] && awk -v start='<!-- forge:finalize:start -->' -v end='<!-- forge:finalize:end -->' -v blockfile='<run>/finalize/pr-block.md' -f '<run>/finalize/swap.awk' '<run>/finalize/pr-body.before.md' > '<run>/finalize/pr-body.step1.md'
     ```

     If it was 0 and 0, keep what is there and add the part after it:

     ```bash
     { cat '<run>/finalize/pr-body.before.md'; printf '\n\n<!-- forge:finalize:start -->\n'; cat '<run>/finalize/pr-block.md'; printf '<!-- forge:finalize:end -->\n'; } > '<run>/finalize/pr-body.step1.md'
     ```

   - **The verify pair.** If there was none (0 and 0 in step 2), add an empty one:

     ```bash
     { cat '<run>/finalize/pr-body.step1.md'; printf '\n<!-- forge:verify:start -->\n<!-- forge:verify:end -->\n'; } > '<run>/finalize/pr-body.md'
     ```

     If there was one and this call has pushed commits (the section describes a commit that is no
     longer the PR head), empty it:

     ```bash
     awk -v start='<!-- forge:verify:start -->' -v end='<!-- forge:verify:end -->' -v blockfile='<run>/finalize/empty.md' -f '<run>/finalize/swap.awk' '<run>/finalize/pr-body.step1.md' > '<run>/finalize/pr-body.md'
     ```

     If there was one and nothing was pushed, leave it as it is: copy `pr-body.step1.md` to
     `pr-body.md`.
5. Check the result: each of the four markers is in `pr-body.md` once (the `grep -c` commands
   of step 2, on the new file), `wc -c` says under 60,000, and the Read tool shows that the text
   above the finalize start marker and below the verify end marker is what it was. If not, do
   not give it to GitHub: **stop**, with a `[blocked]` line in the chain (`finalize: Step 6`),
   and in either case say what was wrong.
6. Give it to GitHub from the file (`gh pr edit` of 2.5), then read the body back into
   `<run>/finalize/pr-body.after.md` as in step 1 and check that each marker is there once.

## 3.7 Refresh after a stop

Step 7.1 comes here when a PR exists and this call is ending in a stop: the body must not read as
if the run had finished. (Without a stop there is nothing to refresh: the body was written after the
last fix, just before the push.) The commits of this call may not be on the PR then; the body
describes what is on GitHub, so do not describe a commit that was not pushed. Leave the verify
section as it is when nothing was pushed: it still describes the PR head.

When the call is ending in a stop, `pr-block.md` is rewritten in any case, with the
`Stopped:` line of 3.3 in the Summary. A body update that is itself what stopped (3.6, steps
1, 2 and 5) is not tried again here.
