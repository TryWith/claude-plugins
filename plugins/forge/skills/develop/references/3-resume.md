# Picking a run up again, and the log it keeps

Goal: after a summary of the conversation, or in a new session, or when the person calls
`/forge:develop` again after a stop, find the place the run reached and go on from there, without doing
over a step that already left its result. `<run>` is the run directory.

## 3.1 The log

`<run>/develop/log.md` is this skill's own record of what it did and what the person decided. Append
one line each time something ends (never edit an earlier line). It holds only fixed words, numbers, SHAs,
times and IDs, so `printf` may write it. A step that had nothing to do still logs its line, with
`skipped` in place of the detail. The time comes from `date -u +%Y-%m-%dT%H:%M:%SZ`:

```
- <time> start
- <time> done <step>                    step: trace, design, plan, implement, finalize, verify or watch
- <time> back <step> <IDs>              a fix request sent the run back to <step>
- <time> return <n>                     the n-th way back from watch to verify in this pass (1.7)
- <time> gate <sha>                     the gate report for <sha> was given
- <time> approved <sha> merge=<none|squash|merge|rebase> issues=<follow-up numbers|none> restore=<ledger rows|none> skip=<write-back targets|none> ready=<yes|no>
- <time> status <state>                 forge/verify after the gate: success, unchanged or skipped
- <time> ready <done|skipped>
- <time> ci <passed|none|known|failed|waiting|skipped>   the CI after the approval (2.5, 2.11)
- <time> wrote <k>                      write-back target <k> done (its list is develop/writeback-<k>.md)
- <time> body-links
- <time> issue <k>=#<number>
- <time> restored <ledger rows>
- <time> merged
- <time> retro
- <time> closed
```

`approved` is the record of what the person decided, so that a new session does not have to ask again.

A step counts as done only when both hold: the last `done <step>` line comes after the last `back` line
that names that step or an earlier one, and the step's durable result is there now (the table of
`references/1-run.md`, 1.5). A `back <step>` line voids the `done` lines of that step and of every
later one. The log alone never makes a step done: a `done` line with no result behind it (a commit that
was reset, evidence for another head) is not done. In a fix pass (after a `back` line, before the next
`gate` line) design after `back design`, and plan after `back design` or `back plan`, also need a
commit of their document after the last `gate` line (the notes under the table of 1.5, which also say
what counts when the documents are kept out of git): the older
committed version proves nothing. A design that a `back plan` left alone needs no new commit.

## 3.2 When this applies

`references/1-run.md` (1.2) sends a call here when exactly one run is live and it is this Issue's (or,
with no argument, the only one). Also here: any time the conversation was summarized in the middle of a
run. After a summary, do this before you act on the person's last message, then read their message
against where the run is.

Another live run, or several: stop (1.2). That stop is the only one for this case.

## 3.3 Read where the run is

With the Read tool, from `<run>`: `active`, `stage`, `progress.md`, `gate.md`, `answers.md`,
`approval`, `evidence/latest`, `develop/log.md`. Any may be missing. Then:

1. **The branch.** `git branch --show-current` must equal `branch` in `active`. If it does not, and
   `git status --porcelain` prints nothing (leave out the two paths of `<run>/local-docs.md`, when it
   exists: they are meant to be untracked), `git switch '<branch>'`; if the tree has changes, stop and say
   so: they may be someone's work, and the skills below commit with it.
2. **The PR.** When `pr` in `active` is `null` and `stage` is `verify`, `watch`, `gate`, `approved` or
   `retro`, finalize has made the PR and its number was not written down: look it up (1.3, step 5) and,
   if there is exactly one, write its number into `active` (change only `pr`); otherwise stop.
3. **The head**, when `pr` is a number: run the head check (`SKILL.md`). Do this before every case below
   that depends on a commit.
4. Do not call the skills "to see what they say". Read the files; call a skill only for the step that is
   not done.

## 3.4 Where to continue

Choose by `stage`, then check it against the files. When `stage` is missing, empty or not one of the
words, ignore it and start from the table's first step that is not done.

| `stage` | What to do |
|---|---|
| `trace`, `design`, `plan`, `implement` | Walk the table of 1.5 from the first step. A step that is done (3.1) is skipped. The first step that is not done is called now: the skill finds its own place (a task table, a design file, a plan) and finishes it. Then carry on down the chain. |
| `finalize` | Decide from what is on disk, as 1.6 does, in this order. A stop of finalize in `gate.md` (the `grep` of 1.6, step 2), or `localHead` different from `prHeadSha`, or `pr` in `active` still `null`, or `<run>/finalize/deferred.md` not empty (the findings that finalize had still to post on the PR), or `<run>/local-docs.md` naming a path that is still in the last commit (`git ls-tree -r --name-only HEAD -- '<design path>' '<plan path>'` prints it: it was to leave git): finalize did not finish. Call `/forge:finalize <n>` again (it is resumable: it finds the commits, the PR and the evidence that exist and goes on from there; a commit it already verified is not verified again; a stop line is its own, and it replaces it), then 1.6. Otherwise 1.6, step 4: it also finds a result that was not yet put on the PR. |
| `verify`, `watch` | Read only the log lines after the last `start` or `back` line: the `done` lines before it belong to an earlier pass. Head check. Verified, and those lines do not hold a `done finalize` with a `done verify` after it: do what the row `finalize` says (finalize writes `stage` `verify` through its own call, so it may not have finished, and the result may not be on GitHub yet). Verified, and they hold a `done watch` after the last of their `done verify`, `return` and `gate` lines: go to the gate. Verified and no such line: call `/forge:watch <pr>` (it keeps its state in `<run>/watch/`) and go on with 1.7. Stale or none: 1.7 (verify, then watch). Unknown: stop. |
| `gate` | When `<run>/local-docs.md` names a path that is still in the last commit (the `git ls-tree` command of the `finalize` row prints it), the person asked at the gate to take it out and the session ended: log `back finalize`, write `stage` `finalize`, and go on there. Otherwise: head check. Not verified: 1.7. Verified: when the person's last message answers a question or the last message of this gate, read it as 2.3 says and record it first. Then, when `<run>/develop/gate-questions.md` names this commit, say in one line where you are and go on with its first question that has no answer; all answered: 2.4 when an answer asks for a change that is not marked as handled, else the last message of 2.2. Otherwise give the gate report again (2.1, 2.2). If the person has this conversation's earlier report in front of them, say only what changed since it (the last `gate` line of the log names that commit); in a new session, give the whole report. If the person's last message is already a reply to that report, read it as 2.3 says. |
| `approved` | `approval` must exist; if it does not, the stage is wrong: go back to `gate`. Compare `sha` in `approval` with the PR head. Different: the approval no longer covers the head. Move `approval` aside as `approval.<YYYYMMDD-HHMMSS>` (never delete it), run 1.7, and report a new gate (2.1, 2.2); the log lines of write-backs, restores and Issues stay true and are not redone, and the new report says so. The same: carry on at 3.5. |
| `retro` | `approval` must exist (if it does not, the stage is wrong: go back to `gate`). Do not merge here: the merge comes before this stage, and the log says whether it happened. Call `/forge:retro <pr>` again (it edits its one comment in place), log `retro`, then close (2.10). |

## 3.5 Continue after the approval

The **last** `approved` line of the log says what the person decided (merge, Issues, restores, targets left
out, and whether the PR becomes ready): do not ask again. Read the log lines after it, and do what is not yet there, in the order of 2.5 (a `wrote`, `issue`, `body-links` or `restored` line from before it, after an earlier approval, also counts as done, unless the PR body was written again since):
the status (`status`), the ready mark (`ready`), the CI after it (`ci`; with no such line, read it now; a last line `ci failed`: finish what
2.5 says for a failed CI, and do nothing else of this list), each write-back target not yet `wrote <k>` and not in
`skip=`, `body-links`, each Issue number in `issues=` without an `issue <k>=#<number>` line, the restores
in `restore=` without a `restored` line, the merge (only when the `approved` line names a method and
there is no `merged` line, and always through 2.8 with its check of the CI; and read the PR first: if it is already `MERGED`, log `merged` and do not run
it again), `retro`, `closed`.

A step that was started and not logged is the one place where you may do something twice, so check the
outside first: `gh api` for the status of the commit, `isDraft` of the PR, the document itself for a
write-back (its list in `develop/writeback-<k>.md` says what was changed), the PR body for the links, and
`gh pr list` or the Issue search for a follow-up that may already exist. If you cannot tell, do not repeat
a write that cannot be undone: write `[unverified]` (`-- develop: <action>`), say what you could not tell,
and go on.
