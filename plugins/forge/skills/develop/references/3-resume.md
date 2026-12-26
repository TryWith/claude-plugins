# Picking a run up again, and the log it keeps

Find the place the run reached and go on from there, without doing over a step that already left its
result. `<run>` is the run directory.

## 3.1 The log

`<run>/develop/log.md` is this skill's own record of what it did and what the person decided. Append
one line each time something ends; never edit an earlier line. A step that had nothing to do still logs its
line, with `skipped` in place of the detail. The time comes from `date -u +%Y-%m-%dT%H:%M:%SZ`:

```
- <time> start
- <time> done <step>                    step: trace, debug, design, plan, implement, finalize, verify or watch
- <time> done debug skipped             the Issue reports no defect, or the person said to go on (1.5)
- <time> base from <SHA> to <SHA>       the default branch moved; the look is not finished (1.8)
- <time> base <same|skipped|redo>       the look at the default branch before implement is finished (1.8)
- <time> base taken <SHA>               a fix pass took the default branch in; the new HEAD (2.4 of `references/2-gate.md`)
- <time> back <step> <IDs>              a fix request sent the run back to <step>
- <time> return <n>                     the n-th way back from watch to verify in this pass (1.7)
- <time> gate <sha>                     the gate report for <sha> was given
- <time> approved <sha> merge=<none|squash|merge|rebase> issues=<follow-up numbers|none> restore=<ledger rows|none> skip=<write-back targets|none> ready=<yes|no>
- <time> status <state>                 forge/verify after the gate: success, unchanged or skipped
- <time> ready <done|skipped>
- <time> ci <passed|none|not-run|known|failed|waiting|skipped>   the CI after the approval (2.5, 2.11)
- <time> wrote <k>                      write-back target <k> done (its list is develop/writeback-<k>.md)
- <time> body-links
- <time> issue <k>=#<number>
- <time> restored <ledger rows>
- <time> merged
- <time> retro
- <time> closed
```

A step counts as done only when both hold: the last `done <step>` line comes after the last `back` line
that names that step or an earlier one, and the step's durable result is there now (the table of
`references/1-run.md`, 1.5, with its notes on a fix pass and on documents kept out of git). A `back <step>`
line voids the `done` lines of that step and of every later one. A
`base` line voids nothing: what is left after `base redo` or `base taken` shows in whether `<run>/base-changes.md` is still there (1.8). A `done` line with no result behind it (a
commit that was reset, evidence for another head) is not done. debug also counts as done with a `done debug skipped` line, or when
the log holds any `done design` line, also one that a `back` line voids: debug is never run again on code that may
hold the fix.

## 3.2 When this applies

- `references/1-run.md` (1.2) sends a call here when exactly one run is live and it is this Issue's (or,
  with no argument, the only one). Another live run, or several: stop (1.2).
- The conversation was summarized in the middle of a run: do this before you act on the person's last
  message, then read their message against where the run is.

## 3.3 Read where the run is

With the Read tool, from `<run>`: `active`, `stage`, `progress.md`, `gate.md`, `answers.md`,
`approval`, `evidence/latest`, `develop/log.md`. Any may be missing. Then:

1. **The branch.** `git branch --show-current` must equal `branch` in `active`. If it does not, and
   `git status --porcelain` prints nothing (leave out the two paths of `<run>/local-docs.md`, when it
   exists: they are meant to be untracked), `git switch '<branch>'`; if the tree has changes, stop and say
   so: they may be someone's work, and the skills below commit with it.
2. **The PR.** When `pr` in `active` is `null` and `stage` is `verify`, `watch`, `gate`, `approved` or
   `retro`, look the PR up (1.3, step 5); exactly one: write its number into `active` (change only `pr`);
   otherwise stop.
3. **The head**, when `pr` is a number: run the head check (`SKILL.md`). Do this before every case below
   that depends on a commit.
4. Do not call the skills "to see what they say": call one only for the step that is not done.

## 3.4 Where to continue

Choose by `stage`, then check it against the files. When `stage` is missing, empty or not one of the
words, ignore it and start from the table's first step that is not done.

| `stage` | What to do |
|---|---|
| `trace`, `debug`, `design`, `plan`, `implement` | Walk the table of 1.5 from the first step (its row for the default branch: 1.8); skip a step that is done (3.1). Call the first one that is not done: the skill finds its own place and finishes it. Then carry on down the chain. |
| `finalize` | Decide from what is on disk, in this order. A stop of finalize in `gate.md` (the `grep` of 1.6, step 2), or `localHead` different from `prHeadSha`, or `pr` in `active` still `null`, or `<run>/finalize/deferred.md` not empty (findings still to post on the PR), or `<run>/local-docs.md` naming a path that is still in the last commit (`git ls-tree -r --name-only HEAD -- '<design path>' '<plan path>'` prints it: it was to leave git): finalize did not finish. Call `/forge:finalize <n>` again (it is resumable, and replaces its own stop line), then 1.6. Otherwise 1.6, step 4. |
| `verify`, `watch` | Read only the log lines after the last `start` or `back` line. Head check. Verified, `<run>/pictures-allowed` exists and `gate.md` still has the `verify: pictures` line: the person asked at the gate for the pictures (2.4); run `/forge:verify --publish <pr>`, write `stage` `gate`, and go on as the row `gate` says. Verified, and those lines do not hold a `done finalize` with a `done verify` after it: do what the row `finalize` says (finalize writes `stage` `verify` through its own call, so it may not have finished). Verified, and they hold a `done watch` after the last of their `done verify`, `return` and `gate` lines: go to the gate. Verified and no such line: call `/forge:watch <pr>` (it keeps its state in `<run>/watch/`) and go on with 1.7. Stale or none: 1.7 (verify, then watch). Unknown: stop. |
| `gate` | When `<run>/local-docs.md` names a path that is still in the last commit (the `git ls-tree` command of the `finalize` row prints it), the person asked at the gate to take it out: log `back finalize`, write `stage` `finalize`, and go on there. Otherwise: head check. Not verified: 1.7. Verified: when the person's last message answers a question or the last message of this gate, read it as 2.3 says and record it first. Then, when `<run>/develop/gate-questions.md` names this commit, say in one line where you are and go on with its first question that has no answer; all answered: 2.4 when an answer asks for a change that is not marked as handled, else the last message of 2.2. Otherwise give the gate report again (2.1, 2.2): only what changed since the last one (the last `gate` line of the log names its commit) if the person has it in front of them in this conversation, the whole report in a new session. |
| `approved` | `approval` must exist; if it does not, the stage is wrong: go back to `gate`. Compare `sha` in `approval` with the PR head. Different: the approval no longer covers the head. Move `approval` aside as `approval.<YYYYMMDD-HHMMSS>` (never delete it), run 1.7, and report a new gate (2.1, 2.2); the log lines of write-backs, restores and Issues stay true and are not redone, and the new report says so. The same: carry on at 3.5. |
| `retro` | `approval` must exist (if it does not, the stage is wrong: go back to `gate`). Do not merge here: the merge comes before this stage, and the log says whether it happened. Call `/forge:retro <pr>` again (it keeps the earlier `retro.md` aside), log `retro`, then close (2.10). |

## 3.5 Continue after the approval

The **last** `approved` line of the log says what the person decided: do not ask again. Do what has no log
line after it yet, in the order of 2.5 (a `wrote`, `issue`, `body-links` or `restored` line from before it,
after an earlier approval, also counts as done, unless the PR body was written again since):

1. the status (`status`), and the ready mark (`ready`);
2. the CI (`ci`; no such line: read it now; a last line `ci failed`: finish what 2.5 says for a failed CI,
   and do nothing else of this list);
3. each write-back target not yet `wrote <k>` and not in `skip=`;
4. `body-links`, each Issue number in `issues=` without an `issue <k>=#<number>` line, the restores in
   `restore=` without a `restored` line;
5. the merge: only when the `approved` line names a method and there is no `merged` line, and always through
   2.8 with its check of the CI. Read the PR first: already `MERGED`: log `merged` and do not run it again;
6. `retro`, `closed`.

A step that was started and not logged may have been done, so check the outside first: `gh api` for the
status of the commit, `isDraft` of the PR, the document itself for a write-back (its list in
`develop/writeback-<k>.md` says what was changed), the PR body for the links, and `gh pr list` or the Issue
search for a follow-up that may already exist. If you cannot tell, do not repeat a write that cannot be
undone: write `[unverified]` (`-- develop: <action>`), say what you could not tell, and go on.
