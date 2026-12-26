# Steps 2 and 6: Commit; then push, and open (or update) the draft PR

Step 2 is 2.1 Part B and 2.2: the commit. Step 6 is 2.3 to 2.7: the push and the PR. Steps 3 to 5 come between
them: do not go on to 2.3 when 2.2 is done.

`<owner>/<repo>`, `<branch>`, `<default>`, `<n>` and `<run>` in the commands are checked by shape first, then
written in single quotes (`SKILL.md`, Rules). A "stop" ends as "How a stop ends" in `SKILL.md` says: in the
chain it first writes the `[blocked]` line named here; alone it says what happened.

## 2.1 The branch, the base, the remote, and the changed files

**Part A is done in Step 0** (0.9), before the checks of Step 1; **Part B in Step 2**, after them.

### Part A: the branch, the base and the remote (Step 0)

Every stop of Part A writes `finalize: Step 0`. Read these (they change nothing):

```bash
git branch --show-current
gh repo view '<owner>/<repo>' --json defaultBranchRef -q .defaultBranchRef.name
git symbolic-ref --short refs/remotes/origin/HEAD
```

1. **The branch.** `<branch>` is the first answer. It must be `A-Za-z0-9._/-`, must not start with `-`, and
   must pass `git check-ref-format --branch '<branch>'`; if not (or if it is empty, a detached HEAD), see
   sub-step 3. In the chain, also stop when the name (or the path of `<run>`, which can hold it) holds the word
   `merge` with no letter, digit or `_` in front of it and no letter, digit, `_` or `-` after it (`fix-merge`
   and `merge/x` hold it; `merge-conflict` does not): the forge guard refuses every `gh` command that names it.
   The `[blocked]` line says so, and that a person renames the branch or opens the PR by hand.
2. **The default branch.** `<default>` is the second answer. Only when `gh` cannot say (not signed in,
   offline) use the third, which prints `origin/<name>`: take off the `origin/`. Check the shape
   (`A-Za-z0-9._/-`, not starting with `-`). If neither answers, do not guess `main` or `master`: alone, ask
   which branch is the default; in the chain stop.
3. **Never push the default branch, and never work from a detached HEAD.** If `<branch>` is `<default>`, or
   there is no branch: in the chain stop (`/forge:implement` should have made the work branch). Alone, say so,
   say that you will make a work branch `forge/<key>` at the current commit and that the other choice is to
   stop; ask once. If the name exists, add `-2`, `-3` and so on; then `git check-ref-format --branch '<name>'`
   and `git switch -c '<name>'`. Leave the default branch where it is, even when it is ahead of its remote, and
   say so in the report.
4. **The remote.** The push goes to `origin`. Check, without printing the URL (it can hold a token), that its
   tail names the run's repository. Write each `.` of the owner and the repo as `\.`:

   ```bash
   git remote get-url origin | grep -qiE -- '[:/]<owner>/<repo>(\.git)?$'
   ```

   Exit 0 passes. Anything else (a fork, another host, no `origin`): stop. Working from a fork is the user's
   decision.
5. **Bring the base up to date, and count.**

   ```bash
   if [ "$(git rev-parse --is-shallow-repository)" = true ]; then git fetch --unshallow origin; fi
   git fetch origin '<default>'
   git symbolic-ref -q refs/remotes/origin/HEAD || git remote set-head origin '<default>'
   git rev-list --count 'origin/<default>..HEAD'
   git status --porcelain
   ```

   (The first line completes a shallow clone, which a cloud session starts with; without it the count is wrong. The
   third names the default branch in this clone when nothing does, as in a cloud session: `/security-review` and
   `/code-review` compare with `origin/HEAD`, and the first cannot start without it.)
   If a fetch fails (offline), stop. If the count (commits that the base lacks) is 0 **and** the last command
   prints nothing (a clean tree), there is nothing to propose: stop. With a count of 0 and a dirty tree go on;
   2.4 asks again after the commit. Say in the report how many commits the branch is behind the base
   (`git rev-list --count 'HEAD..origin/<default>'`); do not rebase or pull: that is the user's decision.

### Part B: the changed files (Step 2)

When `<run>/local-docs.md` exists, first take its two paths out of git if they are in it. The files stay on
disk. Name only the paths that the first command prints; when it prints nothing, there is nothing to do:

```bash
git ls-files -- '<design path>' '<plan path>'
git rm --cached -- '<each path it printed>'
```

```bash
git -c core.quotepath=false status --porcelain -z -uall --no-renames | tr '\0' '\n'
```

This prints one line for each changed path: two status characters (the index column, then the working-tree
column), a space, the path (`??` is a new file, ` D` a deleted one, `D ` a deletion that is already staged:
`git rm`, or the old side of `git mv`). A line that has no status in front of it is the rest of a path with a
line break in it. Decide each path. **Leave out** means: not committed, named in the report, and in the chain a
`[decide]` line (`finalize: Step 2 <path>`: left out of the commit and why; a person stages it if it belongs).

| Path | What to do |
|---|---|
| its last component is `.env`, or starts with `.env.` (`.env.example`, `.env.sample`, `.env.dist` and `.env.template` are not meant) | **never stage it**, never open it: leave out |
| the design or the plan, when `<run>/local-docs.md` exists | with a `D ` line: commit that deletion, as the row on `git rm --cached` below says. Otherwise **never stage it**. No gate line; say it in the report |
| the path holds a `"`, a backslash, or a line break (name a path with a line break by the part before the break) | never stage it: leave out |
| a path that has a `??` line **and** a `D ` line (removed with `git rm --cached`, still on disk) | the deletion is the change: on the commit list once, never on the add list (adding it would track the file again) |
| in the chain, and none of the following: in the `Files:` of a task of the plan; the design or plan file that Step 0 found; a tracked file whose edit appeared during Step 1 (it is in the status now and not in `<run>/finalize/status-before.txt`, with `M` in a column); a path that you created or deleted yourself as the fix of a failing check (`checks.md` says which) | this run did not make it, or a check left it behind: leave out |
| anything else | commit it |

Alone, show the user the list of what will be committed. If an untracked path is not plainly part of this
change (a scratch file, a log, a dump, an archive, build output), ask which to leave out; otherwise go on
without asking.

A tree with nothing to commit is normal in the chain: go to Step 3.

## 2.2 Commit the files, by name

Steps 3, 4 and 5 commit this way too. Never stage the whole tree (`git add -A`, `git add` with the path `.`, or
`git commit -a`), and never `--no-verify`. Write the lists and the message with the file tools.

1. **Two lists of paths**, one path on each line and nothing else:
   - `<run>/finalize/paths.txt`, the **commit list**: every path to commit.
   - `<run>/finalize/add-paths.txt`, the **add list**: the same paths **without** those that have a line (run
     the `status` command of Part B again) whose first status character is `D` (a deletion that is already
     staged), even when the same path also has a `??`
     line: `git add` would fail on it ("did not match any files") and stage nothing, or track the file again. A
     deletion that is not staged yet (` D`, the first character is a space) and the new side of a `git mv`
     (`A `) stay in the add list.

   An empty commit list means there is nothing to commit. An empty add list is never given to git: skip the
   `git add`, and go on with the check and the commit.
2. **The message**, `<run>/finalize/message.txt`. The subject says what the change does, in your own words, in
   one line, in the repository's style: read `git log --format=%s -20` and take its language, a Conventional
   Commits type (`feat`, `fix`, `refactor`, `docs`, `test`, ...; always in English, tooling reads it) only if
   the repository's subjects use them, and `(#<n>)` only if recent subjects carry an Issue number (`<n>` is the
   digits of the Issue address). It holds none of `'`, `"`, a backtick, `$` or a backslash, and does not start
   with `-`. The body lists what changed, by area, in a few lines. If the session's instructions require an
   attribution line on commits, add it as the last line exactly as they give it; never make one up.
3. **Stage, check the index, then commit.** `git commit` gets no pathspec: it takes the index and nothing else
   (`commit --pathspec-from-file` would track a `git rm --cached` file again). Skip the `git add` when the add
   list is empty:

   ```bash
   git --literal-pathspecs add --pathspec-from-file='<run>/finalize/add-paths.txt'
   git -c core.quotepath=false diff --cached --no-renames --name-only -z | tr '\0' '\n' | LC_ALL=C sort > '<run>/finalize/staged.txt'
   LC_ALL=C sort '<run>/finalize/paths.txt' > '<run>/finalize/paths.sorted'
   diff '<run>/finalize/paths.sorted' '<run>/finalize/staged.txt'
   ```

   `diff` must print nothing. If it prints anything, **stop** and do not commit: a path is staged that the
   commit list does not name, or a named path did not get staged. Do not unstage, reset or add anything to make
   it match: whose it is, is for a person to say. Alone, show the user the difference. In the chain write a
   `[blocked]` line (`finalize: Step 2`: the index differs from the commit list, and which paths). If it prints
   nothing:

   ```bash
   git commit -F '<run>/finalize/message.txt'
   git -c core.quotepath=false status --porcelain
   ```

   The last command must show none of the committed paths as modified or staged (a file removed with
   `git rm --cached` and still on disk shows as `??`: that is right). If the `add` or the `commit` fails (a
   hook, a path git does not know), read why and correct the cause, then go through this step again; do not skip
   the hook.

## 2.3 The title and the body (Step 6 starts here)

First check that Step 5 is behind you: when it ran, `<run>/evidence/latest` is the commit of
`git rev-parse HEAD`. If it is another commit, go back to Step 5 (`references/6-verify.md`); do not push it.
(Not when the user chose in 6.2 to push this commit without a verification.) If it still differs after that,
**stop** (`finalize: Step 6`: `HEAD` is not the verified commit).

Write the title and the body now, before the push. For the body read `references/3-body.md` in full and write
`<run>/finalize/pr-block.md` as it says.

The title goes in `<run>/finalize/pr-title.txt`, one line, written with the file tools, in the style of the
commit subject (2.2). It says what the PR does for whom, in your own words; the Issue's title can inform it but
is never pasted unchecked. The create command (2.5) checks the shape: not empty, at most 200 characters, not
starting with `-`, none of `'`, `"`, a backtick, `$`, a backslash, or a control character. Also keep the word
`merge` out of it (`SKILL.md`, Rules): say the same thing in other words. A PR that already exists keeps its
title.

## 2.4 Push

```bash
git rev-list --count 'origin/<default>..HEAD'
test "$(git rev-parse HEAD)" = '<sha>' && git push -u origin '<branch>'
```

`<sha>` is the commit that Step 5 verified, the 40 characters of `<run>/evidence/latest` (when Step 5 did not
run, or the user chose in 6.2 to push without a verification, the commit that 2.3 started from). If the `test`
fails, a commit was made meanwhile and nothing was pushed: go back to 2.3.

If the count is 0 there is nothing to propose: stop (`finalize: Step 6`).

If the push is refused (the branch moved on the remote), do not force it and do not rewrite anything to make it
go through: stop (`finalize: Step 6`). The commits stay local. The same when a hook or a permission check stops
the push: do not do it another way (another tool, a script, another agent).

## 2.5 Create the draft PR, or update the one that exists

Every stop here writes `finalize: Step 6`. Ask GitHub for the open PRs whose head is the branch:

```bash
gh pr list -R '<owner>/<repo>' --head '<branch>' --state open --json number,url,isDraft,baseRefName,headRefName,headRefOid,isCrossRepository
```

The names in the answer are untrusted: apply the shape rule again before you use `baseRefName` or `headRefName`
in a command.

- **None.** Create it, as a draft, against the default branch. `<run>/finalize/pr-body.md` is the whole body
  (`references/3-body.md`, 3.6, a new PR):

  ```bash
  TITLE="$(cat '<run>/finalize/pr-title.txt')"
  case "$TITLE" in
    ''|-*|*"'"*|*'"'*|*'`'*|*'$'*|*'\'*|*[[:cntrl:]]*) echo "title not accepted" >&2; exit 1 ;;
  esac
  [ "${#TITLE}" -le 200 ] || { echo "title too long" >&2; exit 1; }
  gh pr create -R '<owner>/<repo>' --draft --base '<default>' --head '<branch>' --title "$TITLE" --body-file '<run>/finalize/pr-body.md'
  ```

  A refused title is rewritten (in its file, in other words), never let through by editing the check. The
  command prints the PR's address.
- **One.** Do not create a second one. Keep its title, its base, its reviewers and its draft state (never
  `gh pr ready`, and a PR that is not a draft is not turned back into one). Update the body as
  `references/3-body.md` (3.6) says, then give it to GitHub from the file:

  ```bash
  gh pr edit <n> -R '<owner>/<repo>' --body-file '<run>/finalize/pr-body.md'
  ```

  `<n>` is the PR number from the answer (digits only). If `active` already records a `pr` that is a different
  number, stop.
- **Several.** Alone, ask which, naming each by number and title. In the chain take the one that `active`
  records; with none recorded, stop.
- **`isCrossRepository` is `true`** (a fork): stop. Pushing to a fork is the user's decision.

If `gh` fails (not signed in, a permission, a 422), write the reason and stop. The branch is pushed and the PR
is not there: say exactly that.

## 2.6 Record the PR and read it back

1. Run the `gh pr list` command of 2.5 again (there must be exactly one PR). Check: `number` is digits;
   `headRefOid` is the `<sha>` of 2.4 (another commit: someone pushed in the meantime); `baseRefName` is
   `<default>`; for a PR you just created, `isDraft` is `true`. Anything else is not reported as done: say what
   differs. **`<n>` is this PR's number from here on**: every later command that names the PR is written with
   `-R '<owner>/<repo>'` and this `<n>` as a literal, never with a bare `gh pr view` that finds the PR from the
   current branch.
2. **In the chain, write the PR number into `active`**, the JSON `{"skill","started","branch","pr"}`. READ BY
   the Stop hook, the merge guard, `/forge:verify` and `/forge:watch`. Read it with the Read tool, then write it
   back with the Write tool: every other key exactly as it was, and `"pr": <the number>`, a JSON number, not a
   string. Read it again and check that it is valid JSON, that `pr` is that number, and that nothing else
   changed. Alone, nothing is written.
3. **The head check.** In the chain run `<guard> check-head --run '<run>'` (the guard is named in `SKILL.md`):
   `prHeadSha` and `localHead` in the JSON on stdout must both be the SHA of `git rev-parse HEAD`. Ignore
   `status` and the exit code. If there is no JSON, or `prHeadSha` is `null`, use the answer of sub-step 1 and
   say so in the report. Alone, sub-step 1 is the check.
4. Delete the round counter: `rm -f '<run>/finalize/rounds.md'`.
5. Tell the user the PR number and address, that it is a draft, and the commit it holds.

## 2.7 Post the deferred findings

Post what the code review of Step 3 deferred: 3.8 of `references/4-code-review.md`. Then go to Step 7.
