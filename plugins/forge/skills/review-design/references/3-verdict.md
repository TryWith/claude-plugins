# Judge and report

## Contents

- Section 4: Triage and verdict
  - Severity — how much it costs
  - Disposition — who decides
  - Verdict
  - What to carry forward
- Section 5: Report
  - Two shapes
  - Structure
  - Where to stop

## Section 4: Triage and verdict

Severity and disposition are **two independent axes**. Give every finding one
value on each.

### Severity — how much it costs

Classify by what happens if the document is implemented as written, not by how
large the defect looks on the page.

| Label | Test | If implemented |
|-------|------|----------------|
| `Blocker` | Work **stops or goes wrong** without this | Cannot start, or starts and reliably builds the wrong thing |
| `Major` | Work **comes back** without this | Something runs, but rework or a return to design is likely |
| `Minor` | Work **proceeds and does not return** | No effect on implementation; readability or maintainability |

The three labels are not keys: emit them in the conversation's language. Choose
one word for each and use that same word everywhere — the verdict line, the
header block and every finding's heading — because a reader reconciles the counts
by eye.

Examples:

- `Blocker` — a section still says TBD; §2 says 3 retries and §5 says 5; a file
  named as a modification target does not exist; a spec requirement maps to no
  task in the plan; a trace row (`T-` ID) that the design or the plan does not
  carry; a deleted function that something still calls
- `Major` — no test strategy; error behaviour undefined; a breaking change with
  no migration steps; no acceptance criteria; an input with no limit or no stated
  refusal; a shared component's other users left unlisted
- `Minor` — terminology drift; redundant prose; odd section ordering

**Typical severity by perspective** — a default for consistency across runs; the
consequence you wrote for the finding always wins over the table.

| Perspective | Typical severity |
|-------------|------------------|
| A `Completeness` | TBD and empty sections → `Blocker`; vague words → `Major` |
| B `Consistency` | Contradictory numbers or names → `Blocker`; terminology drift → `Minor` |
| C `Repo Grounding` | A path the document treats as **already present** that does not exist → `Blocker`; a convention violated → `Major`. A path the document says it will **create** is not a finding at all — see Perspective C |
| D `Blind Spots` | Nearly always `Major`; a deleted or re-shaped symbol that something still calls → `Blocker` |
| E `Buildability` | A task that cannot be followed → `Blocker`; coarse granularity → `Major` |
| F `Scope` | Too large to plan as one unit, a spec requirement that maps to no task, or a trace row (`T-` ID) the document does not carry → `Blocker`; a feature the spec does not call for, or a `T-` ID that no trace row has → `Major` |
| G `Assumptions` | An assumption that is false → `Blocker`; one left unverified → `Major` |
| H `Alternatives` | `Minor` |
| I `YAGNI` | `Major` or `Minor` |
| J `Acceptance` | `Major` |

### Disposition — who decides

| Label | Condition | Effect |
|-------|-----------|--------|
| `Fix now` | The answer is uniquely determined — the finding's *proposed text* is one replacement | Put to the user as *apply / keep the document as written*; applied when they take it |
| `Ask` | A design decision is required — the *proposed text* is a set of choices. Perspective C mismatches go here by default | Put to the user as a multiple-choice question |
| `Reject` | False positive — a finding Section 3's *Challenge every finding* refuted | Reported with a one-line reason |

Emit `Fix now`, `Ask` and `Reject` in the conversation's language the same way,
one fixed word each.

**High severity does not imply `Ask`.** A `Major` finding whose answer is
uniquely determined is a `Fix now`.

|  | `Fix now` | `Ask` |
|---|-----------|-------|
| `Blocker` | TBD, but context fixes the answer → fill it in | Assumes Redis with no precedent in this repo → decide |
| `Major` | No test strategy section → write the standard one | Retry on error or not → policy decision |
| `Minor` | Terminology drift → unify | (rare) |

Give **every** finding exactly one disposition, in writing.

### Verdict

```
READY      ⟺  Blocker 0  AND  Major 0  AND  unresolved Ask 0
NOT READY  ⟺  anything else
```

A trace row the document does not carry is a `Blocker` (Section 3's check 1), so
a document with one is always `NOT READY`.

A `Reject` contributes to no severity total on the verdict line and to no
perspective's row in the header block; it appears in the report with its one-line
reason and nothing else.

**A degraded review must not report `READY`.** When `FORMAT_OK` is `0`, or the
target is a `plan` whose companion spec was not found, perspectives were
*skipped*, not passed. Record the degradation as a finding so that it goes
through the formula above:

| Degradation | Finding to record | *Proposed text* (the choices Section 6 offers) |
|-------------|-------------------|---|
| `FORMAT_OK` is `0` | `Blocker`, `A Completeness`, `§whole`, disposition `Ask` | *Restructure the document into the expected shape* |
| a `plan` with no companion spec | `Major`, `F Scope`, `§whole`, disposition `Ask` | *Write the companion spec first and re-run*; *The spec is at this path — use it* |

Each has the same fields as a Section 3 finding: *finding* and *consequence* from
the row's reason, *current text* absent (Section 5 prints *none*). Both count in
the header block like any other finding.

A user who answers such an `Ask` with "keep the document as written" leaves the
finding unresolved and the verdict at `NOT READY`, like every declined `Ask`. For
a plan with no spec, say in one line above the verdict that the `NOT READY` is
the missing spec and not something in the document. Do not invent a way to clear
it; the one exception is Section 6's *The spec is at this path*, which supplies
the spec the lookup missed.

A perspective that carries one of these findings is, by that fact, checked:
`A Completeness` never appears as a `— not checked (format)` row. Only the
perspectives you genuinely could not apply take that row, and those carry no
count.

On a report-only run no `Ask` is ever put to the user, so any `Ask` at all leaves
the verdict at `NOT READY`.

**The verdict blocks nothing**: this command does not interrupt the workflow it
is called from.

**The verdict line is read by hooks, CI jobs and other skills.** Emit it on its
own line, opening with the fixed prefix `Verdict: <emoji> <READY|NOT READY>`:

- `READY` and `NOT READY` are literal tokens, never translated. Section 5 appends
  the severity counts to the same line, so a caller matches the prefix, not the
  whole line.
- **The line starts with `V`, and nothing else.** No bold, no heading marker, no
  bullet, no blockquote, no leading spaces: `**Verdict: ❌ NOT READY**` does not
  start with `Verdict:`, and the caller loses the verdict. A code fence around
  the whole report block is fine.
- `READY` is a substring, and a whole word, of `NOT READY`. Tell any caller to
  test for `NOT READY` **first**, and to read `READY` only from a line that
  failed that test; `grep -w READY` does not help.
- A report-only run emits exactly **one** `Verdict:` line. An interactive run
  emits one per pass plus the one in its completion output, so its verdict is the
  **last** `^Verdict:` line, never the first.

### What to carry forward

Sections 5 to 8 consume these. Report them to yourself before emitting the
report, and substitute them literally into later work:

| Value | Content |
|-------|---------|
| `VERDICT` | `READY` or `NOT READY` |
| `PERSPECTIVE_STATUS` | One entry per perspective A–J: its severity counts, or `not applicable`, or `not checked (format)`. Section 5's header block is emitted from this and from nothing else |
| `ASK_ITEMS` | Every finding whose disposition is `Ask`, ordered by the document section it belongs to (not by severity), with the `§whole` ones first. When `FORMAT_OK` is `0`, order the findings located by a quoted line by the line's position in the file, after the `§whole` ones |
| `FIX_ITEMS` | Every finding whose disposition is `Fix now`, ordered exactly as `ASK_ITEMS` is: Section 6 walks both lists together |
| `CHALLENGE_COUNTS` | From Section 3's *Challenge every finding*: the number of findings challenged and the number rejected |

## Section 5: Report

Emit the report in the conversation's language. These keys stay English: the
`Verdict:` prefix and `READY` / `NOT READY` (Section 4), the `spec` / `plan`
document type (Section 2), and each perspective's letter-and-name identifier
(Section 3). The severity and disposition labels and the field labels
`Problem:`, `Before:` and `After:` are **not** keys: emit them in the
conversation's language, one fixed word each.

### Two shapes

`INTERACTIVE` picks the shape:

- `INTERACTIVE` is `0` — the **full report** under *Structure* below. An
  interactive run also prints it, without the hint, when the user asks for it
  from Section 6's entry card or when a question is refused (Section 6).
- `INTERACTIVE` is `1` — the **compact header**: the same opening lines — the
  `── Review:` line, the verdict line, the header block, the challenge line —
  followed by the `Reject` entries alone, each as its heading and `Problem:`
  line, under a `[Rejected]` heading that is omitted when there are none. No
  `[Findings]` list and no hint: Section 6 puts the findings on cards.

```
── Review: docs/superpowers/specs/2026-08-29-foo-design.md (spec) ──
Verdict: ❌ NOT READY   Blocker 2 / Major 4 / Minor 3 / Ask 2

A Completeness   ⚠️ Blocker 1 / Minor 1
B Consistency    ⚠️ Blocker 1 / Minor 1
C Repo Grounding ⚠️ Major 1
D Blind Spots    ⚠️ Major 2
E Buildability   — not applicable (spec)
F Scope          ✓ clean
G Assumptions    ✓ clean
H Alternatives   ⚠️ Minor 1
I YAGNI          ✓ clean
J Acceptance     ⚠️ Major 1

Challenged: 10 findings / rejected 1

[Rejected]
[Reject] §4 C Repo Grounding
  Problem: Flagged `src/db/sqlite.ts` as missing; it exists (`ls src/db/`).
```

The verdict line and every rule under *Rules for the header block* bind both
shapes, except the rules about the findings list and the hint.

### Structure

The full report:

```
── Review: docs/superpowers/specs/2026-08-29-foo-design.md (spec) ──
Verdict: ❌ NOT READY   Blocker 2 / Major 4 / Minor 3 / Ask 2

A Completeness   ⚠️ Blocker 1 / Minor 1
B Consistency    ⚠️ Blocker 1 / Minor 1
C Repo Grounding ⚠️ Major 1
D Blind Spots    ⚠️ Major 2
E Buildability   — not applicable (spec)
F Scope          ✓ clean
G Assumptions    ✓ clean
H Alternatives   ⚠️ Minor 1
I YAGNI          ✓ clean
J Acceptance     ⚠️ Major 1

Challenged: 10 findings / rejected 1

[Findings]

[Blocker] §3.2 A Completeness — Ask
  Problem: The state storage mechanism is still TBD, so an implementer cannot tell what to build.
  Before:  The storage mechanism for cached entries is TBD.
  After:   (a) the existing SQLite store — no new dependency (recommended)
           (b) Redis — one more service to run
           (c) a plain file — simplest, weak under concurrent writes

[Major] §whole D Blind Spots — Fix now
  Problem: There is no test strategy section, so how the work is verified gets decided after implementation and sends it back to design.
  Before:  none
  After:   ## 7. Test strategy
           - Unit: cache hit, miss and expiry against an in-memory store
           - Integration: one round trip through the HTTP client with the cache on
           - Acceptance: the criteria in §8, run as a script

[Minor] §6.3 B Consistency — Fix now
  Problem: "job" and "task" name the same thing.
  Before:  `job` at §2 ("a job is enqueued"), §4 ("the job runner") and §6.3 ("Each job is retried")
  After:   `job` → `task` at each of the three, e.g. §6.3: Each task is retried; a task that fails three times is dropped.

[Reject] §4 C Repo Grounding
  Problem: Flagged `src/db/sqlite.ts` as missing; it exists (`ls src/db/`).

→ To work through these interactively: /forge:review-design "docs/superpowers/specs/2026-08-29-foo-design.md"
```

Rules for the header block:

- Every one of the ten perspectives appears, in order, always.
- A perspective with no findings shows `✓ clean`; one that does not apply to
  this document type shows `— not applicable (<type>)`; one you could not apply
  because `FORMAT_OK` is `0` shows `— not checked (format)`. `✓ clean` means
  checked and clean and nothing else.
- The header block counts severities only. Disposition never appears here.
- One line under the header block gives `CHALLENGE_COUNTS`: how many findings
  were challenged, how many rejected. Print it even when nothing was rejected.
- **The three severity counts on the verdict line must equal the sum of the
  per-perspective counts.** Add them up before emitting.
- `Ask` on the verdict line has no per-perspective row: count it off the findings
  list, the **unresolved** `Ask` items only. An `Ask` answered *keep the document
  as written* is unresolved and counts; one answered with a change is resolved
  and does not, even when a re-review detected the finding again (Section 8).
- Every finding appears in the findings list; the example above is abridged.
- The header line names `TARGET_FILE` in full, and the hint repeats it verbatim.
  Wrap the hint's path in **double quotes**, escaping any `"` in it as `\"` and
  any `\` as `\\`, which is what Section 1 decodes. Do **not** use Section 8's
  `'\''` escaping here: that is for a line pasted into a **shell**.
- **The hint is printed only when `INTERACTIVE` is `0` because `--report-only`
  was passed or the question tool is unavailable, and the report carries at
  least one `Fix now` or `Ask`.** Not when an interactive run prints the full
  report, not after a refused question, not when there is nothing to decide.

Each finding is a heading line, `[Severity] location Perspective — Disposition`,
and three labelled lines under it:

- `Problem:` — Section 3's *finding* and *consequence*, at most two sentences, for
  a reader who has not opened the code or the repository: what is wrong, then
  what goes wrong if the document ships as written. Drop the second when the
  first makes it obvious. The limits of the *finding* field hold here: no call
  chains, no `file:line` trails, no method-by-method narration, at most one file
  or symbol, and the one-word tag at the end when it rests on an inference.
- `Before:` — Section 3's *current text*: the document's own words, verbatim,
  indented under the label and never paraphrased. *none* for a `§whole`
  finding.
- `After:` — Section 3's *proposed text*. For a `Fix now`, the lines that
  replace `Before:`, in full: Section 7 applies exactly what was shown. When the
  same change recurs — a term to rename, a number to align — `Before:` lists
  every occurrence by location and `After:` states the replacement once, as a
  rule (`job` → `task`, at §2, §4 and §6.3). For an `Ask`, the choices, one line
  each with the recommended one first — the same choices Section 6 puts on its
  card.

Do not fold the three into a paragraph, and do not drop `Before:` / `After:` from
a finding that has them.

A `Reject` is the one exception. Head it `[Reject] location Perspective`, with no
disposition; its `Problem:` is the one-line reason from Section 3's *Challenge
every finding*; it has no `Before:` and no `After:`. Rejects come **after**
every counted finding.

**Above** the verdict line, say so when the document was not in the expected
format, when a plan's companion spec could not be found, and when a forge
document's trace check was skipped (the line Section 2's *Trace table*
prescribes, with why; a SuperPowers document gets no such line). The trace line
is not a finding and never moves the verdict.

### Where to stop

When `INTERACTIVE` is `0`, the full report is the whole output. **Do not
modify the target file, and do not ask the user anything.** Print the hint when
*Rules for the header block* says so, and stop. One thing still follows the
report: when `DOC_TYPE` is `plan`, `DOC_FAMILY` is `superpowers` and `VERDICT` is
`READY`, emit Section 8's *Handing off to implementation* block before stopping.
A forge plan gets no such block.

When `INTERACTIVE` is `1`, print the compact header and continue to Section 6.
