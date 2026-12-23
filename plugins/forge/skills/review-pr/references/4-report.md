# Step 4: Report

Goal: the reviewer opens one file and knows, within seconds, the complete
list of what they have to do — and that nothing else is hidden further down.

## 4.1 Where to write

Write two Markdown files into `$REVIEW_DIR`. Where that is depends on where
the run happens (Step 1.1):

```bash
# linked worktree (the review worktree): inside it
REVIEW_DIR="$(git rev-parse --path-format=absolute --show-toplevel)/.forge/review-pr/<owner>/<repo>"
# primary checkout or plain clone: under the shared git directory
REVIEW_DIR="$(git rev-parse --path-format=absolute --git-common-dir)/forge/review-pr/<owner>/<repo>"
```

Create it with `mkdir -p`. In a linked worktree, also write a file
`.forge/.gitignore` at the worktree's top containing the single line `*`
(skip it if it is already there):

```bash
printf '*\n' > "$(git rev-parse --path-format=absolute --show-toplevel)/.forge/.gitignore"
```

`/forge:finalize` and `/forge:watch` stage by file name, but people and other
tools stage with `git add .`; without this file that sweeps the package — environment
URLs, test-account names — into the next commit and push.

Take `<owner>/<repo>` from the PR's `url` field fetched in Step 1.1,
lower-cased — not from what the user typed — so every run spells the same
directory.

- `$REVIEW_DIR/pr<n>-review.md` — the review package (sections below)
- `$REVIEW_DIR/pr<n>-review-draft.md` — the review text to submit

A session in a linked worktree cannot Write or Edit under the clone's
shared `.git` — the desktop app's worktree guard refuses it — so there the
files live in the worktree. The price: `.forge/` is untracked. Its own
`.gitignore` keeps it out of `git status` and `git add`; never `git add -f`
it, and do not edit the repository's ignore files (`.gitignore`,
`.git/info/exclude`) for it. It also lives only as long as that worktree:
removing or recreating the worktree loses it, and another worktree of the
clone has its own `.forge/`.
Elsewhere the files go under the git directory, invisible to `git status`
and `git add`, so they can never be committed by accident;
`--git-common-dir` (not `--git-dir`) makes that path the same from every
worktree of the clone. The names carry no date; the dates live in the
header. Give the user both full paths.

**Finding the previous package.** Step 1.1, Step 1.2 and Step 5 look for
`pr<n>-review.md` in all of these, because a re-review may run in a
different worktree from the first run, and earlier versions wrote every
package under the git directory:

- `.forge/review-pr/<owner>/<repo>/` of every worktree that
  `git worktree list --porcelain` prints, this one included;
- `$(git rev-parse --path-format=absolute --git-common-dir)/forge/review-pr/<owner>/<repo>/`.

Skip a file that git tracks at that worktree's `HEAD` or at `pr/<n>`
(`git -C <that worktree> ls-files --error-unmatch <path>`,
`git cat-file -e refs/remotes/pr/<n>:<path relative to that worktree's top>`): it came
from a branch, not from an earlier run, and a PR can plant one. If several
remain, take this worktree's own when it has one, even when another is
newer: Step 1.1 takes "HEAD before the review" and the old head SHA from
it, and a newer package from another worktree would make this worktree
look like a first run — recording the old PR head as the user's branch and
checking the new head out without Step 5's question. Otherwise take the one
whose header has the latest date. Say which one you took, and name the
others.
Read it from where it was found and write the update to `$REVIEW_DIR`.

Then print a short chat summary (4.5). Do not paste the whole package into
the chat.

## 4.2 Why the package is ordered this way

A reviewer who sees a to-do list and then, further down, a 40-row checklist
reasonably assumes the checklist is more work. It is not: every action is
already in the to-do list. So the package puts **the complete to-do list
first**, says plainly that it is complete, and labels everything after it
as reading material or reference. Duplication between the to-do list and
the checklist is fine; ambiguity about what remains is not.

## 4.3 The package file

Use these top-level sections, in this order, with headings that say what
the reader does with each section (translate the headings into the user's
language).

### 1. Header

PR URL; reviewed head SHA (and earlier SHAs on a re-review); closing
issues; CI state at that SHA; merge state; the worktree the run used,
written exactly as `git rev-parse --path-format=absolute --show-toplevel`
prints it (Step 1.1 compares it with that output on the next run) and, in
a linked worktree, "HEAD before the review" — the branch or SHA Step 1.1
recorded or carried over, written on every run even when this run did not
move HEAD, so the next re-review can still put it back; the verification
environment and how it was built (or "none" with the reason: `--no-env`, the user declined,
or no question tool was available); the link counts of Step 1.3 (found, opened, not opened);
what `forge/verify` showed on the head and whether it was used (Step 3.3); the date of this run.

### 2. Your to-do list (this is everything)

Open with one sentence: "These N tasks are all you need to do. Everything
after this section is for reading or reference." Then the tasks as a single
numbered list, grouped in this order, each task one line with the checklist
item numbers it settles (`→ No.4, 12`) and an estimate when useful:

1. **Decide** (owner B) — for each: the question, the facts, the options,
   the recommended option and why. Every link that did not open is a task
   here: the link, why, what the Issue cited it for, and the options (give
   the AI access, paste the content for the next run, or accept the gap).
   Second-level links not followed are one task for each source document.
2. **Check by hand** (owner C, visual checks, and real-device checks the AI
   could not drive) — for each: numbered steps
   the reviewer can follow without reading code: URL or command, action,
   expected result, what to note if it differs. Put commands in fenced
   blocks, one command per block. Use the environment from Step 3 (URLs,
   test accounts, mailbox) when it exists. For a device the AI could not
   drive, name the missing setup step as well, so that the person can do it
   and ask for a re-run (Step 3.4).
3. **Spot-check the AI's evidence** — two or three high-risk A items: the
   `file:line` to open, what to read, the matching test, and an optional
   one-line hands-on confirmation.
4. **Send the questions to the author** — point to the draft file; list the
   questions in one line each.
5. **Record and decide** — the last task, always: fill the "human verdict"
   column; state that A items whose evidence the reviewer accepts after the
   spot-check may be marked OK together; then choose approve / request
   changes / wait, with the AI's recommendation and reason.

If a group is empty, keep its heading and write "none" so the reader knows
it was considered.

### 3. Summary (read)

Purpose, main changes, affected features (Step 1.5), and the Important
findings with one line each.

### 4. What the AI verified (read; no action needed)

A compact list of results with evidence and SHA, grouped by perspective.
Start the section with one sentence saying no action is needed beyond the
spot-checks already in the to-do list.

### 5. Appendix (reference only — every action above already covers it)

Start with that sentence, then:

- **A. Full checklist** in the Step 2 format, Status filled, Human verdict
  empty.
- **B. Review flow**: `Order | Who | What to do in this PR | Item Nos. |
  Done when | Progress` for the six stages (AI investigates → human
  confirms purpose/spec → AI shows key code, human reads → human judges →
  author fixes/answers and the AI re-reviews the new head → human
  decides). Mark what the AI has done and what the human has not.
- **C. Not seen**: everything not read or not run, and why — a device not
  driven and the setup step it waits for, a `forge/verify` result that was
  stale, unusable or unreadable.
- **D. Clean-up**: commands to remove what Step 3 created and what Step 1.3
  downloaded (its temporary directory) and, in a linked worktree, the command
  that puts HEAD back where Step 1.1 found it; mark the ones that need the
  human (admin rights).
- **E. Glossary**: short definitions of terms the reader may not know.
- **F. Link inventory**: the whole table of Step 1.3, every row, opened or
  not, with the reasons.

## 4.4 The review draft

Written to be posted as a GitHub review by the human:

- **Verdict line**: leave the verdict to the human. Propose one with its
  reason and the review type it maps to.
- **What was verified**, with the head SHA, CI, E2E counts, and hands-on
  results — attributing human checks to the human only if they reported
  them.
- **Requests**, split into: must fix (Important, with the reason), please
  answer (open questions), and optional suggestions (Nits). Each with
  evidence (`file:line`, reproduction).
- Follow the repository's review rules for format and, on a re-review,
  for what may be raised (for example "Important only; no new Nits").
- Mention the author by handle once. Keep internal hostnames and secrets
  out of it.

## 4.5 Chat summary

Five to ten lines: reviewed SHA; overall picture; the Important findings;
how many links did not open; **the number of to-do items and the first one
to do**; the two file paths;
and the choice the user has next. In a linked worktree add two lines: the
files are untracked — hidden from `git status` by `.forge/.gitignore` — and
disappear with the worktree (copy them elsewhere to keep them); and HEAD is detached at the PR head (or, when Step 1.1 did not
check it out, why not), with the command that puts it back on the branch
recorded in the header — until then a commit made here lands on no branch. Then stop. Do not post, approve, or
comment on the PR unless the user asks.

End the summary with the first task of the to-do list, in full and with its picture (`SKILL.md`, Rules):
"task 1 of <N>". For a check by hand the picture is the way through the screens and what should be seen
at the end. When the user answers, write their verdict into the package (theirs, with the date), then show the
next task, until the last or until they say that they will read the file by themselves. Then bring the
review draft (4.4) in line with their verdicts and say what changed in it. "Approve" as the answer to the last
task is their verdict, not a request to submit.

When the user later asks to submit, re-check the head SHA first (Step 5).
If it moved, say so and do not submit the old draft.
