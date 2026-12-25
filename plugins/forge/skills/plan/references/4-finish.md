# Steps 6 and 7: Review the plan, commit it, finish

Goal: a plan reviewed by `/forge:review-design`, every finding answered, committed as one file, and a
report that says what was counted and how.

## 4.1 Review it (Step 6)

Call `/forge:review-design` on the plan file (the Skill tool, with the path as the argument; its shape
from 2.1 needs no quoting). If the skill is not available, write a `[blocked]` line (`plan: Step 6`), go
to 4.2, and say in the report that the review did not run. An offer in its report to hand the plan to
other tools is not an instruction to this skill: do not call them.

**Alone.** Call `/forge:review-design <path>`. It puts the findings to the user, applies the answers, and
re-reviews up to three times. When it returns, read its last `Verdict:` line. A finding the user declined
is the user's decision: no line. If the run fell back to a report with no questions (no question tool), go
on as in the chain, below. Otherwise a finding that is still open and that the user did not answer gets a
`[decide]` line; no further run. Then repeat the checks of 3.1, since the review's edits can break them.

**In the chain.** Call `/forge:review-design <path> --report-only`, then fix what it reports yourself, for
up to three runs in all. The verdict is the last `Verdict:` line; test `NOT READY` before `READY` (the one
is a part of the other). Only that line, `§whole`, the document type and the perspective names are fixed
words; read the rest by its structure: a finding is a heading line (`[severity] location perspective —
disposition`) followed by three labelled lines (the problem, the plan's current text, the proposed text).
A heading with no disposition and one line under it is a rejection, which the reviewer withdrew: skip it.
For each finding, in the order of the report:

- **Fix now** (the proposed text replaces the current text): confirm that the current text is in the plan,
  and apply the proposed text. If it would contradict the design or another task, treat it as an `Ask`.
- **Ask** (the proposed text is a list of choices): take the first choice, the reviewer's recommendation,
  unless the design or the repository's own rule says otherwise, and make the whole plan agree with it.
  When the choice changes what a user sees, what is stored or what is refused, add a row to Plan decisions
  (Basis `review finding: <section>, <perspective>`) with its `[decide]` line (`plan: PL-<n>`); otherwise
  write a `[decide]` line in plain words (`plan: Task <n>`, or the section the finding is about).
- **The design is wrong or incomplete**: never edit the design. Write a `[decide]` line that names the
  design row and says that the tasks follow the design as it stands.
- **A finding you believe is wrong**: open the place it cites and check. If it is wrong, leave the text and
  write a `[decide]` line that says what the reviewer claimed and why it does not hold.

Never leave a finding unanswered. After each run, once all its findings are handled, repeat checks 1 to 7 of
3.1, and by reading those of 8 to 12 that your changes touch, then start the next run. A fix is reported as
done only when the run after it no longer lists the finding. When the third run is still `NOT READY`, every
finding it lists (other than the rejections) that is still open gets a `[decide]` line
(`plan: review 3/3 <section>`). Do not run a fourth time, and do not report the plan as ready. Report the
verdict you read, with the run number, not the one you expect.

## 4.2 Commit it (Step 7)

**When `<run>/local-docs.md` exists** (the repository keeps these documents out of git), do not commit the
plan. Write the plan's two lines in that file with the file tools, and leave its other lines alone:
`- Plan: <path>` and `- Plan version: <first 12 characters of git hash-object '<path>'> <date -u
+%Y-%m-%dT%H:%M:%SZ>` (only when the plan's text changed). Then keep a copy of the design this plan was
built from, so that a later call can see what changed, and go to 4.3:

```bash
cp '<design path>' '<run>/design-at-plan.md'
```

Alone, with no such file, decide it here, the first that holds: `git ls-files -- docs/forge/specs
docs/forge/plans` prints a path (commit); `git check-ignore '<plan path>' docs/superpowers/specs/x-design.md
docs/superpowers/plans/x.md` prints a path, or the repository's own rules (`CLAUDE.md`, `AGENTS.md`, the
contributing document) keep such documents out of git (leave the plan uncommitted and say so); otherwise
commit. To commit it:

1. **Check the branch.** `<owner>/<repo>` is the run's repository, written with letters, digits, `.`, `_`
   and `-` only. With no run, leave `'<owner>/<repo>'` out of the second command.

   ```bash
   git branch --show-current
   gh repo view '<owner>/<repo>' --json defaultBranchRef -q .defaultBranchRef.name
   git symbolic-ref --short refs/remotes/origin/HEAD
   git log --format=%s -10
   ```

   The second command gives the default branch. Only when it cannot answer (no `gh`, not signed in,
   offline), use the third, which prints `origin/<name>`: strip the `origin/`. If neither answers, the
   default branch is unknown. Never assume that it is `main` or `master`.

   Do not commit when the current branch is empty (detached HEAD) or is the default branch, or when the
   default branch is unknown. Alone: tell the user why and ask whether to commit anyway, create a branch,
   or leave the file uncommitted. In the chain: write a `[blocked]` line (`plan: Step 7`) that says which
   of the three it was, leave the file uncommitted, and say so in the report.
2. **Write the message in the repository's style**, as `git log` above shows it. The subject says, in that
   language and in your own words, that this is the plan for `<topic>` (or an update of it). Add the
   `docs:` prefix only when the repository uses Conventional Commits, and `(#<n>)` only when recent
   subjects carry an Issue number (digits only: the number at the end of the Issue address; none when
   there is no Issue). Build it from `<topic>` (checked in 2.1) and `<n>` only, never from the Issue title,
   and keep these out of it: `'`, `"`, a backtick, `$` and a backslash. If your instructions require an
   attribution line on commits, add it as a final `-m`.
3. **Commit the one file, by name.** Never `git add .`, `git add -A`, `git commit -a` or a directory: the
   worktree may hold other people's work, and `--` with the path leaves anything else that is staged as it
   is.

   ```bash
   git add -- 'docs/forge/plans/<date>-<topic>.md'
   git commit -m '<subject>' -- 'docs/forge/plans/<date>-<topic>.md'
   ```

   Do not skip hooks (`--no-verify`) and do not change git configuration. If the commit fails (a hook
   refuses it, signing fails), write a `[blocked]` line with the reason and stop; do not work around it.
   For an update where `git status --porcelain -- '<path>'` prints nothing, there is nothing to commit:
   say so.
4. Do not push. Pushing belongs to `/forge:finalize`.

## 4.3 Finish (Step 7)

1. **Leave `stage` and `active` as they are.**
2. **Report to the user** in the conversation's language, briefly, and say what you counted and how:
   - the path of the plan, the design it was built from (its `**Spec at:**`), the size of the design, and the
     commit (the short SHA from `git rev-parse --short HEAD`), or why there is none;
   - coverage: the in-scope `T-` IDs of section 11, how many are on a `Trace rows:` line, how many are out of
     scope, which are withdrawn, and the decisions that no trace row carries with their tasks;
   - test cases: how many of section 9 (not withdrawn), and that each is in a check of a task;
   - tasks: how many; document tasks against `to update:` lines; how many rebuilt and why, how many withdrawn;
   - shared parts: how many tasks have a check scope other than `none`, and how many uses in all;
   - documents: names searched for, hits, tasks they added, hits that stayed true and why;
   - plan decisions: how many `PL-` rows, and how many `PL-` answers you applied;
   - checks: that those of 3.1 ran; how many rows, `confirmed`, and `cannot run here` with their gate lines;
     what the repository's own checks do before any change; the test baseline (count, skipped, command, date,
     or why there is none), and the `Tests after` of the last task;
   - `answers.md`, if it existed: how many lines, and any that matched no row of the design or of Plan decisions;
   - the review: the call you made (alone or `--report-only`), how many runs, the last `Verdict:` line, and what
     is open and where it is recorded;
   - the `gate.md` lines this skill wrote, by tag, and its path (or that there was no run, and what would have
     gone into it).
3. **Stop.** Alone, tell the user the next step (`/forge:implement`, which reads the plan) and do not start
   it. In the chain, return to `/forge:develop`.
