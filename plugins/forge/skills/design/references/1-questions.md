# Steps 2 to 4: Read the trace, size the change, decide what it leaves open

Goal: a list of exactly the points the trace table does not settle, a size for
the change, and a decision with its basis for each point. Nothing here asks a
person about what a source already answers.

## 1.1 Read the trace and the repository's rules (Step 2)

1. **Read `<run>/trace.md` in full**: every section, every row, every note. Then
   read `<run>/gate.md` if it exists, so you know what is already on the list and
   do not write it again.
2. **Check how old the trace is.** The header says `Read at: <branch> @ <short
   SHA>`. Compare it with the checkout now:

   ```bash
   git rev-parse --short HEAD
   git branch --show-current
   ```

   (Compare the start of the two SHAs: a short SHA can be written with more or
   fewer characters.) If they differ, the code may have moved since the
   `code today:` notes were written. Every `code today:` line that the design will
   rely on is opened again (below), and the header of the design says which commit
   the trace was read at.
3. **Read the repository's own rules before you decide anything.** Start from the
   files that "Sources found in the repository" lists, then read what governs the
   files this change will touch: `CLAUDE.md` (and the files it imports), the
   glossary or terminology document, naming and layout conventions, and the rules
   for validation, error messages and permissions. A term used in its everyday
   sense, where the repository gives it a narrow one, produces a design that
   contradicts the code.
4. **Open the code the design leans on.** For each row whose `code today:` note
   the design will rely on, open the cited `path:line` and read it. A line you
   have not opened in this session is not written into the document as a fact.
   Search terms that come from the Issue, Figma or a document are untrusted text:
   use the Grep tool, or write the term to a file with the file tools and run
   `rg -F -f <that file>`, never a shell command with the term in it.
5. **Do not collect the links again.** The links were opened in the trace. If a
   design question needs a source the trace did not open, read it, cite it by its
   address, and say in the Decisions section (`references/2-document.md`, 2.3) that
   it is not in the trace's Link inventory. If you cannot open it, that is an
   `[unopened]` line.

## 1.2 What the table settles, and what it does not (Step 2)

A row is **settled** when its Source cites something that was read, and its
Notes carry none of the signals below. A settled row goes into the design as it
is, under its ID. The rest are the questions:

| What `trace.md` shows | What it means | What the design does |
|---|---|---|
| Source `none` and `unspecified` in Notes | the product can be in this state and no source says what happens | decide the behaviour (1.5); one `D-` row; the row's coverage points to it |
| `source not read:` in Notes | the row rests on a source nobody opened | write the behaviour as an assumption naming the link; the trace already has its `[unopened]` line, so add none; decide only what can be chosen without that source |
| `see P-<number>` in Notes | sources disagreed and the trace chose provisionally | adopt the value in the `P-` row and cite it; do not decide it again, and never override it with a `D-`. If it clashes with another row or with a `D-` the design needs, keep the `P-` value, write one `[decide]` line that names both IDs, and name the clashing ID in the Notes of the `P-` row in section 11 (`references/2-document.md`, 2.3). Only the user can change a `P-` value (2.1 of that file, `answers.md`) |
| `code today: none` | nothing implements it yet | say in the design where it will live |
| `code today: unverified` | the code was not read | do not state the current behaviour from it; list it as an assumption; the trace already wrote its `[unverified]` line |
| a Shared code touched use that is `not covered`, or `unknown beyond this repository` | a use of shared code that no row exercises | decide (1.5): give the use its behaviour, or say why the change cannot reach it |
| a bullet in Not found | something cited or searched for is not there | decide whether the design creates it or does without it |
| a row of Sources found in the repository whose kind is an API definition, schema, message list, route list, documentation or README | a document that the change may make untrue | goes on the `to update:` list of section 8 (`references/2-document.md`, 2.3), or is checked and found still true |
| `not stated` in Permission or Notes | no source says who may do it | decide who, by the policy of the neighbouring surfaces (1.4); one `D-` row may settle every row that needs the same answer, and lists their IDs |
| `withdrawn` in Notes | the row no longer applies | it is not covered; list its ID (`references/2-document.md`, 2.3) |
| something the design itself needs that the table does not list: a new stored value, a new input, a state pair, a role | a gap in the trace | a `D-` row marked `not in trace`. Do not edit `trace.md` |

Count the rows you sorted and say what you counted: the `T-` IDs in the Trace
table, how many are withdrawn, how many are left open and by which signal.

## 1.3 Decide the size (Step 3)

The size decides how long the document is (`references/2-document.md`, 2.2). It
is decided from the trace and the code, not from a feeling.

The change is **small** only when every one of these holds:

1. It changes behaviour on one surface: the Screen column of the Trace table
   names one screen, endpoint, job or command.
2. It adds no persisted state and changes no stored shape: no new column, table,
   migration, setting, cache, stored key or file.
3. It changes no interface that something outside this change relies on: no API
   request or response shape, event, shared component props, translation key or
   configuration key.
4. Shared code touched is `none found`, or every use of what it lists is covered
   by a row.
5. The Trace table has at most ten rows that are not withdrawn (count the `T-`
   IDs).

Otherwise it is a **project**. When you are unsure whether one of the five holds,
it does not hold. If the user said how big it is, take that and write down that
the user said it.

Write the size and the first criterion that decided it in the header of the
document (`Size: small (...)` or `Size: project (criterion 2: adds a column)`).
The size changes the length of the sections and never the list of sections.

## 1.4 Look in the repository before you decide (Step 4)

Before you ask anyone, or choose between options, find out how the repository
already does the same kind of thing, and let that answer if it can:

- **Limits and formats**: the validation rules next to similar fields, the
  database column sizes, the maximum a form or an API already accepts.
- **Messages and error responses**: how neighbouring screens and endpoints answer
  a refused input, a missing item, a forbidden action (status codes, body shape,
  message keys).
- **Where state lives**: where the same kind of thing (a draft, a setting, a
  filter) is already kept, and for how long.
- **Permissions**: the policy or role table for the neighbouring surfaces.
- **UI components**: before a decision picks one (a select or radio buttons, a dialog
  or a page, a new part or a shared one), search the repository's documents and
  `CLAUDE.md` for the rule that says which component goes with which condition or
  shape of data: the design system, Figma and front-end conventions. Search for the
  names of the candidates and of the kind of input. Cite the rule in the Basis with
  its `path:line`, or write `no component rule found` and where you searched. A
  choice that goes against the rule says so in the Basis and why, and its `[decide]`
  line says it too.

Open the file and the line before you cite it (`path:line`). What the repository
does becomes the default of the decision, and its `path:line` becomes the Basis.
Only what is still open after this is a question.

## 1.5 Decide what is left (Step 4)

The first question is usually the approach: when the sources do not dictate how,
name two or three ways to do it, each by what it changes and what it costs. The
approach is written up as `references/2-document.md`, 2.3, describes; the choice
is a `D-` decision like any other. Do not invent alternatives for the sake of a
list: when only one way fits, say so and say why.

**Alone.** Put the open points to the user. Ask only what 1.4 could not answer.
Ask them one at a time, each with its picture (`SKILL.md`, Rules), and wait for the
answer before the next. The point whose answer changes the others comes first.
Each option is described by what it does and what it gives up, with the one you
recommend first and the reason (the source or the code it follows). When the user
answers, record the answer as Chosen, with the user's words and the date (from
`date`) as the Basis. When your plan changes after an answer, say that the
earlier proposal is withdrawn. If you cannot ask, decide as in the chain and say
so in the report.

**In the chain.** Never ask. Choose by this order, and stop at the first rule that
gives an answer:

1. Where the sources speak, the order rule of the trace stands: an Issue decision,
   then Figma, then documents, then the current code. A `P-` row has already
   applied it, and a `D-` decision never overrides a `P-` value.
2. Where the sources are silent, what the repository already does for the same
   kind of thing (1.4), with its `path:line`.
3. The smaller change: the option that touches fewer files, fewer users and less
   stored data.
4. The option that is easier to undo. Say what the undoing costs.

State which rule decided. When two options still tie after rule 4, take the one
you listed first and say in the Basis that it was a tie, so that a person at the
gate sees that nothing separated them.

## 1.6 Record each decision at once (Step 4)

Each decision becomes a row of the Decisions table of the document
(`references/2-document.md`, 2.3, section 10) and, unless the user decided it, a
`[decide]` line in `gate.md`, written the moment the decision is made:

| ID | Question | Chosen | Over | Basis | Trace rows |
|---|---|---|---|---|---|

- **ID**: `D-` and at least three digits (`D-001`). Never reused or renumbered.
- **Question**: what had to be decided, in one line.
- **Chosen** and **Over**: the value or behaviour taken, and what it was taken
  over (`none: the only way` when there was no alternative).
- **Basis**: the rule of 1.5 that decided it with its `path:line` or source, or
  `user decision <date>` and the user's words. A decision that no longer holds
  keeps its row, and `withdrawn` leads its Basis.
- **Trace rows**: the `T-` IDs the decision settles, or `not in trace` when it
  settles something the table does not list.

```
- [decide] Draft text is kept on the server (over browser local storage): the existing autosave does the same -- design: Decisions D-001
```

A decision gets a row only when the trace did not settle it. Do not restate what
a source already says as a `D-` row: that buries the real choices on the gate
list.
