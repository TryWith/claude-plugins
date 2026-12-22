# Step 6: Settle differences, record the gaps, finish

Goal: every difference between sources has a stand-in decision with its reason,
every gap is on the list a person sees at the gate, and nothing was decided
quietly.

A **provisional decision** is a stand-in that lets the work go on. It is not a
ruling. It is recorded so a person can overturn it, and it is never presented
as settled.

## 3.1 What counts as a difference

A difference is any place where two sources state something observable and the
two do not match: a limit, a message, a label, an order, a state, a permission,
a number format, a flow. It can be Issue against Figma, Figma against a
document, a document against another document, or a source's statement about
the current system against what the code does (a document says the API returns
one thing; the code returns another). It is also what Figma or a document shows
against what the screen does today, where the Issue does not ask for that change:
the text of an empty state, for example. Found here it is one decision; found by
verify it is a failed screen.

Not a difference: the Issue asks to change what the code does today. That is the
work (the row's `code today:` note shows it).

A document's statement about what the system does today is a claim, not a fact.
Check it against the code (the `code today:` note, read or run). When they
disagree, record both in Conflict; for the question "what does the system do
today", the code-verified fact is the one that counts, and a document never
overrides it.

When you are not sure whether something is a difference, it is one. Do not
decide it is too small to matter.

## 3.2 The order rule

Take the source that ranks highest among those that speak to the point. The
rank is the Order rule applied value; write it exactly as in the first column
and name:

| Rank | Source | What it is |
|---|---|---|
| `1 Issue decision` | an Issue decision | something the Issue text states as decided: a "decided" section, a maintainer's comment that says what will be done, an accepted completion criterion. A proposal still being discussed is not a decision |
| `2 Figma` | Figma | the design file |
| `3 documents` | documents | wiki and Outline pages, API and schema documents, other written specifications |
| `4 current code` | the current code | what the system does today, as the `code today:` notes record it |

A lower rank never beats a higher one because it is newer, is marked final, or
is closer to the code. Only when two sources of the **same** rank disagree, use
these tie-breakers, in this order, and add `, tie-break` after the rank in the
Order rule applied cell:

1. the later date (the source's own last-edited or comment date);
2. in Figma, a frame marked final or ready for development over one that is not;
3. the choice that changes the current code least.

Say in the Reason which tie-breaker decided. Never apply the order rule to
something that is only missing: that is a gap (`unspecified`, or an unopened
link), not a difference.

## 3.3 What to do for each difference

**In the chain** (`<run>/active` exists): apply the order rule, record the
decision (3.4), append a `[decide]` line (3.5), and go on. Do not ask.

**Alone**: ask the user on the spot. Give each option by what it does: for
example "Use 30 characters (the Figma frame)" and "Use 20 characters (the
Issue's decision, which ranks first)", not "A" and "B". Put the option the
order rule picks first and say why. When the user answers, record the answer as
Chosen, write `user decision` as the rule applied, and give the user's words and
the date (from `date`) as the Reason. If you cannot ask, treat it as in the
chain and say so in the report. Anything the user leaves open still gets its
`gate.md` line.

## 3.4 Provisional decisions

One row per difference:

| ID | Conflict | Chosen | Order rule applied | Reason |
|---|---|---|---|---|

- **ID**: `P-001`, `P-002`, ...
- **Conflict**: what the sources say, each with its Link value (the address in
  the Link inventory; the Issue itself as `Issue <URL> comment <n>` or `Issue
  <URL> body`) and the place in it ("Issue <URL> comment 3 (2026-12-01): max 20
  characters; <Figma URL> node 12:9: max 30").
- **Chosen**: the value or behaviour taken.
- **Order rule applied**: the rank and name of the source taken (`1 Issue
  decision`, `2 Figma`, `3 documents`, `4 current code`), with `, tie-break`
  added when a tie-breaker inside that rank decided; or `user decision`.
- **Reason**: one or two plain sentences, and the dates when dates decided it.

In each Trace table row the difference touches, put `see P-001` in Notes. The
row itself states the chosen behaviour.

## 3.5 `gate.md`

`gate.md` is in the run directory next to `trace.md`; create it when the first
line is needed (a missing file means no items). Its format and the six tags are
defined in `SKILL.md` (section "`gate.md`"); `/forge:develop` reads those tags.
Add each line the moment the item is known, with the file tools (read the file,
write it back with the change) and not with a shell command built from the text:
the text comes from the Issue. The same goes for `trace.md`: write it with the
file tools, never with `echo`, `printf` or a here document that holds text from
the Issue or from a linked document. Files under `<run>/attachments/` get names
you make up, and only the download command in 1.2 of `1-links.md` writes into
them. Write one line per item, in the conversation's language after the tag.

Do not append a line whose text and `<where to look>` are already in the file.
The lines this skill wrote end in `-- trace: <where>`. This skill may rewrite or
remove those, and only those, when a re-run or a user's answer changes the thing
the line is about: a link that is now `yes` (remove its `[unopened]` line), a
difference the user settled (remove its `[decide]` line, or rewrite it to say
what the user chose), a count that changed (rewrite the summary line). Lines of
other skills stay as they are.

This skill writes:

| When | Tag | What goes on the line |
|---|---|---|
| every provisional decision (3.4), in the chain or when the user could not be asked; and the choice Step 0 makes for you in the chain (a different repository) | `[decide]` | what was chosen and what it was chosen over; where: `trace: Provisional decisions P-001` (or `trace: Step 0`) |
| every Link inventory row whose Opened is not `yes`, one line per row, except the not-followed second-level links of 1.5, which get one summary line per source document | `[unopened]` | the link, the code and detail of the reason, and what it was cited for; where: `trace: Link inventory <the Link value>` |
| a statement about current behaviour you could not check (`code today: unverified`), or a shared-code search you could not finish | `[unverified]` | what could not be verified, why, and what preparation is missing; where: `trace: Trace table T-012` or `trace: Shared code touched <component>` |
| an action a permission check or a failing tool stopped (for example a declined call to open a link, or `gh` unable to name the repository) | `[blocked]` | what was stopped and by what; it was recorded, not worked around; where: the Link value, or the step |
| something you noticed that lies outside this Issue's scope | `[follow-up]` | a draft title for a new Issue and one sentence why. Do not create the Issue |

This skill never writes `[waiting]`: nothing in it waits on a person once the
question has been put to the user, or recorded.

Examples of the shape (a Link inventory row is named by its Link value):

```
- [unopened] Figma file "Order flow v3" not opened (no-tool: no Figma connector in this session); cited as the design of the order screens -- trace: Link inventory https://www.figma.com/design/KEY/Order-flow-v3
- [unopened] 3 second-level links in the opened document were not followed (second level) -- trace: Link inventory https://example.com/docs/orders-spec
- [decide] Name field limit: used 20 characters (1 Issue decision) over 30 (Figma node 12:9) -- trace: Provisional decisions P-002
```

## 3.6 Finish

1. **Check the file once more** and try to prove yourself wrong: re-collect the
   links with the second collection (1.6); re-read the source of three rows you wrote
   and confirm each cell says what the source says; pick one state you ruled out
   and search again for evidence it exists; run the search of one Shared code
   touched component again and compare its count with the cell; check each
   `-- trace:` line of `gate.md` still matches a row, and each unopened or
   partial row has its line.
2. **Leave `stage` and `active` as they are.** In the chain, `stage` was written
   at the start and the next skill changes it. Alone, neither file is written.
3. **Report to the user** in the conversation's language, briefly, and say what
   you counted and how:
   - links: how many were found, and how many rows are `yes`, `partial` and `no`
     (the unopened ones by reason);
   - Trace table rows (the `T-` IDs counted in the table), and how many have
     `Source: none`;
   - shared components listed, and how many uses are `not covered`;
   - provisional decisions, and, in the chain, that each is on the gate list;
   - the `gate.md` lines by tag;
   - the path of `trace.md` and `gate.md`.
   When you report again (after an update), say only what changed.
4. **Stop.** Alone, tell the user the next step (`/forge:design`, which reads
   `trace.md`) and do not start it. In the chain, return to `/forge:develop`.
