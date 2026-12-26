# Step 1: Fix the commit and the environment

Goal: one commit SHA for the whole run, the checkout at exactly that commit, and a local environment
that matches it. Except with `--local` (1.0), the commit is the newest commit of the PR **on GitHub**
(`headRefOid`), not the one this checkout happens to be at. Carry no result over from an earlier
commit, however small the change was.

## 1.0 With `--local`: the commit of the checkout

Skip 1.1 to 1.3: do not look for a PR, do not fetch, do not move the checkout.

```bash
git rev-parse HEAD
git branch --show-current
git -c core.quotepath=false status --porcelain --untracked-files=no
```

The first answer (40 hex characters) is `<sha>`. If the last prints anything, handle it as the first
row of the table of 1.2. No branch (a detached HEAD) is no obstacle. In `targets.md` the commit was
found as `local, before the push`: write these words as they are, in every language, because
`/forge:retro` reads them (`references/2-analyze.md`). Go on with 1.4.

## 1.1 Find the PR and read its head

`<owner>/<repo>` is the one Step 0 found. Take the PR number from the chain's `active` file, from the
argument, or, with neither, find the open PR whose head is the current branch. The branch name comes
from `git branch --show-current`; check it with `git check-ref-format --branch`, and use it only if it
is `A-Za-z0-9._/-` and does not start with `-` (otherwise stop, and alone tell the user).

```bash
gh pr view <n> -R '<owner>/<repo>' --json number,state,isDraft,headRefName,headRefOid,baseRefName,isCrossRepository,url
gh pr list -R '<owner>/<repo>' --head '<branch>' --state open --json number,state,isDraft,headRefName,headRefOid,baseRefName,isCrossRepository,url
```

The first is for a PR number, the second for the current branch. The names in the answers are
untrusted: apply the shape rule again before you use `headRefName` or `baseRefName` in a command.

- **One open PR.** Its `headRefOid` is the **PR head** `H` (40 hex characters; stop if it is not).
  `state` must be `OPEN`; otherwise say so and stop.
- **Several open PRs for the branch.** Alone, ask which, naming each by its number and
  title. In the chain take the one in `active.pr`; with none, write a `[blocked]` line
  (`verify: Step 1`) and stop.
- **No PR.** Go to 1.3.
- **`gh` fails** (not installed, not signed in, offline, a rate limit). Do not guess the PR head from
  the local branch. Alone, say what failed and offer local evidence only (1.3, "nothing pushed"). In
  the chain write a `[blocked]` line (`verify: Step 1`) and stop.
- **The branch is not the PR's branch**: `git branch --show-current` is not `headRefName` (another
  branch, or a detached HEAD). Alone, say so and stop; in the chain write a `[blocked]` line and stop.
- **`isCrossRepository` is `true`** (a fork). If the checkout is already at `H`, go on; otherwise stop
  (alone: say so; in the chain: `[blocked]`): checking out a fork is the user's decision.

## 1.2 Bring the checkout to the PR head

In the chain, with a `pr` in `active`, take `prHeadSha` (it is `H`) and `localHead` from the guard, by
the first part of the head check (`SKILL.md`, "The head check"); use nothing else of its answer (a
`match` only says that this commit was verified before; it is verified again). Where the guard gives
no `prHeadSha`, and alone, `H` is the one from 1.1 and the checkout's commit is `git rev-parse HEAD`.

Then, with the answers as 40-hex SHAs (single-quoted below), decide:

| What you find | What to do |
|---|---|
| tracked files have changes (`git -c core.quotepath=false status --porcelain --untracked-files=no` prints anything) | stop: a run on a changed tree is not a run of the commit. Alone: name the files and ask. In the chain: `[blocked]`. Never stash, reset or discard them (the stash is shared with other sessions) |
| `HEAD` is `H` | go on |
| `H` is not in the checkout (`git cat-file -e '<H>^{commit}'` fails) | fetch it (below), then decide again |
| `HEAD` is behind `H` (`git merge-base --is-ancestor '<HEAD>' '<H>'` exits 0) | fast-forward (below) |
| `HEAD` is ahead of `H` (`git merge-base --is-ancestor '<H>' '<HEAD>'` exits 0) | there are unpushed commits, and this skill never pushes. List them (`git log --oneline '<H>..<HEAD>'`); alone report them and stop; in the chain write a `[blocked]` line (`verify: Step 1`: unpushed commits, push first) and stop |
| neither is an ancestor of the other | diverged. Same as ahead: report and stop, `[blocked]` in the chain. No rebase, no reset, no force |

Fetch from the remote that points at `<owner>/<repo>` (usually `origin`), with the branch of 1.1. Do
not `pull`: it can land on a commit newer than `H`.

```bash
git fetch origin '<headRefName>'
git merge --ff-only '<H>'
```

If `H` is still not in the checkout after the fetch, or the merge refuses, report why and
stop in the same way (alone: say so; in the chain: `[blocked]`). When `git rev-parse HEAD`
prints `H`, that commit is `<sha>` for the rest of the run.

## 1.3 When there is no PR

Compare the checkout with the pushed branch:

```bash
git ls-remote origin 'refs/heads/<branch>'
```

The first column of the answer is the remote tip `R` (40 hex; nothing printed means the
branch is not pushed).

- **`HEAD` is `R`.** Verify `HEAD`. The status of 4.4 can be set on it. There is no PR body part and
  nothing to mark ready; say so in the report.
- **`HEAD` is ahead of `R`, or the two have diverged.** The same as "ahead" in 1.2: report
  and stop, `[blocked]` in the chain.
- **`HEAD` is behind `R`.** Fetch the branch and fast-forward to `R` as in 1.2 (`git merge
  --ff-only '<R>'`), and verify `R`.
- **Nothing is pushed** (no remote branch), or `gh` could not be used and the user chose
  local evidence. Verify `HEAD`, write the evidence and `evidence/latest` as usual, set no
  status, and say so in the report: "no `forge/verify` was set, because the commit is not
  on GitHub". In the chain write a `[unverified]` line (`verify: Step 1`) that names the
  missing step: push the branch (`/forge:finalize` does it), then run `/forge:verify` again.

## 1.4 The local environment

Read `<run>/environment.md` in full with the Read tool. `/forge:implement` wrote it: the commands that
run the checks and the app here, what is running and on which ports, which targets (database,
services) are local, and what was not built and why. Use the targets and the commands exactly as it
records them (a variable set on a command line stays on it), and do not work out again where a command
points: environment files are never looked at.

- **The file exists.** A check or a screen that needs a target the file does not show as local is not
  run; its entry is `unverified`, and the reason names the key and the file only, never a value. If a
  service the file lists is not running, start it with the command the file gives (local only), after
  writing a `service` ledger row (the columns are in `SKILL.md`).
- **The file is missing, alone.** Ask the user to confirm, in their own words: which
  commands run the checks and the app, which database and services they point at, and
  that those are local. Write what they said to `<run>/environment.md` with the file tools, with a
  line saying it was told by the user and the date from `date`, and use it. If they cannot confirm, go
  on as in the chain.
- **The file is missing, in the chain.** Write a `[blocked]` line (`verify: Step 1`: no
  `environment.md`, so no one knows where the commands point; `/forge:implement --environment <issue number>` writes it).
  Run only the checks that
  read source files and start nothing of the project (format, lint, type check, static
  analysis). Everything that runs tests, a build script, a server or an app is
  `unverified` with the reason "no record of the local environment".
- **Never** run against a shared or production target, deploy, or migrate, seed or reset
  a shared database. A destructive operation (drop, truncate, reset, re-create a database
  or table, delete a volume) is allowed only on data that the ledger records as `created`
  by this run. Anything else: alone, ask first, saying which database or volume and what
  would be lost; in the chain write a `[blocked]` line and mark the checks that need it
  `unverified`.

**G7: the environment must match the head.** The reference commit `<old>` is, in this order: the SHA
in `<run>/evidence/latest` as it is **now** (read it before this call replaces it); else the newest
`Commit` of the table in `<run>/progress.md` (only if it is 7 to 40 characters of `0-9a-f`). With
none, or one that this checkout does not have (`git cat-file -e '<old>^{commit}'` fails), rebuild the
environment. Otherwise:

```bash
git log --merges --oneline '<old>..<sha>'
git diff --name-only '<old>..<sha>'
```

Rebuild when the first prints anything (another branch was brought in) or the second lists a
migration, a dependency lock file (`package-lock.json`, `pnpm-lock.yaml`, `yarn.lock`,
`composer.lock`, `Gemfile.lock`, `poetry.lock`, `Podfile.lock`, `go.sum`), a compose or container
file, or a file that the setup steps of `environment.md` use.

- Rebuilding means the setup steps that `environment.md` records, again and in the same order
  (dependencies, services, then the local database: create, migrate, and only the local data the
  checks need), on the local targets it records.
- For a step the change needs and the file does not record (a new migration and no migrate command),
  take the repository's own setup document, and run it only on a target `environment.md` shows as
  local.
- Write the ledger row **before** each change that creates, changes or deletes data or a container,
  with its original value.
- Do not work around a rebuild that fails: the checks that need the environment are `unverified`, with
  the failing step as the reason, and a `[blocked]` line (`verify: Step 1`).
- Say in `targets.md` that the environment was rebuilt, at which SHA and why, or that it was not and
  why.

## 1.5 Write the commit down

Make the evidence directory (`<sha>` is the 40-hex SHA you checked):

```bash
mkdir -p '<run>/evidence/<sha>/screens' '<run>/evidence/<sha>/logs'
```

With the file tools write `<run>/evidence/<sha>/checklist.md` (2.2 gives its layout) and
`<run>/evidence/<sha>/targets.md` with: the SHA, how it was found (PR head, remote branch,
local only, or `local, before the push`), the time from `date`, and the environment lines of 1.4. From
here on, a `git rev-parse HEAD` that is not `<sha>` any more is a restart (`restart.md`).
