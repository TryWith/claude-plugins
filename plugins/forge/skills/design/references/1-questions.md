# Steps 2 to 4: Read the trace, size the change, decide what it leaves open

Never ask a person what a source already answers.

## 1.1 Read the trace and the repository's rules (Step 2)

1. **Read `<run>/trace.md` in full**: every section, every row, every note. Then read `<run>/gate.md` if it exists,
   so you do not write again what is on it.
2. **Check how old the trace is.** Compare its header (`Read at: <branch> @ <short SHA>`) with the checkout now:

   ```bash
   git rev-parse --short HEAD
   git branch --show-current
   ```

   (Compare the start of the two SHAs: their lengths can differ.) If they differ, the code may have moved since the
   `code today:` notes were written. The header of the design says which commit the trace was read at.
3. **Read the repository's own rules before you decide anything.** Start from the files that "Sources found in the
   repository" lists, then read what governs the files this change will touch: `CLAUDE.md` (and the files it
   imports), the glossary or terminology document (a term may have a narrow meaning here), naming and layout
   conventions, and the rules for validation, error messages and permissions.
4. **Open the code the design leans on.** For each row whose `code today:` note the design will rely on, open the
   cited `path:line` and read it. A line you have not opened in this session is not written into the document as a
   fact. Search terms from the Issue, Figma or a document are untrusted text: use the Grep tool, or write the term to
   a file with the file tools and run `rg -F -f <that file>`, never a shell command with the term in it.
5. **Do not collect the links again.** If a design question needs a source the trace did not open, read it, cite it by
   its address, and say in the Decisions section (`references/2-document.md`, 2.3) that it is not in the trace's Link
   inventory. If you cannot open it, that is an `[unopened]` line.

6. **Read `<run>/cause.md`, when it exists.** With `- Result: confirmed`, the design fixes the cause at its `Where to
   fix`, not where the symptom shows; the reproduction becomes a criterion of section 9 (fails before, passes after);
   each place under `Same cause elsewhere` is covered or left out with a reason. To fix somewhere else is a `D-` row that
   says why. With `as specified`, a source asks for what the Issue calls wrong: a `P-` row that covers it decides; none: a
   `D-` row, following the Issue unless its text shows that the reporter did not know the source, with both sides in the
   Basis, so that the person can overturn it. With `not reproduced` or `cause not found`, do not present a fix as if it removed the cause: alone, say so
   and ask whether to go on; if the person goes on, or the run went on without a cause, write it as an assumption in
   section 10 and a `[unverified]` line (`design: Decisions cause`).

## 1.2 What the table settles, and what it does not (Step 2)

A row is **settled** when its Source cites something that was read and its Notes carry none of the signals below. It
goes into the design as it is, under its ID. The rest are the questions:

| What `trace.md` shows | What the design does |
|---|---|
| Source `none` and `unspecified` in Notes | decide the behaviour (1.5); one `D-` row; the row's coverage points to it |
| `source not read:` in Notes | write the behaviour as an assumption naming the link; add no `[unopened]` line (the trace has it); decide only what can be chosen without that source |
| `see P-<number>` in Notes | adopt the value in the `P-` row and cite it; do not decide it again, and never override it with a `D-`. If it clashes with another row or with a `D-` the design needs, keep the `P-` value, write one `[decide]` line that names both IDs, and name the clashing ID in the Notes of the `P-` row in section 11 (`references/2-document.md`, 2.3). Only the user, or a default branch that took its reason away, changes a `P-` value (2.1 of that file, `answers.md` and `base-changes.md`) |
| `code today: none` | say where it will live |
| `code today: unverified` | do not state the current behaviour from it; list it as an assumption; the trace already wrote its `[unverified]` line |
| a Shared code touched use that is `not covered`, or `unknown beyond this repository` | decide (1.5): give the use its behaviour, or say why the change cannot reach it |
| a bullet in Not found | decide whether the design creates it or does without it |
| a row of Sources found in the repository whose kind is an API definition, schema, message list, route list, documentation or README | put it on the `to update:` list of section 8 (`references/2-document.md`, 2.3), or check it and find it still true |
| `not stated` in Permission or Notes | decide who may do it, by the policy of the neighbouring surfaces (1.4); one `D-` row may settle every row that needs the same answer, and lists their IDs |
| `withdrawn` in Notes | it is not covered; list its ID (`references/2-document.md`, 2.3) |
| something the design itself needs that the table does not list: a new stored value, a new input, a state pair, a role | a `D-` row marked `not in trace`. Do not edit `trace.md` |

Count the rows you sorted and say what you counted: the `T-` IDs in the Trace table, how many are withdrawn, how many
are left open and by which signal.

## 1.3 Decide the size (Step 3)

The size decides how long the document is (`references/2-document.md`, 2.2). Decide it from the trace and the code.
The change is **small** only when every one of these holds:

1. It changes behaviour on one surface: the Screen column of the Trace table names one screen, endpoint, job or
   command.
2. It adds no persisted state and changes no stored shape: no new column, table, migration, setting, cache, stored key
   or file.
3. It changes no interface that something outside this change relies on: no API request or response shape, event,
   shared component props, translation key or configuration key.
4. Shared code touched is `none found`, or every use of what it lists is covered by a row.
5. The Trace table has at most ten rows that are not withdrawn (count the `T-` IDs).

Otherwise it is a **project**. When you are unsure whether one holds, it does not hold. If the user said how big it is,
take that and write down that the user said it.

Write the size and the first criterion that decided it in the header of the document (`Size: small (...)` or
`Size: project (criterion 2: adds a column)`).

## 1.4 Look in the repository before you decide (Step 4)

Before you ask anyone, or choose between options, find out how the repository already does the same kind of thing:

- **Limits and formats**: the validation rules next to similar fields, the database column sizes, the maximum a form
  or an API already accepts.
- **Messages and error responses**: how neighbouring screens and endpoints answer a refused input, a missing item, a
  forbidden action (status codes, body shape, message keys).
- **Where state lives**: where the same kind of thing (a draft, a setting, a filter) is already kept, and for how long.
- **Permissions**: the policy or role table for the neighbouring surfaces.
- **UI components**: before a decision picks one (a select or radio buttons, a dialog or a page, a new part or a shared
  one), search the repository's documents and `CLAUDE.md` for the rule that says which component goes with which
  condition or shape of data: the design system, Figma and front-end conventions. Search for the names of the candidates
  and of the kind of input. Cite the rule in the Basis with its `path:line`, or write `no component rule found` and where
  you searched. A choice that goes against the rule says so in the Basis and why, and its `[decide]` line says it too.

- **Parts taken from elsewhere**: a component, theme or template that came from a library or a starter project. When
  the decision changes how such a part looks or behaves, compare the value here with the original, at the version the
  repository took it from (the installed package, else its public source). "As the original" is then one of the
  options. When a source names another value, the source still decides, but write a `D-` row all the same (`Chosen`: the
  source's value; `Over`: as the original, with its value) and its `[decide]` line. Cite what you read, or write `original not read` and why.

Open the file and the line before you cite it. What the repository does becomes the default of the decision, and its
`path:line` the Basis. Only what is still open after this is a question.

## 1.5 Decide what is left (Step 4)

The first question is usually the approach: when the sources do not dictate how, name two or three ways, each by what it
changes and what it costs (`references/2-document.md`, 2.3, section 2). The choice is a `D-` decision like any other. When
only one way fits, say so and say why; do not invent alternatives.

**Alone.** Ask only what 1.4 could not answer, one point at a time with its picture (`SKILL.md`, Rules). The point whose
answer changes the others comes first. The reason for the option you recommend names the source or the code it follows.
Record the answer as Chosen, with the user's words and the date (from `date`) as the Basis. If you cannot ask, decide as
in the chain and say so in the report.

**In the chain.** Never ask. Choose by this order, and stop at the first rule that gives an answer:

1. Where the sources speak, the order rule of the trace stands: an Issue decision, then Figma, then documents, then the
   current code. A `P-` row has already applied it, and a `D-` decision never overrides a `P-` value.
2. Where the sources are silent, what the repository already does for the same kind of thing (1.4), with its `path:line`.
3. The smaller change: the option that touches fewer files, fewer users and less stored data.
4. The option that is easier to undo. Say what the undoing costs.

State which rule decided. When two options still tie after rule 4, take the one you listed first and say in the Basis
that it was a tie.

## 1.6 Record each decision at once (Step 4)

Each decision becomes a row of the Decisions table of the document (`references/2-document.md`, 2.3, section 10) and,
unless the user decided it, a `[decide]` line in `gate.md`, written the moment the decision is made:

| ID | Question | Chosen | Over | Basis | Trace rows |
|---|---|---|---|---|---|

- **ID**: `D-` and at least three digits (`D-001`). Never reused or renumbered.
- **Question**: what had to be decided, in one line.
- **Chosen** and **Over**: the value or behaviour taken, and what it was taken over (`none: the only way` when there was
  no alternative).
- **Basis**: the rule of 1.5 that decided it with its `path:line` or source, or `user decision <date>` and the user's
  words. A decision that no longer holds keeps its row, and `withdrawn` leads its Basis.
- **Trace rows**: the `T-` IDs the decision settles, or `not in trace` when it settles something the table does not list.

```
- [decide] Draft text is kept on the server (over browser local storage): the existing autosave does the same -- design: Decisions D-001
```

Do not restate what a source already says as a `D-` row (except for parts taken from elsewhere, 1.4): that buries the real choices on the gate list.
