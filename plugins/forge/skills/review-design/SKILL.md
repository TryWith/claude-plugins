---
name: review-design
description: Review a design document (a spec or a plan, written by forge's design and plan skills or by SuperPowers) and judge whether it is ready for implementation. For a forge document it also checks that every row of the trace table is carried.
argument-hint: "[<path>] [--report-only]"
---

# /forge:review-design

Review a design document — a spec or a plan — against ten perspectives, and
report whether it is ready for implementation. It reads two families of
document, which Section 2 tells apart: forge's (`/forge:design` writes specs
under `docs/forge/specs/`, `/forge:plan` plans under `docs/forge/plans/`) and
SuperPowers' (`superpowers:brainstorming`, `superpowers:writing-plans`). Section
3 adds six checks. Four run on any document: input limits and error responses,
combinations of data states, documents and API definitions the change makes
untrue, and who else uses the shared code that changes. The fifth, that every
row of the trace table is carried, runs on a forge document only; when the table
cannot be found it is skipped and the report says so in one line — never a
failure. The sixth, that the test cases are enough, runs on a forge spec that lists
them.

```
/forge:review-design [<path>] [--report-only]
```

- **Default: interactive.** Print the verdict and the per-perspective counts,
  put the findings to the user one at a time as multiple-choice cards, apply the
  answers in one batch, and re-review after each round (up to three).
- **`--report-only`**: never write to the target file and never put a finding to
  the user *as a question*; the full report is the whole output. A run falls back
  to this on its own when the AskUserQuestion tool is not available (a CI job, a
  hook, `claude -p`).
- **`--fix`** is accepted and changes nothing.

The verdict **formula** (Section 4) is the same in both modes, but only an
interactive run can resolve an `Ask` or be told where a missed companion spec
lives (Section 6), so one document can be `NOT READY` report-only and `READY`
interactively. Gate on the report-only run.

Target resolution runs first and is the one place a report-only run can still
ask, at most one question per unresolved dimension. It asks nothing when
`<path>` is **given** and **self-typing**: it has a `specs/` or a `plans/`
component, or a filename ending in `-design.md`, and does **not** carry both a
`specs/` and a `plans/` component. It asks when the path matches none of those
or carries both, when `<path>` is omitted and the search finds several
candidates it cannot rank, and always when the candidate came from Stage 3 or
from Stage 2's `*design*` / `*plan*` guess patterns.

**For unattended use, pass an explicit, self-typing `<path>` and
`--report-only`** — for example
`docs/forge/specs/2026-08-29-foo-design.md --report-only`. Only then is the whole
run non-interactive.

## How this command is laid out

Work through the steps in order. Each names one file under `references/`,
relative to this skill's base directory: read it **in full** before acting on
it. "Section n" in any file is found through the table below.

1. **Resolve the target.** Read `references/1-resolve.md`.
2. **Review the document, then challenge every finding.** Read
   `references/2-review.md`. No finding reaches step 3 unchallenged.
3. **Judge and report.** Read `references/3-verdict.md`. Its *Where to stop*
   decides whether the run ends with the full report (`INTERACTIVE` is `0`)
   or prints the compact header and continues to the cards (`INTERACTIVE`
   is `1`).
4. **Put the findings to the user, apply, re-review** — when `INTERACTIVE`
   is `1`. Read `references/4-fix.md`. A report-only run opens it for one thing
   only: to print Section 8's *Handing off to implementation* block when *Where
   to stop* sends a `READY` SuperPowers plan there. A forge plan gets no such
   block.

| Section | File |
|---|---|
| Section 1: Arguments | `references/1-resolve.md` |
| Section 2: Target resolution | `references/1-resolve.md` |
| Section 3: Review perspectives | `references/2-review.md` |
| Section 4: Triage and verdict | `references/3-verdict.md` |
| Section 5: Report | `references/3-verdict.md` |
| Section 6: Putting findings to the user | `references/4-fix.md` |
| Section 7: Applying changes | `references/4-fix.md` |
| Section 8: Re-review and exit | `references/4-fix.md` |
