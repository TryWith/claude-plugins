# Steps 6 and 7: Review the plan, commit it, finish

Goal: a plan that `/forge:review-design` has read and that is committed as one
file, with every finding answered, and a report that says what was counted and how.

## 2.1 Review it (Step 6)

Call `/forge:review-design` on the plan file (the Skill tool, with the path as the
argument). The path has only the characters `a-z`, `0-9`, `-`, `.` and `/` (1.6
fixed its shape), so it needs no quoting. If the skill is not available, write a
`[blocked]` line (`plan: Step 6`), go to 2.2, and say in the report that the review
did not run.

Because the path has a `plans/` component, the review types the file as a plan, finds
the design from the `**Spec:**` line, and checks in both directions: every
requirement of the design has a task, and no task does more than the design asks.
Findings of that kind come from there. When a plan is `READY` the review also
prints an offer to hand the plan to two other tools. It is not an instruction to
this skill: do not call them. The next step of forge is `/forge:implement`.

**Alone.** Call `/forge:review-design <path>`. It puts the findings to the user as
questions, applies the answers, and re-reviews up to three times. When it returns,
read its last `Verdict:` line (an interactive run prints one per pass; the last is
the run's). A finding the user declined is the user's decision: no line. If the run
fell back to a report with no questions (no question tool), go on as in the chain,
below. Otherwise a finding that is still open and that the user did not answer gets
a `[decide]` line; no further run. Run the checks of 1.8 again, since the review's
edits can break them.

**In the chain.** Call `/forge:review-design <path> --report-only`, then fix what it
reports yourself, for up to three runs in all (the limit review-design itself uses
for its re-reviews). For each run:

1. Read the `Verdict:` line. Test for `NOT READY` first (`READY` is a part of it).
   `READY` ends the loop.
2. Otherwise go through the findings in the order of the report. The report is
   written in the conversation's language, and only a few things in it are fixed:
   `Verdict:` with `READY` or `NOT READY`, `§whole`, the document type, and the
   perspective names (`A Completeness`). The severity words, the disposition words,
   the heading above the findings and the labels of the three lines under each
   finding are translated. The English words below (`Fix now`, `Ask`, `Reject`,
   `Before`, `After`) name positions in the report; they are not strings to search
   for. Read the report by its structure. A finding is a heading line (the severity
   in brackets, the location, the perspective, a dash, and the disposition:
   `[severity] location perspective — disposition`), followed by three labelled lines
   in this order: the problem, the plan's current text, and the proposed text. A
   heading with no dash and no disposition, and one line under it, is a rejection.
   Rejections come after every counted finding, and you skip them: the reviewer
   withdrew them.
   - **Fix now** (the disposition says the text is replaced): open the plan and
     confirm that the current text (`Before`) is there. Apply the proposed text
     (`After`). If it would contradict the design or another task, do not apply it:
     treat the finding as an `Ask`.
   - **Ask** (the proposed text is a list of choices): take the choice listed first,
     which is the reviewer's recommendation, unless the design or the repository's
     own rule says otherwise, in which case take what they say. Apply it so that the
     plan's text agrees with it, and write a `[decide]` line in plain words (`plan:
     Task <n>`, or the section the finding is about). The plan has no table of
     decisions: the line is the record.
   - **A finding that the design is wrong or incomplete**: the plan never edits the
     design. Write a `[decide]` line that names the design row and says that the
     tasks follow the design as it stands.
   - **A finding that you believe is wrong**: open the place it cites and check. If
     it is wrong, leave the text as it is and write a `[decide]` line that says what
     the reviewer claimed and why it does not hold. Never leave a finding
     unanswered.
3. Run the checks of 1.8 again for what you changed, then the next run. A fix is
   not reported as done until the run after it no longer lists the finding.

When the third run is still `NOT READY`, every finding it lists (other than the
rejections) that is still open gets a `[decide]` line (`plan: review 3/3
<section>`). Do not run a fourth time, and do not report the plan as ready. Report
the verdict you read on the last `Verdict:` line, with the run number, and not the
one you expect.

## 2.2 Commit it (Step 7)

1. **Check the branch.** `<owner>/<repo>` is the run's repository, written with
   letters, digits, `.`, `_` and `-` only. With no run, leave `'<owner>/<repo>'` out
   of the second command: `gh` then uses the checkout's repository.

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
   chain: write a `[blocked]` line (`plan: Step 7`) that says which case it was
   (detached HEAD, the default branch, or a default branch that is unknown), leave
   the file uncommitted, and say so in the report.
2. **Write the message in the repository's style.** `git log` above shows it: if
   the subjects follow Conventional Commits, use `docs: add the plan for <topic>
   (#<n>)` (or `update` for an earlier plan); otherwise the same words without the
   prefix. Build the subject only from `<topic>` (checked in 1.6) and `<n>` (digits
   only, the number at the end of the Issue address), never from the Issue title,
   and drop `(#<n>)` when there is no Issue number. If your instructions require an
   attribution line on commits, add it as a final `-m`.
3. **Commit the one file, by name.** Never `git add .`, `git add -A`, `git commit
   -a` or a directory; the worktree may hold other people's work. `--` and the path
   make the commit take only this file, and leave anything else that is staged as it
   is.

   ```bash
   git add -- 'docs/forge/plans/<date>-<topic>.md'
   git commit -m 'docs: add the plan for <topic> (#<n>)' -- 'docs/forge/plans/<date>-<topic>.md'
   ```

   Do not skip hooks (`--no-verify`) and do not change git configuration. If the
   commit fails (a hook refuses it, signing fails), write a `[blocked]` line with
   the reason and stop; do not work around it. For an update where
   `git status --porcelain -- '<path>'` prints nothing, there is nothing to commit:
   say so.
4. Do not push. Pushing belongs to `/forge:finalize`.

## 2.3 Finish (Step 7)

1. **Leave `stage` and `active` as they are.** In the chain, `stage` was written at
   the start and the next skill changes it. Alone, neither file is written.
2. **Report to the user** in the conversation's language, briefly, and say what you
   counted and how:
   - the path of the plan, the design it was built from (its `**Spec at:**`), the
     size of the design and so of the plan, and the commit (the short SHA from `git
     rev-parse --short HEAD`), or why there is none;
   - coverage: how many `T-` IDs of section 11 are in scope, how many are on a
     `Trace rows:` line (the comparison of 1.8, check 1), how many are `out of
     scope` and which IDs are withdrawn, and the decisions that no trace row
     carries and the tasks that carry them;
   - tasks: how many, how many are document tasks against how many `to update:`
     lines (or why there are none), how many were rebuilt and why when an earlier
     plan existed, and how many are withdrawn;
   - shared parts: how many tasks have a check scope other than `none`, how many
     uses in all, and what you searched for and counted;
   - checks: how many rows in all, how many `confirmed`, how many `cannot run here`
     with their gate lines, and what the repository's own checks do before any
     change;
   - answers read from `answers.md`, if the file existed: how many lines, and any
     that matched no row of the design;
   - the review: which skill call you made (alone or `--report-only`), how many
     runs, and the last `Verdict:` line you read; what is open and where it is
     recorded;
   - the `gate.md` lines this skill wrote, by tag, and the path of `gate.md` (or
     that there was no run, and what would have gone into it).

   When you report again, say only what changed.
3. **Stop.** Alone, tell the user the next step (`/forge:implement`, which reads the
   plan) and do not start it. In the chain, return to `/forge:develop`.
