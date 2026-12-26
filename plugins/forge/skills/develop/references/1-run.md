# Steps 0 to 7: start the run, and call the skills in order

Nothing here asks the person anything once the run has started. `<n>` is the Issue number, `<pr>` the PR
number, `<run>` the run directory (`SKILL.md`, "The run directory"). Shell variables do not survive from one
command to the next: write the literal paths and numbers, or repeat the assignments, in every command. If the
path of `<run>` holds a `'`, a `$`, a backtick or a `\`, use the file tools for those files and skip the
commands that name them.

## 1.1 The tools, the repository, and the runs that are live (Step 0)

1. **The tools.** `git`, `gh`, the `gh` login and `jq` are needed. If one is missing, report exactly which
   and how to get it, then stop (with no run yet, a stop is a report in the conversation only).

   ```bash
   git rev-parse --is-inside-work-tree
   command -v gh
   gh auth status
   command -v jq
   ```

   In a cloud session (`CLAUDE_CODE_REMOTE` is `true`) the `gh` found must be forge's own (`.../forge/gh-bin/gh`), which the
   plugin puts there when a session starts. Another path: stop, and ask the person to start a new session. When forge's own
   fails, pass on what `gh auth status` printed.

   **A shallow clone** (cloud sessions make one) lacks the history that later steps compare. Complete it once; on a full
   clone the second command would fail, so ask first:

   ```bash
   if [ "$(git rev-parse --is-shallow-repository)" = true ]; then git fetch --unshallow origin; fi
   ```

2. **The repository of this checkout.** Ask `gh`, from the worktree's top-level directory; check the
   answer by shape (`<owner>/<repo>`, each part letters, digits, `.`, `_`, `-`, not starting with `-`).
   It is the `<owner>/<repo>` of every `-R` and of the run directory. Do not take it from an Issue or a PR
   text.

   ```bash
   gh repo view --json nameWithOwner --jq .nameWithOwner | tr 'A-Z' 'a-z'
   ```

   If `gh` cannot say, stop and say so. Do not run `gh repo set-default`: it writes the repository's git
   configuration, which is the person's decision.
3. **The live runs.** List the `active` files of the worktree and read each with the Read tool:

   ```bash
   TOP="$(git rev-parse --path-format=absolute --show-toplevel)"
   find "${TOP}/.forge/develop" -mindepth 4 -maxdepth 4 -name active -type f 2>/dev/null
   ```

   The directory of an `active` file is `.../<owner>/<repo>/<key>`. Keep the list for 1.2.

## 1.2 The argument, and whether this is a new run, one to pick up, or a stop (Step 0)

The argument is optional: an Issue number (digits only), an Issue address
(`https://github.com/<owner>/<repo>/issues/<digits>`), a PR number or a PR address
(`.../pull/<digits>`), each part in the shape of 1.1. Anything else: stop.

1. **With an argument, find the Issue.** A number is looked up in this checkout's repository. An address
   names its repository: an Issue of another repository is allowed (trace writes a `[decide]` line about
   it, and the key still uses its number); a PR of another repository is a stop. The `url` field has
   `/issues/` or `/pull/` in it:

   ```bash
   gh issue view <n> -R '<owner>/<repo>' --json url --jq .url
   ```

   A PR gives its Issue through the Issues it closes (each entry has `number`, `url` and `repository`, no
   title):

   ```bash
   gh pr view <pr> -R '<owner>/<repo>' --json closingIssuesReferences --jq '.closingIssuesReferences[] | .url'
   ```

   One Issue: use it. Several: read each title with `gh issue view <number> -R '<owner>/<repo>'
   --json title --jq .title` and ask which, naming each by its title. None: **stop before the run starts**
   and ask for the Issue's number; do not make a run for a PR alone. A PR must be open and not from a fork
   (`gh pr view <pr> -R '<owner>/<repo>' --json state,isCrossRepository,headRefName`); its branch is the
   work branch (1.3).
2. **With no argument.** Exactly one live run: pick it up. None: ask for an Issue number. Several: go to 3.
3. **Decide.** Compare the live runs of 1.1 with the key of this Issue (`issue-<n>`) and the repository
   of 1.1:
   - none live, and `<run>/develop/log.md` is not there: first look whether its records were lost (3.6 of
     `references/3-resume.md`: a new cloud session, a deleted worktree);
   - none live otherwise: a **new run**, go on to 1.3;
   - exactly one, and it is this key in this repository: **pick it up**, `references/3-resume.md`;
   - anything else (another Issue's run, another repository's, or two or more): **stop**. Name each
     path with its `stage` and the `branch` and `pr` of its `active`, and say that it is another run:
     the person finishes it (call `/forge:develop` for its Issue) or, if it was abandoned, deletes its
     `active` file. Never delete another run's file, and write no line to that run's `gate.md`.

## 1.3 Get onto a work branch (Step 0)

`/forge:design` and `/forge:plan` commit, and will not do so on the default branch or on a detached HEAD.

1. **Where you are, and what the default branch is.**

   ```bash
   git branch --show-current
   gh repo view '<owner>/<repo>' --json defaultBranchRef -q .defaultBranchRef.name
   git symbolic-ref --short refs/remotes/origin/HEAD
   ```

   Use the answer of the second command. Only when it cannot answer, use the third, which prints
   `origin/<name>`: strip the `origin/`. If neither answers, stop and say that the default branch is
   unknown. Never assume that it is `main` or `master`.
2. **Choose the work branch.**
   - A **PR** is the argument: its branch (`headRefName`) must be the current one. If it is not, stop
     and say which branch to switch to; do not switch a checkout that may hold someone's work.
   - The current branch is empty (detached HEAD) or is the default branch: make a new branch from the
     commit the checkout is at. Its name is `forge/issue-<n>`, built from the digits and nothing else (no
     word from an Issue, not the word `merge`). If it already exists, switch to it and say so.

     ```bash
     git show-ref --verify --quiet 'refs/heads/forge/issue-<n>'
     git switch -c 'forge/issue-<n>'
     ```

     (the first command exits 0 when the branch exists: then `git switch 'forge/issue-<n>'` instead of
     the second.) If `git` refuses (the branch is checked out in another worktree, a file would be
     overwritten), stop with the reason.
   - Any other branch: it is the work branch. Do not make another.
3. **Check the name.** The branch is `A-Za-z0-9._/-` and does not start with `-`. A name that holds
   the word `merge` (no letter, digit or `_` in front of it, no letter, digit, `_` or `-` after it) is
   a stop: the guard refuses every `gh` command that names such a branch while a run is active, and
   finalize refuses to push it. Tell the person to rename it or to start from another branch; do not
   rename a branch this skill did not make.
4. **A new or reused branch is a `[decide]` line** (`-- develop: branch`: its name, where it started,
   and whether it was new), written with the file tools once `<run>` exists (1.4).
5. **Does the work branch already have an open PR?**

   ```bash
   gh pr list -R '<owner>/<repo>' --head '<branch>' --state open --json number --jq '.[].number'
   ```

   One number: it is `pr` of `active` (1.4). None: `pr` is `null`; finalize sets it. More than one: stop.

## 1.4 Make the run (Step 0)

1. **The directory and the ignore file.** Never edit the repository's own ignore files.

   ```bash
   mkdir -p '<run>/develop'
   [ -f '<top>/.forge/.gitignore' ] || printf '*\n' > '<top>/.forge/.gitignore'
   ```

2. **An approval of an earlier pass does not carry over.** No run is live here, so `approval`,
   `pictures-allowed` and `develop/gate-questions.md` in `<run>` are of a pass that ended. Move them aside (the suffix is
   `date +%Y%m%d-%H%M%S`); never delete them:

   ```bash
   if [ -f '<run>/approval' ]; then mv '<run>/approval' '<run>/approval.<YYYYMMDD-HHMMSS from date>'; fi
   if [ -f '<run>/pictures-allowed' ]; then mv '<run>/pictures-allowed' '<run>/pictures-allowed.<YYYYMMDD-HHMMSS from date>'; fi
   if [ -f '<run>/develop/gate-questions.md' ]; then mv '<run>/develop/gate-questions.md' '<run>/develop/gate-questions.<YYYYMMDD-HHMMSS from date>.md'; fi
   ```

3. **The lines of the earlier pass.** Drop the `gate.md` lines whose last ` -- ` part starts `develop:` or
   `retro:` (nothing else would remove them), and keep every other line:

   ```bash
   if [ -f '<run>/gate.md' ]; then awk '{ n = split($0, p, " -- "); if (n > 1 && p[n] ~ /^(develop|retro): /) next; print }' '<run>/gate.md' > '<run>/gate.md.new' && mv '<run>/gate.md.new' '<run>/gate.md'; fi
   ```

4. **`active`**, with the file tools:

   ```json
   {"skill": "develop", "started": "<time from date>", "branch": "<work branch>", "pr": null}
   ```

   `started` is `date -u +%Y-%m-%dT%H:%M:%SZ`. `branch` is the work branch. `pr` is the number 1.3 found,
   else `null` until `/forge:finalize` sets it (and changes nothing else). The merge hook refuses a merge
   that names another PR. Write the `[decide]` line of 1.3 now.
5. **`stage` and the log** (its lines: `references/3-resume.md`, 3.1):

   ```bash
   printf 'trace\n' > '<run>/stage'
   printf '%s start\n' "- $(date -u +%Y-%m-%dT%H:%M:%SZ)" >> '<run>/develop/log.md'
   ```

6. Say, in two lines, that the run started: the key, the branch, and that it will not stop until the
   gate.

## 1.5 The steps, and what makes each one done (Steps 1 to 4)

For each step, in this order: write its `stage` word, call the skill with the Skill tool and the
argument shown, then read the files and commits it left. Done means the last column holds; the skill's own
words do not count. Not done: stop. Done: append the step's log line, give the progress report, go on.

```bash
printf '<stage>\n' > '<run>/stage'
```

| Step | `stage` | Call | Done when (read it yourself) |
|---|---|---|---|
| 1 trace | `trace` | `/forge:trace <n>` (the address, for an Issue of another repository) | `<run>/trace.md` exists and has the line `## Trace table` |
| 1 debug | `debug` | `/forge:debug <n>`, only for a defect (the note below) | `<run>/cause.md` exists and its `- Result:` is `confirmed` or `as specified` |
| 2 design | `design` | `/forge:design <n>` | a file under `docs/forge/specs/` ending `-design.md`, whose `- Issue:` line holds the address of the `- Issue:` line of `trace.md` (search with the Grep tool, the address as a fixed string; several files: the latest date in the name), is committed: `git log -1 --format=%h -- '<path>'` prints a hash; in a fix pass after `back design`, also a commit of that file after the last gate: `git log '<gate sha>..HEAD' --format=%h -- '<path>'` prints a hash |
| 3 plan | `plan` | `/forge:plan <n>` | a file under `docs/forge/plans/` with the line ``**Spec:** `<that design's path>` `` is committed, checked the same way; in a fix pass after `back design` or `back plan`, also a commit of that file after the last gate |
| 3 the default branch | `plan` | no skill: 1.8, once, before the first implement | the log has `base same`, `base skipped` or `base redo` after its last `start`, and `<run>/base-changes.md` is not there |
| 4 implement | `implement` | `/forge:implement <n>` | `<run>/progress.md` has the line `- Final review: done at <short SHA>`, and that commit is on the work branch (`git branch --contains '<short SHA>' --format '%(refname:short)'` lists it); no row of its table is `implementing`, `reviewing` or `fixing <k>` |
| 5 finalize | `finalize` | `/forge:finalize <n>` | see 1.6 |
| 6 verify | `verify` | `/forge:verify <pr>` or `/forge:verify --publish <pr>`, only when 1.6 says so | the head check says verified (`SKILL.md`) |
| 7 watch | `watch` | `/forge:watch <pr>` | returned, and the head check (1.7) |

Notes that go with the table:

- **debug.** Once the log holds any `done design` line, debug is done for good: the code may already hold the fix.
  Otherwise: the Issue reports a defect when it says that something that already exists goes wrong (an error, a
  wrong result, a broken screen, something that used to work), whatever its label says. Unsure: treat it as one.
  A request for something new or different: do not call debug, do not write its `stage`, log `done debug
  skipped`, and say in the progress report why it was taken as no defect. `not reproduced` or `cause not found`
  is a stop: a fix without a cause is a guess. Name what was tried and what is missing, from `cause.md`. The
  person who answers can also say to go on without the cause: log `done debug skipped`, write a `[decide]` line
  (`-- develop: debug`) with their words, and go on to design.
- **`<run>/local-docs.md` exists** (the repository keeps the design and the plan out of git): rows 2 and 3
  are not judged by a commit. Design is done when the file on the `- Design:` line exists and holds the
  `- Issue:` line, plan when the file on the `- Plan:` line exists and holds the `**Spec:**` line. Where a
  fix pass asks for a commit after the last gate, the time on its `- Design version:` or
  `- Plan version:` line must be after the time of the last `gate` line instead.
- `<gate sha>` is the SHA of the last `gate` line of `<run>/develop/log.md`. A **fix pass** is the stretch
  after a `back` line and before the next `gate` line. Only there is a new commit required: of the design
  after `back design`, of the plan after `back design` or `back plan`. A design that a `back plan` left
  alone is done by its old commit. A skill that returns with no new commit applied nothing: it stopped, or
  the answer matched no row (design), or every `PL-` answer was word for word what the plan already held
  (plan). `gate.md` says which (`design: answers.md`, `plan: answers.md`, a `[blocked]` line). Not done:
  stop, and name those lines.
- A row of `progress.md` that is `blocked`, or `pending` because it takes from a blocked one, is not a
  stop: the gate shows implement's `[blocked]` lines. Say how many there are in the progress report.
- design and plan call `/forge:review-design` themselves. Ignore a line of its report that points to a
  SuperPowers next step: the next step is the next row of this table.
- A skill that cannot be started (the call is refused, the skill is not found) is a stop. Do not do its
  work yourself and do not call another skill in its place.
- implement stops by itself (no plan, the environment cannot be built, and so on) and says so in
  `gate.md`: you see "not done". Stop, and name its `[blocked]` lines.
- A step's own `gate.md` lines are otherwise left to the gate.

## 1.6 After finalize (Step 5)

finalize verifies the commit on this machine (`/forge:verify --local`), **then** pushes the work
branch, opens or updates the draft PR, sets `pr` in `active`, puts the result on the PR
(`/forge:verify --publish`) and returns. Do not make a PR and do not push in its place. In the chain it does
not call watch. After a finalize that stopped early the head can look verified when nothing new was
pushed, so these checks come first, in this order:

1. **`pr` in `active` is not a number:** finalize made no PR. **Stop**, and name its `[blocked]`
   `finalize:` lines; if it left none, write yours (`-- develop: finalize`).
2. **A stop of finalize.** It rewrites all its own lines on every call, so a line left now is from this
   call:

   ```bash
   grep -E '^- \[blocked\] .* -- finalize: (Step [01256]|security )' '<run>/gate.md' 2>/dev/null
   ```

   Any line printed (`finalize: Step 0`, `Step 1` with or without a check name, `Step 2`, `Step 5`,
   `Step 6`, or `security <file>:<line>`): **stop**, and name those lines. The lines `finalize: Step 3` and
   `Step 4` (a review that was not available) and `Step 7` are not stops and are not matched.
3. **The checkout and the PR.** Run the head check (`SKILL.md`) and compare `localHead` (or
   `git rev-parse HEAD`) with `prHeadSha`. A PR head that cannot be read: **stop**. They differ:
   finalize did not push what the checkout holds, or someone pushed to the PR since. **Stop**, even
   when a `finalize: Step 7` line is there, and say which of the two it looks like (`git log
   '<prHeadSha>..HEAD' --oneline` lists the commits that were not pushed). Where a stop in 1 to 3 has no
   `[blocked]` line yet, write yours (`-- develop: finalize`).
4. **Verified, and on GitHub.** Log `done finalize`. Then:
   - **The head check does not say verified:** write `stage` `verify`, call `/forge:verify <pr>`, and run
     the head check again. Verified: log `done verify` and go to 1.7. Otherwise stop.
   - **It says verified:** the evidence was written before the push, so look whether the result reached
     GitHub (`<sha>` is `prHeadSha`):

     ```bash
     gh api 'repos/<owner>/<repo>/commits/<sha>/statuses' --jq '[.[] | select(.context == "forge/verify")][0].state // "none"'
     ```

     A state is written before the PR body and the ready mark, so read the body as well:

     ```bash
     gh pr view <pr> -R '<owner>/<repo>' --json body -q .body | sed -n '/forge:verify:start/,/forge:verify:end/p' | grep -c -F '<sha>'
     ```

     - A state and a count of 1 or more: log `done verify`, go to 1.7.
     - One of the two is missing: a write that was refused is not tried again, so look in `gate.md` for a `[blocked]` line that ends
       `-- verify: Step 4` **and is about the one that is missing**. The line about the state, which a cloud session always has, is
       written before the body and says nothing about it.
       - No such line for a missing one: write `stage` `verify`, call `/forge:verify --publish <pr>` (it can be repeated
         safely), log `done verify`, go to 1.7.
       - Each missing one has its line: log `done verify` and go to 1.7; the gate shows the line.

   A `finalize: Step 7` line stays in `gate.md`; the gate shows it with a note of what ran after it.

## 1.7 Watch, and the way back to verify (Step 7)

watch runs until two checks five minutes apart are clear, or until its cap, and puts what waits on a
person into `gate.md` as `[waiting]`. A new commit on the PR after its last verification leaves the head
unverified.

1. Write `stage` `watch`. Call `/forge:watch <pr>`.
2. Run the head check.
   - **verified**: log `done watch`. Go to the gate (`references/2-gate.md`).
   - **unknown**: stop.
   - **stale** or **none**: this is a **return**. Let `n` be the number of `return` lines in the log after
     its last `start` or `gate` line, plus this one. At `n` = 3, **stop**: write `[blocked]`
     (`-- develop: head`) naming `evidenceSha` and `prHeadSha` and saying that the PR head keeps moving,
     so something else is pushing to it; do not verify a fourth time. Otherwise log `return <n>`
     (`printf '%s return <n>\n' "- $(date -u +%Y-%m-%dT%H:%M:%SZ)" >> '<run>/develop/log.md'`), write
     `stage` `verify`, call `/forge:verify <pr>`, log `done verify`, and go back to 1.
3. So at most two returns and three watch runs in a pass. A `failure` or `pending` status in
   `result.json` is not a stop and not a return: the person reads it at the gate. A watch that stopped has
   said why in `gate.md`; the gate shows it.

## 1.8 What the default branch gained (after Step 3, before Step 4)

The decisions of trace, design and plan rest on the code and the rules of the moment they were made. Look once whether
the default branch (`<default>`, 1.3) moved under them, before anything is built on them. Read the last
`base` line of the log after its last `start`:

- `base same`, `base skipped`, `base redo` or `base taken` (2.4 of `references/2-gate.md`): the look is done. When
  `<run>/base-changes.md` is there, go on in sub-step 6 at "While the file has this name".
- `base from <from> to <to>`: a session stopped in the middle. When a merge is in progress
  (`git rev-parse -q --verify MERGE_HEAD` exits 0), run `git merge --abort`. Then go on at sub-step 2 with those two SHAs; when
  `git merge-base --is-ancestor '<to>' HEAD` exits 0 the commits are in already: go on at sub-step 4.
- none, and `pr` in `active` is a number or `progress.md` has a task that is `done`: log `base skipped` and go on; the gate
  looks instead (2.2 of `references/2-gate.md`).

1. **Did it move?**

   ```bash
   git fetch origin '<default>'
   git rev-list --count 'HEAD..origin/<default>'
   git merge-base HEAD 'origin/<default>'
   git rev-parse 'origin/<default>'
   ```

   0: log `base same`, go on. The fetch fails: log `base skipped`, write an `[unverified]` line (`-- develop: base`), go on.
   Otherwise the last two lines are `<from>` and `<to>`: log `base from <from> to <to>` **before** anything else. After the
   next step only these two SHAs still show what came in.
2. **May it be taken in?** Only when the first command prints nothing (leave out the two paths of `local-docs.md`) and
   every path of the second is under `docs/forge/`, or there is none:

   ```bash
   git -c core.quotepath=false status --porcelain
   git diff --name-only '<to>...HEAD'
   ```

3. **Take it in.** The first command does it when the work branch has no commit of its own; when it refuses, the second:

   ```bash
   git merge --ff-only '<to>'
   git merge --no-edit '<to>'
   ```

   When the second fails in any way (a conflict, a hook), run `git merge --abort`. Never rebase or reset. Nothing is pushed
   here. Not taken in, for this or because of 2: a `[decide]` line (`-- develop: base`) says how many commits the work
   branch lacks and why.
4. **Hold the decisions against what came in:** `git log --format='%h %s' '<from>..<to>'` and `git diff '<from>' '<to>'`.
   Read there the files that the trace, the design or the plan names, the parts they use, and every changed document that
   holds rules (`CLAUDE.md`, a design or coding guide). For each `P-` row of the trace (its Reason), each `D-` row of the
   design and each `PL-` row of the plan (its Basis), and each `code today:` note, ask: is what it rests on still true? Is
   there now a part or a written rule for what it settled? A reason such as "that screen does not exist yet" or "another
   Issue does it" is the first to fall.
5. **Not taken in:** each decision that fell is a `[decide]` line (`-- develop: base`) naming its ID. Log `base skipped` and
   go on to implement.
6. **Taken in:** write `<run>/base-changes.md` with the file tools. The first line always stands there, because the new
   commits can bring tests; then one line for each ID that fell:

   ```
   - baseline: <n> planned, <m> run before (<from>..<to>)
   - <T-, P-, D- or PL- id>: <what it rested on>; now <the fact> (<short SHA>, <file>:<line>)
   ```

   `<n>` is the number of tests on the plan's `Test baseline:` line, or `unknown`; `<m>` is the count before the commits came
   in: here the same as `<n>`.

   Then log `base redo`. While the file has this name it is not worked in yet, also in a new session: with a `T-`, `P-` or
   `D-` line run row 2 of 1.5 again, then row 3 in every case. Each is done when the skill returned, left no new
   `[blocked]` line, and its report says for every line what changed or why nothing does (this takes the place of the
   last column). Then rename the file, so that no later call works it in twice, and go on to implement:

   ```bash
   mv '<run>/base-changes.md' '<run>/base-changes.<YYYYMMDD-HHMMSS from date>.md'
   ```
