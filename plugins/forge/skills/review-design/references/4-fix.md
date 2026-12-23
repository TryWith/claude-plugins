# Put the findings to the user, apply, re-review

## Contents

- Section 6: Putting findings to the user
  - Entry card
  - Order: Ask before Fix now
  - One question per card, section by section
  - Building the choices
  - When a question is refused
  - What to carry forward
- Section 7: Applying changes
- Section 8: Re-review and exit
  - Loop
  - What to carry forward
  - Completion output
  - Handing off to implementation

## Section 6: Putting findings to the user

Reached only when `INTERACTIVE` is `1`, from Section 5's compact header. Every
counted finding — `Ask` and `Fix now` alike, Section 4's degradation findings
included — is put to the user here as a question on a card; a `Reject` never is.

### Entry card

On the first arrival at this section in a run — never on a return from Section 8,
which re-enters at the cards below — one card with one question and three
choices, the recommended one first:

| Choice | What happens |
|--------|--------------|
| **Go through the findings one by one** (recommended) | Continue to the cards below |
| **Show the full report and stop** | Print Section 5's full report — the shape with the `[Findings]` list — without its hint line; write nothing, and stop |
| **Stop at the verdict** | Print nothing more, write nothing, and stop |

Skip the entry card when the header block counts nothing — no `Blocker`,
`Major` or `Minor` at all, whether or not `Reject` entries were printed. The
compact header is then the whole output.

Whenever the run ends here — either stop choice, or the skipped card — a `READY` SuperPowers plan still gets Section 8's
*Handing off to implementation* block.

### Order: Ask before Fix now

In each section, put the `Ask` questions before the `Fix now` questions, and
collect every answer before applying anything: a design decision ("SQLite, not
Redis") changes the mechanical edits that follow.

### One question per card, section by section

Walk the document's sections in order. For each section that has findings, put
its questions to the user **one at a time: one multiple-choice card with one
question**, then the next when it is answered. Within the `Ask` questions of a
section, and within its `Fix now` questions, the highest severity comes first.
Sections with no findings produce no card. Say on each card which one it is
("question 3 of 9").

Ask every `§whole` finding **first, before the walk starts**, one card each in
the same way: it belongs to no section, so the walk alone would miss it.

When `FORMAT_OK` is `0` there are no sections to walk. Ask every finding in
`ASK_ITEMS` order, with `FIX_ITEMS` interleaved by location, one card each: the
`§whole` ones first, then the line-located ones in file order.

When an answer fully decides a later `Ask`, do not ask that one: record it with
the same answer and say so. A later `Fix now` whose `After:` an answer has
overtaken is not asked either: it is *superseded* (Section 7), which is not an
answer, so the re-review can raise it again. When the user answers "all as you
recommend" (free text), every question that is left takes its recommended choice:
record each, and list them in one message before Section 7.

On a second or later pass, carry every answer from the earlier passes with you.
A finding the user has already answered — an `Ask` with a choice, a `Fix now`
applied or kept, either answered "keep the document as written" — is settled, and
is never put to them again, even when the re-review re-detects it.

### Building the choices

Every question shows the finding as the report would: its heading line, then
`Problem:`, `Before:` and `After:` — never a summary of them, and under the same
labels in the conversation's language that Section 5 chose.

Add a picture when it shows the difference better than those lines do: a screen
today and with each choice, as a small text drawing; a flow as boxes and arrows;
states, rights or combinations as a table. Put it inside the card (a choice's
preview, or the question's text), because the user may see nothing else while a
card is open. Draw only what the document, the repository or the sources say. A
finding about wording or a missing value needs no picture.

Every question offers between two and four choices, each with a one-line
consequence:

- A `Fix now`: **Apply** (recommended) — write the `After:` text in place of the
  `Before:` text — and **Keep the document as written**.
- An `Ask`: the alternatives of its *proposed text*, the recommended one first,
  then **Keep the document as written**. There is room for three alternatives:
  when the *proposed text* holds more, offer the three strongest and say in the
  question that another can be typed as free text.
- **Keep the document as written** is on **every** question, without exception.
  Say plainly that the finding stays unresolved and counted, and that a
  `Blocker`, a `Major` or an `Ask` kept this way holds the verdict at `NOT READY`
  (a kept `Minor` `Fix now` alone does not).
- A Perspective C mismatch must also offer **Match the repository** — change the
  document to agree with what is actually there. Other findings omit it.
- Offer no choice the report's `After:` line did not show, other than *Apply* and
  *Keep the document as written*. The fixed choices named here are part of that
  line: Section 4 records the degradation choices there, and you write *Match the
  repository* into the alternatives at Section 3.

Free text is an answer on any question: take it as given.

The two degradation findings of Section 4 take these choices:

- `FORMAT_OK`: **Restructure the document into the expected shape** — a real
  edit, which clears it.
- A plan with no companion spec: **Write the companion spec first and re-run** —
  changes nothing here. Record it as a decline, not as a change: the finding
  stays unresolved, and Section 8 does not report it as an applied change that
  did not take.
- The same finding, third choice: **The spec is at this path — use it**. Take the
  path as free text and run *Spec cross-reference*'s existence check against
  **that** path, not against the plan's own `Spec:` line. If it resolves, set
  `SPEC_FILE`, drop the degradation finding, run Perspective F's coverage check
  for real, and, for a forge plan, look the trace table up through that spec
  (Section 2's *Trace table*). If it does not resolve either, say so and leave
  the finding unresolved.

```
Q1  [Blocker] §3.2 A Completeness — Ask
    Problem: The state storage mechanism is still TBD, so an implementer cannot tell what to build.
    Before:  The storage mechanism for cached entries is TBD.
    After:   one of the choices below

  ○ Use the existing SQLite store
     → no new dependency; follows the pattern already in db/

  ○ Introduce Redis
     → one more dependency; operators must run Redis

  ○ Write to a file directly
     → simplest; weak under concurrent writes

  ○ Keep the document as written (leave TBD)
     → stays unresolved; verdict remains NOT READY
```

Record each answer against its finding. Do not apply anything yet.

### What to carry forward

| Value | Content |
|-------|---------|
| `ANSWERS` | One entry per finding put to the user — `Ask` and `Fix now` alike: the finding it belongs to, and the answer — a choice, *apply*, free text, or "keep the document as written" |

Carry `ANSWERS` in your context, restated as you go. It accumulates across passes
and is never reset; Section 8 uses it to tell a settled finding from a new one.

### When a question is refused

A call to the question tool can be refused although the tool was listed (a
permission setting, a harness that denies it). At the entry card or at any later
card: set `INTERACTIVE` to `0`, say in one line that the run fell back because a
question could not be put, print Section 5's full report without its hint line,
and stop **without writing** — including the answers already collected on earlier
cards. If an earlier pass of this run already wrote a batch, print Section 8's
*Completion output* for it after the report. The user re-runs in a session that
can answer, or with `--report-only`.

## Section 7: Applying changes

Once **every** question — `Ask` and `Fix now` alike — has an answer, apply the
answers in a **single pass** over the file, exactly once per pass. The batch is
several targeted edits and is **not** atomic: see the last rule below.

If there is nothing to apply — no `Ask` was answered with a change and no
`Fix now` was answered *Apply* — **write nothing** and go straight to Section 8.

Rules:

- An `Ask` answered with "keep the document as written" produces **no edit**.
  The finding stays open.
- A `Reject` produces no edit.
- A `Fix now` answered **Keep the document as written** produces no edit. It
  stays open and counted at its severity, and is listed under *Kept as written*
  in the completion output.
- A `Fix now` whose `After:` presupposes something an `Ask` in the same batch
  has just changed — it still names Redis after the user chose SQLite — is
  **superseded**: do not apply it as shown, and do not rewrite it, since the user
  never saw a rewritten version. List it under *Kept as written* with the tag
  *superseded*; Section 8's re-review raises it again against the new text.
- A `Fix now` is applied as the finding's *proposed text* — the lines the
  `After:` showed, in place of its `Before:`. An edit that differs from it is one
  the user never saw.
- Preserve the document's existing heading structure and style. Do not reformat
  sections you are not changing. The one exception is an `Ask` answered
  **Restructure the document into the expected shape**: that answer *is* a
  request to change the heading structure, so apply it.
- If any edit in the batch fails, **stop and report**: name the edits that
  landed and the ones that did not, so the user can finish or revert by hand.
  Never continue to Section 8 on top of a partial write. Emit a
  `Verdict: ❌ NOT READY` line as the last line of that report, with the counts
  from the report you already have: a partial write is never `READY`, whatever
  the counts said beforehand.

After writing, continue to Section 8.

## Section 8: Re-review and exit

### Loop

**On every arrival**, first establish the pass count and print `pass n/3` (*The
pass count* below). Then:

| What happened | What to do |
|---|---|
| Section 7 wrote nothing, and `SPEC_FILE` was not set this pass | Skip to *Completion output* with the verdict you already have |
| Section 7 wrote nothing, but `SPEC_FILE` was set this pass (*The spec is at this path*) | Re-run Sections 3 and 4 against the unchanged document, because the coverage check now has a spec it never saw, and re-emit Section 5's compact header |
| Section 7 wrote | Re-run Sections 3 and 4 against the written file and re-emit Section 5's compact header |

On a re-run:

- Re-run Section 2's *Format check*; its *Spec cross-reference* when the batch
  touched a plan's `Spec:` line; its *Trace table* when `SPEC_FILE` changed or the
  batch touched the design's `- Trace:` line. A stale `FORMAT_OK` or `SPEC_FILE`
  re-records a degradation the edit already cleared.
- Re-use Perspective C's results: the repository did not change. Re-run a path
  check only for a path the batch added or altered, and read a `CLAUDE.md` from
  the `find` listing you already have when the batch added a path under its
  directory.
- **Those sections' own routing does not apply here**: ignore Section 5's closing
  line that sends an interactive run to Section 6, and come back to this section.

Then compare what the re-review found with what this run has settled:

- **New** — a finding, at any severity and either disposition, that this run has
  neither resolved, applied, nor had declined or rejected. Go back to Section 6
  for every new finding, a `Minor` `Fix now` included. A new `Ask` and a new
  `Fix now` from one re-review are a single pass: *Ask before Fix now* holds, and
  Section 7 applies both answers in the same batch.
- **Rejected earlier** — settled. Do not re-disposition it as an `Ask`. Carry the
  rejections forward the way `ANSWERS` is carried, restate the one-line reason,
  and keep them out of the counts.
- **Answered "keep the document as written"** — settled, not asked again, and
  **unresolved**: restate its outcome. A declined `Ask` keeps the document at
  `NOT READY`.
- **Answered with a change, or a `Fix now` applied, but detected again** — the
  edit did not land what was asked. Do not ask or re-apply it: report it in the
  completion output as an applied change that did not take. An `Ask` answered
  with a change is **resolved** and stays out of the `Ask` total.

**"Resolved" and "settled" mean that the question is not asked again, not that
the defect stops counting.** A re-detected finding (a `Reject` aside) keeps its
severity, its place in the findings list and its count in the header block and on
the verdict line, so a `Blocker` whose fix did not land holds the document at
`NOT READY`.

When the re-review turns up **no** new `Ask` and no new `Fix now`, the loop has
converged: continue to *Completion output* with the verdict this re-review
produced.

**The cap.** Before going back to Section 6, stop when the count is **greater
than or equal to** 3: three passes and no fourth. The cap is **3, fixed**, with no
environment override. Reaching it is a result, not an error: report the verdict
the formula gives — usually `NOT READY`, but `READY` when only a `Minor` `Fix now`
is outstanding — and exit **normally**. List the findings that were never put on a
card under *Kept as written* with the tag *cap reached, not asked*. When that
verdict is `READY`, print the one line that *Completion output* item 3 prescribes.

**The pass count.** It is only remembered, in your context, so print it on every
arrival — literally `pass n/3`, in English, because this line is read back
mechanically. To establish it on arrival:

- Read back every `pass n/3` line **you** emitted on arriving here **before** this
  arrival, take the highest `n`, and **add one**. That sum is this arrival's count
  and what you print; the highest `n` itself is the *previous* arrival's number.
- No such line yet means this is the first arrival and the count is **1**.
- Do not count the *Re-review after fixes* headers, nor a `pass n/3` inside quoted
  document text: a document about this command carries that string in its prose.
- When the lines are there but unreadable or mutually inconsistent, **treat the
  count as at the cap and exit**.

### What to carry forward

| Value | Content |
|-------|---------|
| `PASS_COUNT` | This arrival's pass number, printed as `pass n/3` on every arrival |

### Completion output

Emit four things:

1. The verdict from the final re-review
2. A bulleted summary of what changed
3. A bulleted list of what the user kept as written — every finding answered
   *Keep the document as written*, `Ask` or `Fix now`, with its disposition —
   omitted when empty. When the verdict is `READY` and this list is not empty,
   say in one line above the list that `READY` was reached with findings kept as
   written or never put to the user, also when the *Handing off to
   implementation* block follows
4. A pointer to `git diff` for the details

```
── Re-review after fixes ──
Verdict: ❌ NOT READY   Blocker 0 / Major 1 / Minor 1 / Ask 1

Applied:
  • §3.2  state storage: TBD → SQLite (your answer)
  • §3    retry count: unified on 3 (§2 was authoritative)
  • §7    added a test strategy section
  • §6.3  unified "job" / "task" terminology

Kept as written:
  • §5    error handling left undefined (Ask, kept)
  • §whole  no hit/miss counter (Fix now, kept)

Review the changes with: git diff -- '<target file>'
```

The example is abridged. The pointer line is shown for an ordinary path; the
block below emits the real one and escapes any `'` inside the path. Never copy an
unquoted pointer into a real report.

When Section 7 wrote nothing, title the block `── No changes applied ──` rather
than `── Re-review after fixes ──`. Emit the verdict and one line on **why**
nothing was written, print no `Applied:` list and no `git diff` pointer, and
print the *Kept as written* list whenever it has entries. The reason is exactly
one of three:

- *no change was needed* — there was nothing to apply;
- *every proposed change was declined* — every card was answered "keep the
  document as written";
- *the companion spec was supplied and the plan re-reviewed against it* —
  *The spec is at this path* set `SPEC_FILE`, and the re-emitted Section 5 header
  carries the coverage findings.

`git diff` reports tracked files only, and design documents often sit in an
ignored directory. Check before you print the pointer, and emit whichever line
actually shows the change:

```bash
# Same rule as the Spec: lookup above — bind the path, never inline it. And the
# same root as the staged search and Perspective C: `TARGET_FILE` is relative to
# the repository root, so from a subdirectory `git ls-files` would miss it and
# call a tracked document untracked.
FORGE_ROOT=$(git rev-parse --show-toplevel) && cd "$FORGE_ROOT" || exit 1

IFS= read -r FORGE_TARGET <<'FORGE_TARGET_PATH'
<target file>
FORGE_TARGET_PATH

if git ls-files --error-unmatch -- "$FORGE_TARGET" >/dev/null 2>&1; then
  # Both `printf` lines below are user-facing — translate the sentence around
  # the path to the conversation's language. `git diff --` is a command the
  # reader pastes: keep it, and the path, byte for byte.
  #
  # Single-quote the path: this line is a command the reader copies and runs,
  # and the same rule Section 5 puts on the hint applies here — an
  # unquoted `docs/my design/foo.md` pastes as two pathspecs and diffs neither.
  # Escape each `'` in the path as `'\''` first, so one rule covers every path.
  # There is no un-quotable path, and printing one bare is not a safe fallback:
  # a filename may legally contain `'`, `$`, `(` and `)` — only `/` and NUL are
  # illegal — so a planted `2099-12-31-a'b'$(...)-design.md` printed bare puts
  # the substitution back in unquoted context and runs it the moment the reader
  # pastes the line. Telling them to "quote it by hand" does not help either:
  # double quotes still expand `$(...)`.
  FORGE_Q=$(printf '%s' "$FORGE_TARGET" | sed "s/'/'\\\\''/g")
  printf "Review the changes with: git diff -- '%s'\n" "$FORGE_Q"
else
  printf '%s is not tracked by git — open it to review the changes\n' "$FORGE_TARGET"
fi
```

### Handing off to implementation

When — and only when — the target was a SuperPowers `plan` (`DOC_TYPE` `plan`,
`DOC_FAMILY` `superpowers`) **and** the final verdict is `READY`, offer the two
ways to execute it:

```
To implement this plan:
  1. superpowers:subagent-driven-development (recommended)
     — a fresh subagent per task, reviewed between tasks
  2. superpowers:executing-plans
     — run the tasks in this session with checkpoints
```

Do not offer this on `NOT READY`, nor for a forge plan.
