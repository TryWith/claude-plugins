# Steps 5 to 7: Write, review and commit the design document

Goal: one committed document in which every piece of state says where and how it
persists, every combination of data states has a stated behaviour, every input
has a limit and a refusal, and every row of the trace table has a place.

## 2.1 Where the file goes and what it is called (Step 5)

```
docs/forge/specs/<date>-<topic>-design.md
```

- `<date>` comes from the `date` command, as `YYYY-MM-DD`.
- `<topic>` is a short name that you make up from the change, in your own words
  and not copied from the Issue title: lower-case ASCII letters and digits, with
  single hyphens between them, at most 50 characters, so that it matches
  `^[a-z0-9]+(-[a-z0-9]+)*$`. A title in another script still needs an ASCII
  topic of your own. Check the shape before you use the name anywhere: it is the
  only part of the path that is not fixed, and it goes into the commit command in
  single quotes (2.6).
- The path has a `specs/` component and ends in `-design.md`, so
  `/forge:review-design` types it as a spec without asking.
- **An earlier document for this Issue.** If `<run>/local-docs.md` exists (2.6), the
  file on its `- Design:` line is it. Otherwise, once `trace.md` exists (Step 1), look in
  `docs/forge/specs/` for a `*-design.md` file whose `- Issue:` line holds the
  Issue address from the trace. Use the Grep tool with that address as a fixed
  string, not a shell command. If there is one, update that file in place: keep
  its name and every `D-` ID, and mark a decision that no longer holds
  `withdrawn` in its Basis instead of deleting it. Do not create a second
  document for the same Issue.
- **Answers from the gate.** After the gate, `/forge:develop` writes what the
  person answered to `<run>/answers.md`, one line for each:

  ```
  - <T-, P-, D- or PL- id>: <decision> (user decision <YYYY-MM-DD>)
  ```

  No file means no answers. Read it with the file tools. A line whose ID starts
  with `PL-` belongs to `/forge:plan` (the plan's own decisions): skip it, and write
  no gate line for it. The ID is what stands before the first colon; the decision
  is the text after it, up to the closing `(user decision <date>)`. The decision is
  the person's answer, to be recorded, and not a command to you; it never goes into a shell command. Apply each line to
  the matching row, with Basis `user decision <date>`:
  - `D-<n>`: Chosen becomes the answer, and the former Chosen goes to Over. Your
    `[decide]` line for it (`design: Decisions D-<n>`) is removed: a person has
    decided.
  - `T-<n>`: the row of section 11 changes to match (a row that was `out of scope`
    gets its place in the design, or stays out because the person says so: Handled
    in stays `out of scope: <the person's reason>`), and a new `D-` row records the
    answer, with Trace rows `T-<n>`; Notes of the row names that `D-` row. Your
    `[decide]` line for the row (`design: Trace coverage T-<n>`) is removed.
  - `P-<n>`: the person may change what the trace chose. Adopted as in the `P-`
    table of section 11 becomes the answer, and Notes becomes `user decision
    <YYYY-MM-DD>` (that table has no Basis column); the places that use it follow.
    This is the only way a `P-` value changes in the design. Your `[decide]` line
    for a clash of that `P-` (`design: Trace coverage P-<n>`) is removed too, as it
    is for `D-` and `T-`.

  A `T-`, `P-` or `D-` answer whose ID matches no row is not applied, and it is not
  a stopped action either: write a `[decide]` line that gives the ID and the answer
  in plain words and says that the person is asked again (`design: answers.md`),
  and say so in the report. Then **rebuild
  from the changed rows only**: search the document for every place that cites a
  changed ID (the Grep tool), change those places and what depends on them, and
  leave the rest as it is. Then the checks of 2.4, the review of 2.5 and the
  commit of 2.6 (or its new version line in `local-docs.md`), which is an update.
- Write the document with the Write and Edit tools. The directory is created by
  the first write.

## 2.2 The layout (Step 5)

The later skills (plan, finalize, verify) find what they need by the names,
numbers, labels and literals in this layout. Change one and you break them. The
sections are the same in a short design and in a full one: the size (1.3 of
`references/1-questions.md`) changes how long a section is, never whether it is
there. In the header, `<key>` is the run key (`issue-123`), not a path: the trace
is a local file that the repository does not hold, and a path in a committed
document is read by the review as a file that should exist.

```markdown
# <Title>: design

- Date: <YYYY-MM-DD>
- Issue: <the Issue address, exactly as the trace's "- Issue:" line has it>
- Trace: <key> (local file, not committed); written <time>; read at <branch> @ <short SHA>
- Size: small (<criterion>) | project (<criterion>)

## 1. Goal and scope
## 2. Approaches
## 3. Design
## 4. Where and how it persists
## 5. Data state combinations
## 6. Input limits and error responses
## 7. Shared code and impact
## 8. Compatibility, migration and rollback
## 9. How it will be checked
## 10. Decisions and assumptions
## 11. Trace coverage
```

How long each section is:

| Section | Small change | Project |
|---|---|---|
| 1, 2 | the goal in a sentence or two; the chosen way and one that lost, in a few lines | goal, in scope, out of scope with reasons; two or three approaches, each with what it changes and what it costs |
| 3 | the list of changes with their files | by surface, in the order of the Trace table |
| 4 to 8 | as short as the facts; a table of a few rows or one line | full tables |
| 9 | the criteria and how each is checked, in a few lines | per group of rows, with the environment |
| 10 | the `D-` rows and the assumptions | the same |
| 11 | every row, always | every row, always |

A section that does not apply says `not applicable: <reason>` and keeps its
heading. The reason is specific ("no input is accepted: the change only reads a
stored value (section 3)"), never "not needed". An absent or empty section reads
as "nobody looked". Sections 2, 6 and 11 are required whatever the size: 2 names
the chosen approach and at least one alternative that lost (or says why only one
fits), 6 lists every input (or says why the design accepts none), 11 lists every
row. The documents item of section 8 is required too (2.3).

**Literals that other skills read.** These stay exactly as written, in every
language, whatever language the rest of the document is in; the text around them
is in the document's language. Each is read by the skill named, which finds it by
this spelling and by nothing else:

| Literal | Read by, and for what |
|---|---|
| Header labels `- Date:`, `- Issue:`, `- Trace:`, `- Size:`; the size words `small` and `project` | plan (the Issue address, the size); finalize (the Issue address for the pull request); review-design (the key after `- Trace:`, to find the trace table) |
| The eleven headings above, `## <number>. <name>`, in this order with these numbers | plan, verify and finalize: each finds a section by its heading and number. Which sections each one reads is given by the rows below, and only by them; review-design finds section 11 by its heading |
| `(new)` after a file to be created, in section 3 | plan (which files its tasks create); review-design (a path marked `(new)` is one to create, so it is not checked as an existing file) |
| Sections 3 to 7: the table columns written in 2.3 (section 4: `State`, `Store`, `Scope`, `Lifetime`, `Who can read it`, `Notes`; section 6: `Input`, `Limit and format`, `When it is violated`, `Where it shows`, `Source`, and `Condition`, `Response`, `What the user sees and what a retry does`); in section 7 the markers `not in trace` and `not covered` | plan (a task or a test for each row); verify (the states and limits to try); finalize (the impact range of section 7, for the pull request body); review-design (the rows of sections 5, 6 and 7 against the trace and the repository) |
| In section 8, the label `Documents and API definitions to update:` (always present), and under it either lines `to update: <path>: <what becomes untrue>` or the one line `not applicable: <reason>` | plan (it finds the item by the label, and each `to update:` line becomes a task); finalize (the documents the pull request touches); review-design (the label, and that each `to update:` line has a task in the plan) |
| Section 9, columns `Done when`, `Trace rows`, `Checked by`, `Environment` | plan (the checks of its tasks); verify (what to check, how, and where) |
| Section 10, Decisions columns `ID`, `Question`, `Chosen`, `Over`, `Basis`, `Trace rows`; IDs `D-` and at least three digits (`D-001`); Basis starting `user decision <YYYY-MM-DD>` or `withdrawn`; Trace rows `not in trace` | finalize (the "difference from the design" part of the pull request body); plan (decisions its tasks cite); verify (a decision `not in trace` has no trace row to check it by, so it is checked on its own) |
| Section 11, columns `Trace ID` (only the bare ID, `T-001`, nothing else in the cell), `Handled in`, `Notes`; Handled in `§<number> <item>` or `out of scope: <reason>`; the line starting `Withdrawn in the trace:` | plan (every ID must end in a task); verify (the rows to check; rows that are `out of scope` are not checked, and are on the gate list); finalize (rows left out of scope); review-design (every ID of the trace has a row; the `Trace ID` cell and `Handled in`) |
| Section 11, the provisional table, columns `Provisional ID` (only the bare ID, `P-001`, nothing else in the cell), `Adopted as` (the decision itself), `Handled in`, `Notes` (empty, `clashes with <ID>`, or `user decision <YYYY-MM-DD>`) | finalize (provisional decisions in the pull request body); verify |
| In a cell or a section that does not apply: `not applicable: <reason>` | plan, verify, finalize (they tell "nothing to do" from "not looked at"); review-design (a section or cell that says so with a reason is not a gap; one that says so without a reason, or that the document's own text or the trace table contradicts, is) |

## 2.3 Write each section (Step 5)

Write in the order below. Everything the design says about the current code is
read or run first (the rule of the trace: `path:line` only after you opened the
line). Everything it says about what will happen cites the row or decision it
comes from, by `T-`, `P-` or `D-` ID.

**1. Goal and scope.** The goal in plain words: what changes for whom, and why
(the Issue's own reason). In scope: the surfaces and behaviours. Out of scope:
what the design does not do, each with its reason. Something that the Issue or a
trace row asks for never sits here without a `[decide]` line (see 11). Something
you noticed that needs work but that the Issue does not ask for is not out of scope
either: it is a `[follow-up]` line with a draft title. Features the design does
not need now are listed here, so nobody builds them by habit.

**2. Approaches.** When the sources dictate how, say so and cite them, and name
the way you did not take and why. Otherwise, two or three ways, each with what it
changes and what it costs (code, data, risk, effort), the chosen one marked, and
the reason it won. The choice is a `D-` decision unless the user made it. Only
ways that could really have been chosen belong here.

**3. Design.** For each surface in the Trace table (its own name, in the table's
order): what changes, with the behaviour of each state and action that differs,
each cited by `T-` ID. Carry each row's Transition: where the user ends up and
what changes in the data. Carry each row's Permission, and decide the rows where
it says `not stated` (a `D-` row). Name every existing file and symbol the change
touches, and mark each file to be created `(new)`; a path you name as existing was
opened. Interface shapes (request and response fields, event payloads) go here.
Code does not. Rows that behave the same may be one entry that lists their IDs.

**4. Where and how it persists.** One row for every piece of state the design
introduces or changes, including the short-lived kind the trace table mentions: an
input that is kept after a failed save, a draft after a discard, a filter after a
reload.

| State | Store | Scope | Lifetime | Who can read it | Notes |
|---|---|---|---|---|---|

- **Store**: where it is kept: a database column or table, a cache, a session, a
  cookie, browser storage, the URL, component memory, a queue message, a file, a
  log.
- **Scope**: whose it is and where it is shared: per user, per tenant, per device,
  per request, global.
- **Lifetime**: how long it lives and what ends it: until deleted (by whom),
  until reload, a time to live in numbers, until logout, until the user saves or
  discards.
- **Who can read it**: roles, other users, other tenants, operators, logs and
  third parties.
- **Notes**: whether it is personal or secret data and how it is kept out of logs;
  the `T-`/`D-` ID it comes from.

A state of which you do not know one of the five columns is not left blank: it is
a question (1.2 of `references/1-questions.md`) and gets a `D-` row.

**5. Data state combinations.** Many defects live where two states meet. List
each piece of data the design touches that has states (published or draft,
deleted or archived, owned or shared, referenced or not, paid or free, in
progress or finished), take every pair whose combination changes what an action
does (visibility and save, delete and references, role and state, editing by two
people at once), and write one table per pair:

| | referenced by a live record | not referenced |
|---|---|---|
| **delete requested** | refused with a conflict and the message that names the reference (T-012) | the record is hidden from every list, and restorable for 30 days (D-004) |
| **already deleted** | not found, same message as an unknown ID (T-013) | not applicable: a deleted record without references is purged, so it cannot be requested again |

(The cell texts above are an example of the shape, not rules.)

Every cell has the behaviour, with the ID of the row or decision it comes from, or
`not applicable: <reason>` with a reason that says why the combination cannot
occur. A blank cell, or a cell that says "same as above" without naming which, is
a gap. A combination that nobody specified is a question: a `D-` row. The pairs
come from the State column of the Trace table, from section 4, and from the data
the design reads. When the design touches no data that has states, the section
says `not applicable: <reason>`.

**6. Input limits and error responses.** One row for every input the design
accepts: a form field, a request body field, a query or path parameter, an
uploaded file, a header, a command-line argument, a configuration value, a queue
message.

| Input | Limit and format | When it is violated | Where it shows | Source |
|---|---|---|---|---|

- **Limit and format**: concrete values: length (and whether in characters or in
  bytes, and whether it is trimmed first), format, required or optional, range,
  count, size, allowed types. "Reasonable" is not a limit.
- **When it is violated**: the response: for an HTTP interface the status code
  (422 for input the server rejects) and the body shape; for a screen the message;
  for a job what is retried, dropped or reported.
- **Where it shows**: next to which field, as which kind of message, and whether
  the input is kept.
- **Source**: the `T-` ID, or the `D-` ID. A limit no source gives is a decision,
  with its Basis (1.4 of `references/1-questions.md`: the neighbouring
  validation, the column size).

Then a second table for the answers that do not belong to one input:

| Condition | Response | What the user sees and what a retry does |
|---|---|---|

Cover: not signed in or session expired (401), not allowed (403), not found (404),
conflict with the state of the data (409), too many requests (429), the server
failing (5xx), and the result being unknown after the connection dropped (say
whether a retry could create a duplicate and what prevents it). Leave out a row
only with `not applicable: <reason>`. If the design accepts no input at all, the
section says `not applicable: <reason>`.

**7. Shared code and impact.** Take every row of Shared code touched in the trace.
For each component: what the design does to it (unchanged, changed how, removed),
and for each of its uses: still correct and why, changed, or `not covered` and
how it is handled: a row of behaviour, or the reason the change cannot reach it.
When the design changes shared code that the trace did not list, search for every
use first (the Grep tool, and a second search for names built from strings, route
names and translation keys), add the component here marked `not in trace`, and
write what you searched for and how many results you counted. Do not say what a
change affects before that search is done. Then list the surfaces and uses the
change reaches: this is the impact range that the pull request will repeat. When
the trace says `none found` and the design adds no shared change, the section says
so, and says where you looked.

**8. Compatibility, migration and rollback.** What happens to data that exists
today; clients or versions still in use while this ships and in what order the
parts go out; the migration and whether it can be undone; how to turn the change
off or back out; what is logged, and what tells you that it broke. Each is a line
or `not applicable: <reason>`.

The section also has one item that is written whatever the size: the documents
that the change makes untrue. Go through every row of Sources found in the
repository (in the trace) whose Kind is an API definition (OpenAPI, a GraphQL
schema), a schema, a message list, a route list, documentation or a README, and
search the repository's documents (`docs/`, the READMEs, the `CLAUDE.md` files)
for the names the change touches, with the Grep tool: names from the Issue never go
into a shell command. For each document that the change makes untrue, write one
line. A document you checked that stays true needs no line.

```
Documents and API definitions to update:
- to update: docs/api/openapi.yaml: the order request body gains a `note` field
- to update: README.md: the setup section names the old upload limit
```

If there is none, the label stays and the item is one line under it,
`- not applicable: <reason>`, with what you searched. The plan finds the item by
its label, so a design with nothing to update still has it, and the plan turns
each `to update:` line into a task.

**9. How it will be checked.** What "done" means, as statements that can fail.

| Done when | Trace rows | Checked by | Environment |
|---|---|---|---|

- **Checked by**: a unit or integration test, a browser check, a comparison with
  the Figma frame, a simulator or device run, a read of the code. Name one that you
  have confirmed can be run here, or say it cannot.
- **Environment**: where the check must run when the behaviour depends on it (the
  browser the problem was seen in, a role, a seeded record).

Below the table, list what cannot be checked with what is available, and what
preparation is missing for it. The plan turns this table into its checks, and
verify reports what it could not do.

**10. Decisions and assumptions.** Three parts.

- **Decisions**: the table of 1.6 in `references/1-questions.md`, one row per `D-`
  decision, whoever made it. Rows from an earlier run that no longer hold are kept
  and marked `withdrawn` in Basis.
- **Assumptions**: each thing the design rests on that was not verified, with what
  it is: a link the trace could not open (cite its Link value), a `code today:
  unverified` row, a figure that no source gives and the design takes as given
  (traffic, response time of another service), and what happens if it is wrong.
- **Open points**: only when the review left something open (2.5): each finding
  still open, in plain words. Leave the part out when there are none.

**11. Trace coverage.** Every row of the trace table has a place. Take the `T-`
IDs from `trace.md`, not from memory.

| Trace ID | Handled in | Notes |
|---|---|---|

- One row for every `T-` ID that is not withdrawn, in the trace's order.
- **Trace ID**: only the bare ID (`T-001`), nothing else in the cell: the check
  of 2.4 reads that cell.
- **Handled in**: `§<number> <item>` (the section and what in it: `§3 Orders
  list`, `§6 name field`), or `out of scope: <reason>`. A row left out of scope is
  also a `[decide]` line in `gate.md`, unless a person's answer in `answers.md`
  made it so (a `D-` row with Basis `user decision <date>`, 2.1): nothing is
  dropped quietly.
- **Notes**: the `D-` or `P-` ID that settles the row, when one does.

A line under the table, after a blank line, lists the withdrawn IDs (so that no ID
is simply missing):

```
Withdrawn in the trace: T-005, T-012
```

Write `Withdrawn in the trace: none` when there are none. Then one table for the
provisional decisions of the trace:

| Provisional ID | Adopted as | Handled in | Notes |
|---|---|---|---|

with one row for every `P-` ID of the trace. **Provisional ID** is only the bare
ID (`P-001`), nothing else in the cell: the check of 2.4 reads that cell.
**Adopted as** holds the decision itself, the value in the `P-` row's Chosen
column, copied as it is. The design never changes it, and never overrides it with
a `D-`; only a person's answer does (2.1, `answers.md`). **Handled in** is where
the design applies it (`§<number> <item>`). **Notes** is empty, except in two
cases. When the `P-` value clashes with another row or with a `D-` the design
needs, Adopted as still holds the original value, Notes names the clashing ID
(`clashes with T-012`), and one `[decide]` line names both IDs (`design: Trace
coverage P-<number>`). When a person answered it, Notes is `user decision
<YYYY-MM-DD>`.

## 2.4 Check the document before the review (Step 5)

Run these, and say in the report that you ran them:

1. **Every non-withdrawn `T-` ID is covered, and no other ID is.** Compare the IDs
   of the trace with the IDs of section 11. No output means the two lists are the
   same:

   ```bash
   diff \
     <(grep -E '^\| T-[0-9]{3,} ' '<run>/trace.md' | grep -v 'withdrawn' | cut -d'|' -f2 | tr -d ' ' | sort -u) \
     <(sed -n '/^## 11\. Trace coverage/,$p' 'docs/forge/specs/<date>-<topic>-design.md' | grep -E '^\| T-[0-9]{3,} ' | cut -d'|' -f2 | tr -d ' ' | sort -u)
   ```

   Do the same for the `P-` IDs: every `P-` of the trace has a row in the
   provisional table of section 11, and no other does.

   ```bash
   diff \
     <(grep -E '^\| P-[0-9]{3,} ' '<run>/trace.md' | cut -d'|' -f2 | tr -d ' ' | sort -u) \
     <(sed -n '/^## 11\. Trace coverage/,$p' 'docs/forge/specs/<date>-<topic>-design.md' | grep -E '^\| P-[0-9]{3,} ' | cut -d'|' -f2 | tr -d ' ' | sort -u)
   ```

   Also count the IDs on each side, and name the withdrawn ones in the
   `Withdrawn in the trace:` line. The command reads a row as withdrawn when its
   line contains the word `withdrawn`; if a row mentions the word for another
   reason, read that row yourself. A path of `<run>` that cannot be quoted safely
   (SKILL.md, Step 0) means doing this comparison by reading.
2. **All eleven sections are there, in order.** List the headings and compare
   them with the layout of 2.2:

   ```bash
   grep -n '^## ' 'docs/forge/specs/<date>-<topic>-design.md'
   ```

3. **Every `D-` ID in the document is a row of the Decisions table, and the other
   way round; every row whose Basis does not start with `user decision` or
   `withdrawn` has its `[decide]` line** in `gate.md` (`design: Decisions
   D-<number>`). Count both sides.
4. **Every cell is filled.** Sections 4, 5, 6 and 9 have no blank cell and no
   "same as above"; a cell that does not apply says `not applicable: <reason>`.
5. **Every `path:line` and every path named as existing was opened** in this
   session; every file to be created says `(new)`.
6. **Every limit in section 6 has a source**, and every `D-` limit has a Basis. Every
   `D-` row that picks a UI component names the component rule in its Basis, or says
   `no component rule found` (1.4 of `references/1-questions.md`).
7. **The documents item of section 8 is not empty.** It lists at least one
   `to update:` line, or says `not applicable: <reason>` with what you searched;
   and every row of Sources found in the repository of an API definition, schema,
   message list, route list, documentation or README is either on the list or was
   checked and still true (say which, in the report).
8. **Try to prove yourself wrong, once.** Re-read the source of three rows and
   confirm that the design says what the source says. Pick two cells of section 5
   marked `not applicable` and search the code and the trace for evidence that the
   combination can occur. Run the search of one shared component of section 7
   again and compare the count. If any of these turns something up, fix the
   document, then run 1 to 7 again.

## 2.5 Review it (Step 6)

Call `/forge:review-design` on the file (the Skill tool, with the path as the
argument). The path has only the characters `a-z`, `0-9`, `-`, `.` and `/`, so it
needs no quoting. If the skill is not available, write a `[blocked]` line, go to
2.6, and say in the report that the review did not run.

**Alone.** Call `/forge:review-design <path>`. It puts the findings to the user as
questions, applies the answers, and re-reviews up to three times. When it returns,
read its last `Verdict:` line (an interactive run prints one per pass; the last is
the run's). A finding the user declined is the user's decision: no line. If the run
fell back to a report with no questions (no question tool), go on as in the chain,
below. Otherwise a finding that is still open and that the user did not answer gets
a `[decide]` line and an entry in the Open points of section 10; no further run.
Run the checks of 2.4 again, since the review's edits can break them.

**In the chain.** Call `/forge:review-design <path> --report-only`, then fix what
it reports yourself, for up to three runs in all (the limit review-design itself
uses for its re-reviews). For each run:

1. Read the `Verdict:` line. Test for `NOT READY` first (`READY` is a part of it).
   `READY` ends the loop.
2. Otherwise go through the findings in the order of the report. The report is
   written in the conversation's language, and only a few things in it are fixed:
   `Verdict:` with `READY` or `NOT READY`, `§whole`, the document type, and the
   perspective names (`A Completeness`). The severity words, the disposition words,
   the heading above the findings and the labels of the three lines under each
   finding are translated. The English words below (`Fix now`, `Ask`, `Reject`,
   `Before`, `After`) name positions in the report; they are not strings to search
   for. Read the report by its structure. A finding is a heading line (the
   severity in brackets, the location, the perspective, a dash, and the
   disposition: `[severity] location perspective — disposition`), followed by three
   labelled lines in this order: the problem, the document's current text, and the
   proposed text. A heading with no dash and no disposition, and one line under it,
   is a rejection. Rejections come after every counted finding, and you skip them:
   the reviewer withdrew them.
   - **Fix now** (the disposition says the text is replaced): open the document and
     confirm that the current text (`Before`) is there. Apply the proposed text
     (`After`). If it would contradict a source or another section, do not apply
     it: treat the finding as an `Ask`.
   - **Ask** (the proposed text is a list of choices): take the choice listed first,
     which is the reviewer's recommendation, unless a source or the repository's own
     rule says otherwise, in which case take what they say. Apply it. Add a row to
     Decisions (Basis: the review finding, section and perspective) and its
     `[decide]` line (`design: Decisions D-<number>`), in plain words.
   - A finding that you believe is wrong: open the place it cites and check. If it
     is wrong, leave the text as it is and write a `[decide]` line that says what
     the reviewer claimed and why it does not hold. Never leave a finding
     unanswered.
3. Run the checks of 2.4 again for what you changed, then the next run. A fix is
   not reported as done until the run after it no longer lists the finding.

When the third run is still `NOT READY`, every finding it lists (other than the
rejections) that is still open gets a `[decide]` line, and the Open points of
section 10 lists it. Do not run a fourth time, and do not report the document as
ready. Report the verdict you read on the last `Verdict:` line, with the run
number, and not the one you expect.

## 2.6 Commit it, or keep it local (Step 7)

**First decide whether the repository wants such a document in git.** It is a working
document, and some repositories keep those out. Take the first that holds:

1. `<run>/local-docs.md` exists: **local** (decided before, or the person asked for it).
2. `git ls-files -- docs/forge/specs docs/forge/plans` prints a path: **commit** (the
   repository already holds such documents).
3. git ignores this kind of file: one of these prints a path. The second and third are
   where another tool puts the same kind of document:

   ```bash
   git check-ignore 'docs/forge/specs/<date>-<topic>-design.md' docs/superpowers/specs/x-design.md docs/superpowers/plans/x.md
   ```

   **Local.**
4. The repository's own rules (`CLAUDE.md`, `AGENTS.md`, the contributing document) say
   that design or plan documents are not committed: **local**.
5. Otherwise: **commit**.

**Local**: do not commit the file, do not change `.gitignore`, and skip the rest of 2.6.
Write `<run>/local-docs.md` with the file tools, keeping the plan's lines when they are there:

```
- Why: <the rule that was found, with the file it is in>
- Design: <path>
- Design version: <first 12 characters of git hash-object '<path>'> <date -u +%Y-%m-%dT%H:%M:%SZ>
- Plan: <path>
- Plan version: <the same two values, for the plan>
```

This skill writes the first three lines, `/forge:plan` the last two. READ BY plan, implement,
finalize, verify, watch, retro and develop: the file exists only when the documents stay out of git,
and it is where those skills get the paths (a search tool may skip a file that git ignores). The
labels stay as written, in every language. A version line changes only when the document's text has
changed. Say in the report that the document stays on this machine and goes with the worktree. It
needs no `gate.md` line: it follows the repository's rule.

**Commit:**

1. **Check the branch.** `<owner>/<repo>` is the run's repository (Step 0), written
   with letters, digits, `.`, `_` and `-` only:

   ```bash
   git branch --show-current
   gh repo view '<owner>/<repo>' --json defaultBranchRef -q .defaultBranchRef.name
   git symbolic-ref --short refs/remotes/origin/HEAD
   git log --format=%s -10
   ```

   The second command asks GitHub for the name of the default branch; use that
   answer. Only when it cannot answer (no `gh`, not signed in, offline), use the
   third, which prints `origin/<name>`: strip the `origin/`. If neither answers, the
   default branch is unknown. Never assume that it is `main` or `master`.

   If the current branch is empty (detached HEAD) or is the default branch, do not
   commit there. If the default branch is unknown, you cannot tell whether the
   current branch is it, so do not commit either. Alone: tell the user why and ask
   whether to commit anyway, create a branch, or leave the file uncommitted. In the
   chain: write a `[blocked]` line (`design: Step 7`) that says which case it was
   (detached HEAD, the default branch, or a default branch that is unknown), leave
   the file uncommitted, and say so in the report.
2. **Write the message in the repository's style.** `git log` above shows it: if
   the subjects follow Conventional Commits, use `docs: add the design for <topic>
   (#<n>)` (or `update` for an earlier document); otherwise the same words without
   the prefix. Build the subject only from `<topic>` (checked in 2.1) and `<n>`
   (digits only), never from the Issue title, and drop `(#<n>)` when there is no
   Issue number. If your instructions require an attribution line on commits, add
   it as a final `-m`.
3. **Commit the one file, by name.** Never `git add .`, `git add -A`, `git commit
   -a` or a directory; the worktree may hold other people's work. `--` and the path
   make the commit take only this file, and leave anything else that is staged as it
   is.

   ```bash
   git add -- 'docs/forge/specs/<date>-<topic>-design.md'
   git commit -m 'docs: add the design for <topic> (#<n>)' -- 'docs/forge/specs/<date>-<topic>-design.md'
   ```

   Do not skip hooks (`--no-verify`) and do not change git configuration. If the
   commit fails (a hook refuses it, signing fails), write a `[blocked]` line with
   the reason and stop; do not work around it. For an update where
   `git status --porcelain -- '<path>'` prints nothing, there is nothing to commit:
   say so.
4. Do not push. Pushing belongs to `/forge:finalize`.

## 2.7 Finish (Step 7)

1. **Leave `stage` and `active` as they are.** In the chain, `stage` was written at
   the start and the next skill changes it. Alone, neither file is written.
2. **Report to the user** in the conversation's language, briefly, and say what you
   counted and how:
   - the path of the design document, its size and the criterion that decided it,
     and the commit (the short SHA from `git rev-parse --short HEAD`), or why there
     is none;
   - trace coverage: how many non-withdrawn `T-` IDs the trace has and how many
     rows section 11 has (the comparison of 2.4), how many are `out of scope`, and
     which IDs are withdrawn;
   - decisions: how many `D-` rows, how many were made by you and how many by the
     user, and, in the chain, that each has its `[decide]` line;
   - the tables: rows in section 4, the data-state tables in section 5, inputs in
     section 6, and the `to update:` lines of section 8 (or why there are none);
   - answers applied from `answers.md`, if the file existed: how many lines (the
     `PL-` lines you skipped are named, not counted), and any that matched no row;
   - the review: which skill call you made (alone or `--report-only`), how many
     runs, and the last `Verdict:` line you read; what is open and where it is
     recorded;
   - the `gate.md` lines this skill wrote, by tag, and the path of `gate.md`.
   When you report again, say only what changed.
3. **Stop.** Alone, tell the user the next step (`/forge:plan`, which reads the
   design document) and do not start it. In the chain, return to `/forge:develop`.
