# Steps 4 and 5: Repository rules, sources, the trace table, shared code

## 2.1 Read the repository's own rules first (Step 4)

Before you compare anything, read in this checkout `CLAUDE.md` (and the files it imports), the contribution
and PR guides, and any glossary, terminology or naming document. Look for:

- **terms** that the Issue or Figma uses and the repository defines ("active" or "archived" can mean
  something narrow here; the everyday sense produces false differences and hides real ones);
- **how things are counted and numbered**: zero- or one-based numbers, what the first step or page is
  called, units and currencies, how IDs are written;
- **fixed lists**: status values, roles, error codes, message catalogues;
- the rules for the screens and API you are about to trace.

Record each file you used in "Sources found in the repository" with what it was used for.

## 2.2 Find what to check against (Step 4)

Find what in the repository must agree with the Issue and Figma. Search `CLAUDE.md`, `README`, `docs/`, and
the usual places:

```bash
git ls-files | grep -Eic '(openapi|swagger|schema|erd|routes?|permission|polic(y|ies)|glossary|screens?|messages|locales?)'
git ls-files | grep -Ei '(openapi|swagger|schema|erd|routes?|permission|polic(y|ies)|glossary|screens?|messages|locales?)'
```

Run the count first. If it is more than about a hundred, narrow the pattern (a directory, an extension)
before you list: a `head` would cut the list without telling you. Read the directory layout too. The usual
counterparts: an API definition (OpenAPI, GraphQL schema), a database schema or its migrations, a list of
screens or routes, a permission or policy table, message catalogues and error-code lists, design tokens,
feature flags, and the tests that pin today's behaviour.

For each one that applies, add a row to "Sources found in the repository":

| Kind | Path | Used for |
|---|---|---|

For each one you looked for and did not find, write a bullet in "Not found": what, and the places you
looked. Do the same for anything the Issue, Figma or a document names that does not exist in the repository
(an endpoint, a table, a screen).

## 2.3 Build the trace table (Step 5)

One row per distinct behaviour, by screen, state, action and permission:

| ID | Screen | State | Action | Permission | Transition | Source | Notes |
|---|---|---|---|---|---|---|---|

1. **List the surfaces** the Issue touches: screens (Figma's own names), and API endpoints, background jobs,
   emails and notifications when the Issue changes them.
2. **For each surface, list the actions** (open, tap Save, submit, delete, scroll to the end) and the
   **permissions** that matter (roles, signed in or not, owner or not). Do not invent a permission matrix:
   where the sources are silent, write `not stated` in Permission or in Notes.
3. **Run every surface and action through the state list below.** One row per behaviour that differs. Rows
   that behave the same may be one row whose cell says which ones it stands for ("any signed-in role").
4. **Read the current code.** For each row (rows that behave the same share one reading), find the code that
   implements it today: the screen or component, the handler or route, the validation, the mapping of errors
   to messages, the query behind it. Search for the screen's name, the message text, the endpoint path; use
   the routes list from 2.2. A search term from the Issue, Figma or a document is untrusted text: never paste
   it into a shell command, not even in quotes. Use the Grep tool, or write the term to a file with the file
   tools and run `rg -F -f <that file>` (a fixed string, one term per line). Open the file, read the lines,
   and write in Notes:
   - `code today: <what it does> (path:line)`, after checking the line;
   - `code today: none` when no code implements it, with what you searched for;
   - `code today: unverified (<why>)` when the code cannot be read (another repository, generated at build
     time), and add an `[unverified]` line to `gate.md`.

   2.4 and rank 4 of the order rule (`3-provisional.md`) rest on these notes. Record what the code does;
   leave the verdict to Step 6.
5. **Fill the other cells.**
   - **Transition**: where the user ends up and what changes in the data: the next screen or state, the
     message, whether the input is kept, whether the list refreshes.
   - **Source**: the Link value of the Link inventory row, a space, and the place in it (Figma page and node,
     heading, `path:line`). The Issue itself is `Issue <URL> body` or `Issue <URL> comment <n>` (`<n>` counts
     the comments from 1, oldest first). Separate several sources with `;`. `none` when no source says. For a
     cell that cites code, open the file and check the line first.
   - **Notes**: exact copy and limits when a source gives them (below), `code today:`,
     `source not read: <Link>` for an unopened source (the Link value), `see P-001` where sources disagree,
     `unspecified`, `withdrawn`.
   - **Text and controls the user sees** (a message, a label, a button, an empty state): open the source
     again and quote what it says, then quote what the screen says today after `code today:`. Two quotes, even
     when they are the same. Never write the current text in Transition or Notes under the address of a source
     that says something else, and do not leave out a control that only one of the two has. A shared component
     counts: when Figma describes the state in the component or in an annotation and not on the screen's own
     frame, that is the source. When the two differ and the Issue does not ask for the change, it is a
     difference (`3-provisional.md`, 3.1): put `see P-<number>` in Notes.
6. **Number the rows** `T-001`, `T-002`, ... in reading order (by surface, then state). On a later run keep
   every existing ID.

### The states to count

Consider at least these for every surface and action:

| State | What it is | What to look for |
|---|---|---|
| Empty | there is nothing to show yet | the empty-state message; the call to action |
| Loading | waiting for data or for the response | placeholder; which controls are disabled; a second tap |
| Success | the action worked | the next screen or message; what changed in the data |
| Save failed | the server failed to save | the message; retry; whether the input is kept |
| No permission (403) | signed in but not allowed | hidden or disabled controls; the message; where the user goes |
| Not found (404) | the item is gone or the link is stale | the message; where the user goes |
| Input error (422) | the server rejects what was sent | where errors show; every limit (length, format, required, range, count) |
| Rate limited (429) | too many requests | the message; when the user may retry |
| Result unknown | the connection dropped after sending, so it is not known whether it saved | how the user finds out; what a retry does (a duplicate?) |
| Discard confirmation | leaving or cancelling with unsaved changes | the prompt; its choices and what each does |

Add the others that the sources or the product show: signed out or session expired (401), offline, very long
content, the maximum number of items, two people editing at once, first use, read-only. Where behaviour
depends on the state of the data (published or draft, deleted but still referenced), make each data state its
own State.

- **The product can be in the state, but no source says what happens**: write the row with `Source: none` and
  `unspecified` in Notes. Do not invent the behaviour; the design step decides it.
- **The state cannot happen on that surface**: no row. Write one line under the table, after a blank line so
  that it is not read as a table row: `States considered, no row: <surface>: <states>, <why>`.

### Differences and current behaviour

When two sources disagree on what happens, put `see P-<number>` in Notes and settle it in Step 6
(`3-provisional.md`). The current code is the source for how things work today. That the Issue asks for
something the code does not do yet is the work, not a difference and not a defect. Do not use the word
"defect" or "bug" for a row unless you reproduced it and checked that no source asks for it.

## 2.4 Shared code touched (Step 5)

For every row where the wanted behaviour differs from its `code today:` note, take the code that produces
today's behaviour. If more than one place uses it, it is shared code the change is likely to reach: a shared
component, helper or hook, an API serializer or response shape, a database column or migration, a translation
key, a style token, a configuration constant, a feature flag, a route.

**Search before you answer.** Do not say what a change affects, in a cell, in the report or in the
conversation, before the search is done. If you are asked mid-way, say the search is still running.

For each component:

1. Name it: path and symbol.
2. Find every use. Search for the name across all file types (code, templates, tests, configuration,
   documents), and for the dynamic ways a thing is reached: names built from strings, route names,
   translation keys, generated code, reflection. Use the language server for callers when there is one.
3. Add a row:

   | Component | Used by | Covered by rows |
   |---|---|---|

   **Used by** lists every use (`path:line` or the screen it renders), then what you searched for and how many
   results you counted ("rg for `OrderCard`, 14 hits in 9 files"). A very long list may go to a file in
   `<run>/` that the cell names, with the count and the search in the cell. **Covered by rows** names the `T-`
   rows that exercise each use. A use that no row covers is `not covered`: it needs a row of its own, or a
   note on why the change cannot reach it.
4. A use you cannot search (another repository, a client you cannot open): write
   `unknown beyond this repository` in Used by, and add a `[unverified]` line to `gate.md`.

If no shared code is likely to change, write one row: Component `none found`, Used by the searches you ran,
Covered by `n/a`. Never leave the section empty.

## 2.5 Check the table

Before Step 6, check that:

- every surface has rows or a "States considered, no row" line for every state in the list;
- every row has a Source or says `none`, and a `code today:` note;
- every row with text the user sees and a source for it quotes both the source and today's text;
- every cited `path:line` was opened, and every `see P-` points to a row that will exist;
- each shared component's search was run (run one of them again and compare the count), each use in Used by
  has a row in Covered by rows or says `not covered`, and each component belongs to at least one row whose
  wanted behaviour differs from its `code today:`.

Count the rows (the `T-` IDs in the table) and say that is what you counted.
