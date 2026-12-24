# Step 6: Settle differences, record the gaps, finish

A **provisional decision** is a stand-in that lets the work go on, recorded so a person can overturn it. Never
present it as settled.

## 3.1 What counts as a difference

Any place where two sources state something observable and the two do not match: a limit, a message, a label,
an order, a state, a permission, a number format, a flow. It can be:

- Issue against Figma, Figma against a document, or a document against another document;
- a source's statement about the current system against what the code does;
- what Figma or a document shows against what the screen does today, where the Issue does not ask for that
  change (the text of an empty state, for example).

Not a difference: the Issue asks to change what the code does today. That is the work.

A document's statement about what the system does today is a claim. Check it against the code (the
`code today:` note, read or run). When they disagree, record both in Conflict; for the question "what does the
system do today", the code-verified fact counts, and a document never overrides it.

When you are not sure whether something is a difference, it is one, however small.

## 3.2 The order rule

Take the source that ranks highest among those that speak to the point. Write the rank in Order rule applied
exactly as in the first column:

| Rank | What it is |
|---|---|
| `1 Issue decision` | something the Issue text states as decided: a "decided" section, a maintainer's comment that says what will be done, an accepted completion criterion. A proposal still being discussed is not a decision |
| `2 Figma` | the design file |
| `3 documents` | wiki and Outline pages, API and schema documents, other written specifications |
| `4 current code` | what the system does today, as the `code today:` notes record it |

A lower rank never beats a higher one because it is newer, is marked final, or is closer to the code. Only
when two sources of the **same** rank disagree, use these tie-breakers, in this order, add `, tie-break` after
the rank, and say in the Reason which one decided:

1. the later date (the source's own last-edited or comment date);
2. in Figma, a frame marked final or ready for development over one that is not;
3. the choice that changes the current code least.

Never apply the order rule to something that is only missing: that is a gap (`unspecified`, or an unopened
link), not a difference.

## 3.3 What to do for each difference

**In the chain** (`<run>/active` exists): apply the order rule, record the decision (3.4), append a `[decide]`
line (3.5), and go on. Do not ask.

**Alone**: ask the user on the spot. Give each option by what it does: "Use 30 characters (the Figma frame)"
and "Use 20 characters (the Issue's decision, which ranks first)", not "A" and "B". Put the option the order
rule picks first and say why. Record the answer as Chosen, `user decision` as the rule applied, and the user's
words and the date (from `date`) as the Reason. If you cannot ask, treat it as in the chain and say so in the
report. Anything the user leaves open still gets its `gate.md` line.

## 3.4 Provisional decisions

One row per difference:

| ID | Conflict | Chosen | Order rule applied | Reason |
|---|---|---|---|---|

- **ID**: `P-001`, `P-002`, ...
- **Conflict**: what the sources say, each with its Link value (the Issue itself as `Issue <URL> comment <n>`
  or `Issue <URL> body`) and the place in it ("Issue <URL> comment 3 (2026-12-01): max 20 characters; <Figma
  URL> node 12:9: max 30").
- **Chosen**: the value or behaviour taken.
- **Order rule applied**: the rank of the source taken (3.2), with `, tie-break` when a tie-breaker decided;
  or `user decision`.
- **Reason**: one or two plain sentences, and the dates when dates decided it.

In each Trace table row the difference touches, put `see P-001` in Notes. The row itself states the chosen
behaviour.

## 3.5 `gate.md`

`gate.md` is in the run directory next to `trace.md`; create it when the first line is needed. Its format, the
six tags and who may change which line are in `SKILL.md` (section "`gate.md`"). Add each line the moment the
item is known, one line per item.

Write `gate.md` and `trace.md` with the file tools (read the file, write it back with the change), never with
`echo`, `printf`, a here document or another shell command that holds text from the Issue or a linked
document. Only the download command in 1.2 of `1-links.md` writes into `<run>/attachments/`, under names you
make up.

When a re-run or a user's answer changes the thing one of this skill's lines (`-- trace: <where>`) is about,
update it: a link that is now `yes` (remove its `[unopened]` line), a difference the user settled (remove its
`[decide]` line, or rewrite it to say what the user chose), a count that changed (rewrite the summary line).

This skill writes:

| When | Tag | What goes on the line, and where |
|---|---|---|
| every provisional decision (3.4) the user did not settle; the choice Step 0 makes in the chain (a different repository) | `[decide]` | what was chosen, and over what; `trace: Provisional decisions P-001` (or `trace: Step 0`) |
| every Link inventory row whose Opened is not `yes`, one line per row; the not-followed second-level links of 1.5: one summary line per source document | `[unopened]` | the link, the code and detail of the reason, and what it was cited for; `trace: Link inventory <the Link value>` |
| `code today: unverified`, or a shared-code search you could not finish | `[unverified]` | what, why, and what preparation is missing; `trace: Trace table T-012` or `trace: Shared code touched <component>` |
| an action a permission check or a failing tool stopped (a declined call to open a link, `gh` unable to name the repository) | `[blocked]` | what was stopped and by what; recorded, not worked around; `trace:` and the Link value, or the step |
| something outside this Issue's scope | `[follow-up]` | a draft title for a new Issue and one sentence why. Do not create the Issue |

This skill never writes `[waiting]`.

Examples of the shape:

```
- [unopened] Figma file "Order flow v3" not opened (no-tool: no Figma connector in this session); cited as the design of the order screens -- trace: Link inventory https://www.figma.com/design/KEY/Order-flow-v3
- [unopened] 3 second-level links in the opened document were not followed (second level) -- trace: Link inventory https://example.com/docs/orders-spec
- [decide] Name field limit: used 20 characters (1 Issue decision) over 30 (Figma node 12:9) -- trace: Provisional decisions P-002
```

## 3.6 Finish

1. **Check the file once more** and try to prove yourself wrong: do the second collection (1.6) again; re-read
   the source of three rows and confirm each cell; search again for evidence of one state you ruled out; run one
   shared component's search again and compare the count; check that each `-- trace:` line of `gate.md` still
   matches a row, and each unopened or partial row has its line.
2. **Leave `stage` and `active` as they are.**
3. **Report to the user** briefly, and say what you counted and how:
   - links: how many were found, and how many rows are `yes`, `partial` and `no` (the unopened ones by
     reason);
   - Trace table rows (the `T-` IDs counted in the table), and how many have `Source: none`;
   - shared components listed, and how many uses are `not covered`;
   - provisional decisions, and, in the chain, that each is on the gate list;
   - the `gate.md` lines by tag;
   - the path of `trace.md` and `gate.md`.
4. **Stop.** Alone, tell the user the next step (`/forge:design`, which reads `trace.md`) and do not start it.
   In the chain, return to `/forge:develop`.
