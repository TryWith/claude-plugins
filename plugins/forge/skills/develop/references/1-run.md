# Steps 0 to 7: start the run, and call the skills in order

Goal: a run directory with `active` in it, a work branch under it, and the skills of the chain
called one after another, each judged done by what it left behind. Nothing here asks the person
anything once the run has started. `<n>` below is the Issue number, `<pr>` the PR number, `<run>` the
run directory (`SKILL.md`, "The run directory"). Shell variables do not survive from one command to
the next: write the literal paths and numbers, or repeat the assignments, in every command. If the
path of `<run>` holds a `'`, a `$`, a backtick or a `\`, the quotes in the commands here do not hold:
use the file tools for those files and skip the commands that name them.

## 1.1 The tools, the repository, and the runs that are live (Step 0)

1. **The tools.** `git`, `gh`, the `gh` login and `jq` are needed (the gate reads `result.json` with
   `jq`). If one is missing, report exactly which and how to get it, then stop (a stop that has no run
   yet to write to is a report in the conversation only).

   ```bash
   git rev-parse --is-inside-work-tree
   command -v gh
   gh auth status
   command -v jq
   ```

2. **The repository of this checkout.** Ask `gh`, from the worktree's top-level directory; check the
   answer by shape (`<owner>/<repo>`, each part letters, digits, `.`, `_`, `-`, not starting with `-`).
   It is the `<owner>/<repo>` of every `-R`, and, lower-cased, of the run directory. Do not take it
   from an Issue or a PR text.

   ```bash
   gh repo view --json nameWithOwner --jq .nameWithOwner | tr 'A-Z' 'a-z'
   ```

   If `gh` cannot say (not signed in, several remotes and no default), do not run `gh repo
   set-default`: it writes the repository's git configuration, which is the person's decision. Stop,
   and say so.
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

1. **With an argument, find the Issue.** The run is always one Issue's: the other skills look the run
   up by `issue-<n>`. A number is looked up in this checkout's repository. An address names its
   repository: an Issue of another repository is allowed (trace writes a `[decide]` line about it, and
   the key still uses its number); a PR of another repository is a stop. Tell an Issue from a PR by the
   `url` field, which has `/issues/` or `/pull/` in it:

   ```bash
   gh issue view <n> -R '<owner>/<repo>' --json url --jq .url
   ```

   A PR gives its Issue through the Issues it closes (each entry has `number`, `url` and `repository`, no
   title):

   ```bash
   gh pr view <pr> -R '<owner>/<repo>' --json closingIssuesReferences --jq '.closingIssuesReferences[] | .url'
   ```

   One Issue: use it. Several: read each one's title with `gh issue view <number> -R '<owner>/<repo>'
   --json title --jq .title` and ask which, naming each by its title (nothing has started, so this may
   be asked). None: **stop before the run starts** and ask for the Issue's number; do not make a run
   for a PR alone. A PR must be open and not from a fork
   (`gh pr view <pr> -R '<owner>/<repo>' --json state,isCrossRepository,headRefName`); its branch is the
   work branch (1.3).
2. **With no argument.** Exactly one live run: it is the one to pick up. None: ask for an Issue
   number (nothing has started). Several: go to 3.
3. **Decide.** Compare the live runs of 1.1 with the key of this Issue (`issue-<n>`) and the repository
   of 1.1:
   - none live: a **new run**, go on to 1.3;
   - exactly one, and it is this key in this repository: that run is live and is the one to **pick
     up**: `references/3-resume.md`;
   - anything else (another Issue's run, another repository's, or two or more): **stop**. Name each
     path with its `stage` and the `branch` and `pr` of its `active`, and say that it is another run:
     the person finishes it (call `/forge:develop` for its Issue) or, if it was abandoned, deletes its
     `active` file. This skill never deletes another run's file. This is the one stop for "another run
     is live", and no line is written to that run's `gate.md`.

## 1.3 Get onto a work branch (Step 0)

`/forge:design` and `/forge:plan` commit, and in the chain they will not commit on the default branch
or on a detached HEAD, so the work branch exists before the first of them runs.

1. **Where you are, and what the default branch is.**

   ```bash
   git branch --show-current
   gh repo view '<owner>/<repo>' --json defaultBranchRef -q .defaultBranchRef.name
   git symbolic-ref --short refs/remotes/origin/HEAD
   ```

   Use the answer of the second command. Only when it cannot answer, use the third, which prints
   `origin/<name>`: strip the `origin/`. If neither answers, the default branch is unknown: stop, and
   say that the skills cannot tell whether they are on it. Never assume that it is `main` or `master`.
2. **Choose the work branch.**
   - A **PR** is the argument: its branch (`headRefName`) must be the current one. If it is not, stop
     and say which branch to switch to; do not switch a checkout that may hold someone's work.
   - The current branch is empty (detached HEAD) or is the default branch: make a new branch from the
     commit the checkout is at. Its name is `forge/issue-<n>`, built from the digits and nothing else.
     It holds no word from an Issue and not the word `merge`. If it already exists, an earlier run
     made it: switch to it and say so.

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
   a stop: the guard of this plugin refuses every `gh` command that names such a branch while a run
   is active, and finalize refuses to push it. Tell the person to rename it or to start from another
   branch; this skill does not rename a branch it did not make.
4. **A new or reused branch is a `[decide]` line** (`-- develop: branch`: its name, where it started,
   and whether it was new), written with the file tools once `<run>` exists (1.4).
5. **Does the work branch already have an open PR?**

   ```bash
   gh pr list -R '<owner>/<repo>' --head '<branch>' --state open --json number --jq '.[].number'
   ```

   One number: it is `pr` of `active` (1.4). None: `pr` is `null`; finalize sets it. More than one:
   stop (it cannot be told which is the run's).

## 1.4 Make the run (Step 0)

1. **The directory and the ignore file.** Nothing in `.forge/` may be swept into a commit by `git add`;
   never edit the repository's own ignore files.

   ```bash
   mkdir -p '<run>/develop'
   [ -f '<top>/.forge/.gitignore' ] || printf '*\n' > '<top>/.forge/.gitignore'
   ```

2. **An approval of an earlier pass does not carry over.** No run is live here, so an `approval` file
   in `<run>` is of a pass that ended, and so are the answers in `develop/gate-questions.md`. Move both aside (the suffix is `date +%Y%m%d-%H%M%S`); never
   delete them:

   ```bash
   if [ -f '<run>/approval' ]; then mv '<run>/approval' '<run>/approval.<YYYYMMDD-HHMMSS from date>'; fi
   if [ -f '<run>/develop/gate-questions.md' ]; then mv '<run>/develop/gate-questions.md' '<run>/develop/gate-questions.<YYYYMMDD-HHMMSS from date>.md'; fi
   ```

3. **The lines of the earlier pass.** The same pass-ended reasoning holds for the `gate.md` lines of
   this skill and of retro: they describe the earlier pass, and nothing would remove them (a skill
   rewrites only its own lines when it runs, and retro has not run yet in this one). Drop the lines
   whose last ` -- ` part starts `develop:` or `retro:`, and keep every other line:

   ```bash
   if [ -f '<run>/gate.md' ]; then awk '{ n = split($0, p, " -- "); if (n > 1 && p[n] ~ /^(develop|retro): /) next; print }' '<run>/gate.md' > '<run>/gate.md.new' && mv '<run>/gate.md.new' '<run>/gate.md'; fi
   ```

4. **`active`**, with the file tools: the JSON of `SKILL.md` (`skill` `develop`, `started` from
   `date -u +%Y-%m-%dT%H:%M:%SZ`, the work branch, `pr` as 1.3 found it). Writing it is what makes
   the other skills and the hooks treat this as a run. Write the `[decide]` line of 1.3 now.
5. **`stage` and the log.** The first word is `trace`. The log's first line says that a pass
   started; `references/3-resume.md` (3.1) defines the lines.

   ```bash
   printf 'trace\n' > '<run>/stage'
   printf '%s start\n' "- $(date -u +%Y-%m-%dT%H:%M:%SZ)" >> '<run>/develop/log.md'
   ```

6. Say, in two lines, that the run started: the key, the branch, and that it will not stop until the
   gate.

## 1.5 The steps, and what makes each one done (Steps 1 to 4)

For each step, in this order: write its `stage` word, call the skill with the Skill tool and the
argument shown, then read the files and commits it left and compare them with the last column. Done
means the last column holds; the skill's own words do not count. Not done: stop. Done: append the
step's log line (3.1 of `references/3-resume.md`), give the progress report, go on.

```bash
printf '<stage>\n' > '<run>/stage'
```

| Step | `stage` | Call | Done when (read it yourself) |
|---|---|---|---|
| 1 trace | `trace` | `/forge:trace <n>` (the address, for an Issue of another repository) | `<run>/trace.md` exists and has the line `## Trace table` |
| 2 design | `design` | `/forge:design <n>` | a file under `docs/forge/specs/` ending `-design.md`, whose `- Issue:` line holds the address of the `- Issue:` line of `trace.md` (search with the Grep tool, the address as a fixed string; several files: the latest date in the name), is committed: `git log -1 --format=%h -- '<path>'` prints a hash; in a fix pass after `back design`, also a commit of that file after the last gate: `git log '<gate sha>..HEAD' --format=%h -- '<path>'` prints a hash (the first note below) |
| 3 plan | `plan` | `/forge:plan <n>` | a file under `docs/forge/plans/` with the line ``**Spec:** `<that design's path>` `` is committed, checked the same way; in a fix pass after `back design` or `back plan`, also a commit of that file after the last gate (the first note below) |
| 4 implement | `implement` | `/forge:implement <n>` | `<run>/progress.md` has the line `- Final review: done at <short SHA>`, and that commit is on the work branch (`git branch --contains '<short SHA>' --format '%(refname:short)'` lists it); no row of its table is `implementing`, `reviewing` or `fixing <k>` |
| 5 finalize | `finalize` | `/forge:finalize <n>` | see 1.6 |
| 6 verify | `verify` | `/forge:verify <pr>` or `/forge:verify --publish <pr>`, only when 1.6 says so | the head check says verified (`SKILL.md`) |
| 7 watch | `watch` | `/forge:watch <pr>` | returned, and the head check (1.7) |

Notes that go with the table:

- **`<run>/local-docs.md` exists:** the repository keeps the design and the plan out of git, so rows 2
  and 3 are not judged by a commit. Design is done when the file on the `- Design:` line exists and holds
  the `- Issue:` line, plan when the file on the `- Plan:` line exists and holds the `**Spec:**` line.
  Wherever a fix pass asks for a commit of the document after the last gate, the time on its
  `- Design version:` or `- Plan version:` line must be after the time of the last `gate` line instead.
- `<gate sha>` is the SHA of the last `gate` line of `<run>/develop/log.md`. A **fix pass** is the stretch
  after a `back` line and before the next `gate` line; the **target** is the step named by the last
  `back` line (3.1 of `references/3-resume.md`). Only in a fix pass is a new commit required, and only
  from the target on: design needs one after `back design`, plan after `back design` or `back plan`. A
  design that a `back plan` left alone is done by its old commit, since design does not read `PL-`
  answers. The older commit of a step that is redone proves nothing, so a skill that returns with no
  new commit applied nothing: it stopped, or the answer matched no row (design), or every `PL-` answer
  was word for word what the plan already held (plan; a changed answer to a `PL-` row that an earlier
  gate settled is applied again and committed). `gate.md` says which (`design: answers.md`,
  `plan: answers.md`, a `[blocked]` line). Not done: stop, and name those lines.
- A row of `progress.md` that is `blocked`, or `pending` because it takes from a blocked one, is not a
  stop. implement already wrote its `[blocked]` lines; the gate shows them. Say how many there are in
  the progress report.
- design and plan call `/forge:review-design` themselves. If its report ends with a line that points to
  a SuperPowers next step, ignore that line: the next step is the next row of this table.
- A skill that cannot be started (the call is refused, the skill is not found) is a stop. Do not do its
  work yourself and do not call another skill in its place.
- implement stops by itself when there is no plan, the environment cannot be built, and so on, and says
  so in `gate.md`. You see it as "not done" in the table: stop, and name its `[blocked]` lines.
- A step's own `gate.md` lines are not your business here; the gate reads them all.

## 1.6 After finalize (Step 5)

finalize verifies the commit on this machine (`/forge:verify --local`), **then** pushes the work
branch, opens or updates the draft PR, sets `pr` in `active`, puts the result on the PR
(`/forge:verify --publish`) and returns. No PR exists before the work was tried on its screens; do not
make one, and do not push, in its place. It does not call watch in the chain.
A finalize that stopped before its push leaves the PR head where it was, and on a second pass the
evidence too when it stopped before its verification: the head can then look verified when nothing new
was pushed. These checks come first, in
this order:

1. **`pr` in `active` is not a number:** finalize made no PR. **Stop**, and name its `[blocked]`
   `finalize:` lines; if it left none, write yours (`-- develop: finalize`).
2. **A stop of finalize.** Finalize writes a `[blocked]` line when it stops, and rewrites all its own
   lines on every call, so a line left now is from this call:

   ```bash
   grep -E '^- \[blocked\] .* -- finalize: (Step [01256]|security )' '<run>/gate.md' 2>/dev/null
   ```

   Any line printed (`finalize: Step 0`, `Step 1` with or without a check name, `Step 2`, `Step 5`,
   `Step 6`, or `security <file>:<line>`) is a stop of finalize: **stop**, and name those lines. The lines
   `finalize: Step 3` and `Step 4` (a review that was not available) and `Step 7` are not stops and are
   not matched.
3. **The checkout and the PR.** Run the head check (`SKILL.md`) and compare `localHead` (or
   `git rev-parse HEAD`) with `prHeadSha`. A PR head that cannot be read: **stop**. They differ:
   finalize did not push what the checkout holds, or someone pushed to the PR since. **Stop**, even
   when a `finalize: Step 7` line is there, and say which of the two it looks like (`git log
   '<prHeadSha>..HEAD' --oneline` lists the commits that were not pushed). Where a stop in 1 to 3 has no
   `[blocked]` line yet, write yours (`-- develop: finalize`).
4. **Verified, and on GitHub.** Log `done finalize`. Then:
   - **The head check does not say verified** (the PR moved, or there is no evidence): write `stage`
     `verify`, call `/forge:verify <pr>`, and run the head check again. Verified: log `done verify` and
     go to 1.7. Otherwise stop.
   - **It says verified:** the evidence was written before the push, so look whether the result reached
     GitHub (`<sha>` is `prHeadSha`):

     ```bash
     gh api 'repos/<owner>/<repo>/commits/<sha>/statuses' --jq '[.[] | select(.context == "forge/verify")][0].state // "none"'
     ```

     A state is written before the PR body and the ready mark, so read the body as well:

     ```bash
     gh pr view <pr> -R '<owner>/<repo>' --json body -q .body | sed -n '/forge:verify:start/,/forge:verify:end/p' | grep -c -F '<sha>'
     ```

     A state and a count of 1 or more: log `done verify`, go to 1.7. One of the two is missing, and
     `gate.md` has no `[blocked]` line that ends
     `-- verify: Step 4` (a write that was refused is not tried again): write `stage` `verify`, call
     `/forge:verify --publish <pr>` (it can be repeated safely), log `done verify`, go to 1.7. Missing with such a line: log
     `done verify` and go to 1.7; the gate shows the line.

   A `finalize: Step 7` line stays in `gate.md`: it is finalize's, and the gate shows it with a note of
   what ran after it.

## 1.7 Watch, and the way back to verify (Step 7)

watch runs until two checks five minutes apart are clear, or until its cap, and puts what waits on a
person into `gate.md` as `[waiting]` instead of waiting. A new commit on the PR after its last
verification (a person's push, a bot's) leaves the head unverified. The loop is: watch, head check,
and, if the head is not verified, verify and watch again.

1. Write `stage` `watch`. Call `/forge:watch <pr>`.
2. Run the head check.
   - **verified**: log `done watch`. Go to the gate (`references/2-gate.md`).
   - **unknown**: stop.
   - **stale** or **none**: the head moved after watch's last verification. This is a **return**. Let
     `n` be the number of `return` lines in the log after its last `start` or `gate` line, plus this one
     (the log keeps the count across a resume). At `n` = 3, **stop**: write `[blocked]`
     (`-- develop: head`) naming `evidenceSha` and `prHeadSha` and saying that the PR head keeps moving,
     so something else is pushing to it; do not verify a fourth time. Otherwise log `return <n>`
     (`printf '%s return <n>\n' "- $(date -u +%Y-%m-%dT%H:%M:%SZ)" >> '<run>/develop/log.md'`), write
     `stage` `verify`, call `/forge:verify <pr>`, log `done verify`, and go back to 1 (watch looks at the
     new commit's CI and threads).
3. Two returns at most, so three watch runs at most in a pass. A `failure` or `pending` status in
   `result.json` is not a stop and not a return: it is the person's to read at the gate. A watch that
   stopped has said why in `gate.md`; the gate shows it.
