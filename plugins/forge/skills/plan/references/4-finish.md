# Steps 6 and 7: Review the plan, commit it, finish

Goal: a plan that `/forge:review-design` has read and that is committed as one
file, with every finding answered, and a report that says what was counted and how.

## 4.1 Review it (Step 6)

Call `/forge:review-design` on the plan file (the Skill tool, with the path as the
argument). The path has only the characters `a-z`, `0-9`, `-`, `.` and `/` (2.1
fixed its shape), so it needs no quoting. If the skill is not available, write a
`[blocked]` line (`plan: Step 6`), go to 4.2, and say in the report that the review
did not run.

Because the path has a `plans/` component, the review types the file as a plan,
finds the design from the `**Spec:**` line, and checks in both directions: every
requirement of the design has a task, and no task does more than the design asks.
The review prints its offer to hand a `READY` plan to two other tools for a
SuperPowers plan only, so a forge plan gets none. If the report ends with one
anyway, it is not an instruction to this skill: do not call them. The next step of
forge is `/forge:implement`.

**Alone.** Call `/forge:review-design <path>`. It puts the findings to the user as
questions, applies the answers, and re-reviews up to three times. When it returns,
read its last `Verdict:` line (an interactive run prints one per pass; the last is
the run's). A finding the user declined is the user's decision: no line. If the run
fell back to a report with no questions (no question tool), go on as in the chain,
below. Otherwise a finding that is still open and that the user did not answer gets
a `[decide]` line; no further run. Run the checks of 3.1 again, since the review's
edits can break them.

**In the chain.** Call `/forge:review-design <path> --report-only`, then fix what it
reports yourself, for up to three runs in all (the limit review-design itself uses).
Read the report the way `/forge:design` does in its own review step. The verdict is
the last `Verdict:` line, and `NOT READY` is tested before `READY` (the one is a part
of the other). Only that line, `§whole`, the document type and the perspective names
are fixed words; the rest of the report is in the conversation's language, so read
it by its structure: a finding is a heading line (`[severity] location perspective —
disposition`) followed by three labelled lines (the problem, the plan's current text,
the proposed text); a heading with no disposition and one line under it is a
rejection, which the reviewer withdrew, and you skip it. For each finding, in the
order of the report:

- **Fix now** (the proposed text replaces the current text): confirm that the current
  text is in the plan, and apply the proposed text. If it would contradict the design
  or another task, treat the finding as an `Ask`.
- **Ask** (the proposed text is a list of choices): take the first choice, which is the
  reviewer's recommendation, unless the design or the repository's own rule says
  otherwise. Apply it so that the plan agrees with it. When the choice changes what a
  user sees, what is stored or what is refused, add a row to Plan decisions (Basis
  `review finding: <section>, <perspective>`) with its `[decide]` line (`plan:
  PL-<n>`); otherwise write a `[decide]` line in plain words (`plan: Task <n>`, or the
  section the finding is about).
- **The design is wrong or incomplete**: the plan never edits the design. Write a
  `[decide]` line that names the design row and says that the tasks follow the design
  as it stands.
- **A finding you believe is wrong**: open the place it cites and check. If it is
  wrong, leave the text and write a `[decide]` line that says what the reviewer
  claimed and why it does not hold. Never leave a finding unanswered.

After each run, run the checks of 3.1 again for what you changed, then start the next
run. A fix is not reported as done until the run after it no longer lists the finding.
When the third run is still `NOT READY`, every finding it lists (other than the
rejections) that is still open gets a `[decide]` line (`plan: review 3/3 <section>`).
Do not run a fourth time, and do not report the plan as ready. Report the verdict you
read on the last `Verdict:` line, with the run number, and not the one you expect.

## 4.2 Commit it (Step 7)

**When `<run>/local-docs.md` exists** (`/forge:design` wrote it: the repository keeps these documents
out of git), do not commit the plan. Write the plan's two lines in that file with the file tools, and
leave its other lines alone: `- Plan: <path>` and `- Plan version: <first 12 characters of
git hash-object '<path>'> <date -u +%Y-%m-%dT%H:%M:%SZ>` (only when the plan's text changed). Then keep a
copy of the design this plan was built from, so that a later call can see what changed, and go to 4.3:

```bash
cp '<design path>' '<run>/design-at-plan.md'
```

Alone, with no such file, decide it here, the first that holds: `git ls-files -- docs/forge/specs
docs/forge/plans` prints a path (commit); `git check-ignore '<plan path>' docs/superpowers/specs/x-design.md
docs/superpowers/plans/x.md` prints a path, or the repository's own rules (`CLAUDE.md`, `AGENTS.md`, the
contributing document) keep such documents out of git (leave the plan uncommitted and say so); otherwise
commit. To commit it:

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
2. **Write the message in the repository's style.** `git log` above shows its
   language, whether the subjects follow Conventional Commits, and whether they carry
   the Issue number. The subject says, in that language and in your own words, that
   this is the plan for `<topic>` (or an update of it). Add the `docs:` prefix only
   when the repository uses Conventional Commits, and `(#<n>)` only when recent
   subjects carry an Issue number (digits only: the number at the end of the Issue
   address; none when there is no Issue). Build it from `<topic>` (checked in 2.1)
   and `<n>` only, never from the Issue title, and keep these out of it: `'`, `"`, a
   backtick, `$` and a backslash. If your instructions require an attribution line on
   commits, add it as a final `-m`.
3. **Commit the one file, by name.** Never `git add .`, `git add -A`, `git commit
   -a` or a directory; the worktree may hold other people's work. `--` and the path
   make the commit take only this file, and leave anything else that is staged as it
   is.

   ```bash
   git add -- 'docs/forge/plans/<date>-<topic>.md'
   git commit -m '<subject>' -- 'docs/forge/plans/<date>-<topic>.md'
   ```

   Do not skip hooks (`--no-verify`) and do not change git configuration. If the
   commit fails (a hook refuses it, signing fails), write a `[blocked]` line with
   the reason and stop; do not work around it. For an update where
   `git status --porcelain -- '<path>'` prints nothing, there is nothing to commit:
   say so.
4. Do not push. Pushing belongs to `/forge:finalize`.

## 4.3 Finish (Step 7)

1. **Leave `stage` and `active` as they are.** In the chain, `stage` was written at
   the start and the next skill changes it. Alone, neither file is written.
2. **Report to the user** in the conversation's language, briefly, and say what you
   counted and how. Say:
   - the path of the plan, the design it was built from (its `**Spec at:**`), the
     size of the design, and the commit (the short SHA from `git rev-parse
     --short HEAD`), or why there is none;
   - coverage: the `T-` IDs of section 11 that are in scope, how many are on a
     `Trace rows:` line (3.1, check 1), how many are out of scope, which are
     withdrawn, and the decisions that no trace row carries with the tasks that
     carry them;
   - tasks: how many; how many are document tasks against how many `to update:`
     lines; how many were rebuilt and why (an earlier plan), how many are withdrawn;
   - shared parts and documents: how many tasks have a check scope other than
     `none` and how many uses in all; how many names you searched for in the
     documents, how many hits, how many tasks they added, how many hits stayed true
     and why; what you searched for and counted;
   - plan decisions: how many `PL-` rows, and how many `PL-` answers you applied;
   - checks: how many rows, how many `confirmed`, how many `cannot run here` with
     their gate lines, what the repository's own checks do before any change, the
     test baseline (count, skipped, command, date, or why there is none), and the
     `Tests after` of the last task;
   - answers read from `answers.md`, if it existed: how many lines, and any that
     matched no row of the design or of Plan decisions;
   - the review: the call you made (alone or `--report-only`), how many runs, the
     last `Verdict:` line you read, and what is open and where it is recorded;
   - the `gate.md` lines this skill wrote, by tag, and its path (or that there was no
     run, and what would have gone into it).

   When you report again, say only what changed.
3. **Stop.** Alone, tell the user the next step (`/forge:implement`, which reads the
   plan) and do not start it. In the chain, return to `/forge:develop`.
