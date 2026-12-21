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
- <time> gate <sha>                     the gate report for <sha> was given
- <time> approved <sha> merge=<none|squash|merge|rebase> issues=<follow-up numbers|none> restore=<ledger rows|none> skip=<write-back targets|none>
- <time> status <state>                 forge/verify after the gate: success, unchanged or skipped
- <time> ready <done|skipped>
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
was reset, evidence for another head) is not done.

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
   `git status --porcelain` prints nothing, `git switch '<branch>'`; if the tree has changes, stop and say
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
| `finalize` | Head check. Verified: finalize and verify finished; log `done finalize` and `done verify` if they are missing, go to 1.7. Not verified, and `gate.md` has a `[blocked]` line ending `-- finalize: Step 5` (finalize reached its hand-over): verify as 1.6 says. Otherwise finalize did not finish: call `/forge:finalize <n>` again (it is resumable: it finds the commits and the PR that exist and goes on from there), then 1.6. |
| `verify`, `watch` | Head check. Verified and the log has `done watch` after the last `done verify`: go to the gate. Verified and no such line: call `/forge:watch <pr>` (it keeps its state in `<run>/watch/`) and go on with 1.7. Stale or none: 1.7 (verify, then watch). Unknown: stop. |
| `gate` | Head check. Not verified: 1.7. Verified: give the gate report again (2.1, 2.2). If the person has this conversation's earlier report in front of them, say only what changed since it (the last `gate` line of the log names that commit); in a new session, give the whole report. If the person's last message is already a reply to that report, read it as 2.3 says. |
| `approved` | `approval` must exist; if it does not, the stage is wrong: go back to `gate`. Compare `sha` in `approval` with the PR head. Different: the approval no longer covers the head. Move `approval` aside as `approval.<YYYYMMDD-HHMMSS>` (never delete it), run 1.7, and report a new gate (2.1, 2.2); the log lines of write-backs, restores and Issues stay true and are not redone, and the new report says so. The same: carry on at 3.5. |
| `retro` | `approval` must exist (if it does not, the stage is wrong: go back to `gate`). Do not merge here: the merge comes before this stage, and the log says whether it happened. Call `/forge:retro <pr>` again (it edits its one comment in place), log `retro`, then close (2.10). |

## 3.5 Continue after the approval

The `approved` line of the log says what the person decided (merge, Issues, restores, targets left
out): do not ask again. Read the log lines after it, and do what is not yet there, in the order of 2.5:
the status (`status`), the ready mark (`ready`), each write-back target not yet `wrote <k>` and not in
`skip=`, `body-links`, each Issue number in `issues=` without an `issue <k>=#<number>` line, the restores
in `restore=` without a `restored` line, the merge (only when the `approved` line names a method and
there is no `merged` line; and read the PR first: if it is already `MERGED`, log `merged` and do not run
it again), `retro`, `closed`.

A step that was started and not logged is the one place where you may do something twice, so check the
outside first: `gh api` for the status of the commit, `isDraft` of the PR, the document itself for a
write-back (its list in `develop/writeback-<k>.md` says what was changed), the PR body for the links, and
`gh pr list` or the Issue search for a follow-up that may already exist. If you cannot tell, do not repeat
a write that cannot be undone: write `[unverified]` (`-- develop: <action>`), say what you could not tell,
and go on.

## 3.6 What never gets redone

A step that has a durable result is not run again: commits and the design and plan files (`git log`
shows them), the PR (`pr` in `active`, and GitHub), evidence for the current head
(`evidence/<sha>/result.json`), the `approval` of a head that is still the PR head, an Issue that exists,
a write-back already logged. What a skill itself would redo is its business: each skill is resumable and
keeps what it already finished, so calling it for a step that is not done is safe. When in doubt between
doing a thing twice and not doing it, find the result and look at it.
