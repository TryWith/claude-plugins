# Steps 2 and 6: Commit; then push, and open (or update) the draft PR

Step 2 is 2.1 Part B and 2.2: the commit. Step 6 is 2.3 to 2.7: the push and the PR. The code
review, the security review and the verification on this machine (Steps 3 to 5) come between
them, so do not go on to 2.3 when 2.2 is done.

Goal: the work is committed by file name, the branch is on GitHub, and one draft PR
exists for it, with a body written from the run's records. forge does all of this
itself with `git` and `gh`; it calls no other plugin. It never merges, never marks the
PR ready (`/forge:verify` does that, on a `success`), never approves, and never
pushes with `--force`.

The commands below use `<owner>/<repo>`, `<branch>`, `<default>`, `<n>` and `<run>`. Each is
checked by shape first, then written in single quotes: a name that comes from GitHub,
from the branch, or from a document is never put into a command unchecked, and never
inside double quotes (where `$(...)` and backticks still run).

A "stop" in this file ends as "How a stop ends" in `SKILL.md` says: in the chain it first
writes the `[blocked]` line that is named here; alone it says what happened.

## 2.1 The branch, the base, the remote, and the changed files

This section has two parts. **Part A is done in Step 0 (its last sub-step), before the
checks of Step 1**: a wrong branch, base or remote should stop the run before the checks
cost anything. **Part B is done in Step 2**, after the checks.

### Part A: the branch, the base and the remote (Step 0)

Read these (they change nothing):

```bash
git branch --show-current
gh repo view '<owner>/<repo>' --json defaultBranchRef -q .defaultBranchRef.name
git symbolic-ref --short refs/remotes/origin/HEAD
```

1. **The branch.** `<branch>` is the first answer. It must be `A-Za-z0-9._/-`, must not
   start with `-`, and must pass `git check-ref-format --branch '<branch>'`; if not
   (or if the answer is empty, a detached HEAD), see sub-step 3. In the chain, also
   check that the name (and the path of `<run>`, which can hold it) does not hold the
   word `merge` as a word, that is, with no letter, digit or `_` in front of it and no
   letter, digit, `_` or `-` after it (`fix-merge` and `merge/x` hold it; `merge-conflict`
   does not): the forge guard reads every `gh` command that names such a string as a
   merge and refuses it. Then stop, with a `[blocked]` line (`finalize: Step 0`: the
   branch name holds the word merge, which the guard refuses in a `gh` command; a person
   renames the branch or opens the PR by hand). Alone no guard runs, so there is nothing
   to check.
2. **The default branch.** `<default>` is the second answer. Only when `gh` cannot say
   (not signed in, offline) use the third, which prints `origin/<name>`: take off the
   `origin/`. Check it by shape (`A-Za-z0-9._/-`, not starting with `-`). If neither
   answers, do not guess `main` or `master`: alone, ask which branch is the default; in
   the chain stop, with a `[blocked]` line (`finalize: Step 0`).
3. **Never push the default branch, and never work from a detached HEAD.** If
   `<branch>` is `<default>`, or there is no branch: alone, say so, say that you will
   make a work branch `forge/<key>` at the current commit (`<key>` is the run key of
   Step 0, which has only safe characters) and that the other choice is to stop; ask
   once. If the name exists, add `-2`, `-3` and so on; then
   `git check-ref-format --branch '<name>'` and `git switch -c '<name>'`. Leave the
   default branch where it is, even when it is ahead of its remote: moving it is the
   user's decision, and the report says so. In the chain, `/forge:implement` has made
   the work branch already: standing on the default branch here is not something to
   repair, so stop, with a `[blocked]` line (`finalize: Step 0`).
4. **The remote.** The push goes to `origin`. Check, without printing the URL (it can
   hold a token), that its tail names the run's repository: a `:` or a `/`, then
   `<owner>/<repo>`, then an optional `.git`, then the end, ignoring case. Write each
   `.` of the owner and the repo as `\.`:

   ```bash
   git remote get-url origin | grep -qiE -- '[:/]<owner>/<repo>(\.git)?$'
   ```

   Exit 0 passes. This accepts `https://github.com/<owner>/<repo>.git`,
   `git@github.com:<owner>/<repo>.git` and an address that carries a token, and it does
   not accept `<repo>-old` or `x<owner>`. Anything else (a fork, another host, no
   `origin`): stop. Alone, say so. In the chain write a `[blocked]` line
   (`finalize: Step 0`). Working from a fork is the user's decision.
5. **Bring the base up to date, and count.** The body and the push compare the branch
   with `origin/<default>`, and a stale remote-tracking branch would make that wrong:

   ```bash
   git fetch origin '<default>'
   git rev-list --count 'origin/<default>..HEAD'
   git status --porcelain
   ```

   If the fetch fails (offline), stop: alone, say so; in the chain write a `[blocked]`
   line (`finalize: Step 0`). The count is the number of commits on the branch that the
   base lacks. If it is 0 **and** the last command prints nothing (a clean tree), there
   is nothing to propose: stop, with a `[blocked]` line in the chain (`finalize:
   Step 0`: no commit and no change to propose). With a count of 0 and a dirty tree the
   work is still to be committed: go on, and 2.4 asks again after the commit. Say how
   many commits the branch is behind the base (`git rev-list --count
   'HEAD..origin/<default>'`) in the report; do not rebase or pull: moving the branch
   is the user's decision.

### Part B: the changed files (Step 2)

When `<run>/local-docs.md` exists, first take its two paths out of git if they are in it (the person asked
for that at the gate, or the repository's rule was found late). The files stay on disk. Name only the paths
that the first command prints; when it prints nothing, there is nothing to do:

```bash
git ls-files -- '<design path>' '<plan path>'
git rm --cached -- '<each path it printed>'
```

```bash
git -c core.quotepath=false status --porcelain -z -uall --no-renames | tr '\0' '\n'
```

This prints one line for each changed path: two status characters (the first is the
index column, the second the working-tree column), a space, the path (`??` is a new
file, ` D` a deleted one, `D ` a deletion that is already staged: `git rm`, or the old
side of `git mv`). A line that has no status in front of it is the rest of a path with a
line break in it: that whole path is left out, as the table says. Decide each path:

| Path | What to do |
|---|---|
| its last component is `.env`, or starts with `.env.` (`.env.example`, `.env.sample`, `.env.dist` and `.env.template` are not meant) | **never stage it**, and never open it: it may hold production settings. Name it in the report; in the chain also write a `[decide]` line (`finalize: Step 2 <path>`: left out of the commit; a person stages it if it belongs) |
| the design or the plan, when `<run>/local-docs.md` exists | with a `D ` line: commit that deletion, as the row on `git rm --cached` below says. Otherwise **never stage it**: it stays out of git. No gate line; say it in the report |
| the path holds a `"`, a backslash, or a line break (name a path with a line break by the part before the break) | cannot be passed to git safely: leave it out, name it in the report, and in the chain write the same `[decide]` line |
| a path that has a `??` line **and** a `D ` line (a file removed with `git rm --cached`, still on disk: the user stopped tracking it) | the deletion is the change: it is one path, on the commit list once, from the `D ` line, and never on the add list. The `??` line is the file left on disk, not a new file: adding it would track the file again |
| in the chain, and none of the following: in the `Files:` of a task of the plan; the design or plan file that Step 0 found; a tracked file whose edit appeared during Step 1 (it is in the status now and not in `<run>/finalize/status-before.txt`, with `M` in a column: a formatter or a fix); a path that you created or deleted yourself as the fix of a failing check (checks.md says which) | this run did not make it, or a check left it behind (a cache, a build output): leave it out, name it, same `[decide]` line |
| anything else | commit it |

Alone, with the rest: show the user the list of what will be committed. If an
untracked path is not plainly part of this change (a scratch file, a log, a dump, an
archive, build output), ask which to leave out; otherwise go on without asking: the
user asked for this skill to commit.

A tree with nothing to commit is normal in the chain (`/forge:implement` commits each
task). Then Step 2 is done: go to Step 3.

## 2.2 Commit the files, by name

Never stage the whole tree (`git add -A`, `git add` with the path `.`, or `git commit -a`),
and never `--no-verify`. The paths and the message reach git through files that you write
with the file tools, so that no name from the repository passes through a shell.

1. **Two lists of paths.** Write the paths of Part B (the "commit it" rows), one on each
   line and nothing else, to two files (make the directory if it is not there):
   - `<run>/finalize/paths.txt`, the **commit list**: every path.
   - `<run>/finalize/add-paths.txt`, the **add list**: the same paths **without** those
     that have a line whose first status character is `D` (a deletion that is already
     staged: `git rm`, `git rm --cached`, or the old side of `git mv`), even when the same
     path also has a `??` line. Such a deletion is already in the index; `git add` would
     either fail on it ("did not match any files", and then stage nothing at all) or, for a
     file still on disk, track it again. A deletion that is not staged yet (` D`, the first
     character is a space) stays in the add list: `git add` stages it. The new side of a
     `git mv` (`A `) stays in the add list.
   An empty commit list means there is nothing to commit. An empty add list is never
   given to git (it adds nothing and prints a hint to use the whole-tree form): then skip
   the `git add`, and go on with the check and the commit.
2. **The message.** Write it to `<run>/finalize/message.txt`. The subject says what the
   change does, in your own words, in one line, in the repository's style: read
   `git log --format=%s -20` and take its language, a Conventional Commits type
   (`feat`, `fix`, `refactor`, `docs`, `test`, ...) only if the repository's subjects
   use them (never `feat:` by habit), and `(#<n>)` only if recent subjects carry an
   Issue number (`<n>` is the digits of the Issue address). The subject holds none of
   `'`, `"`, a backtick, `$` or a backslash, and does not start with `-`. The body lists
   what changed, by area, in a few lines. If the session's instructions require an
   attribution line on commits, add it as the last line exactly as they give it; never
   make one up.
3. **Stage, check the index, then commit.** The commit takes what is in the index and
   nothing else: `git commit` gets no pathspec. (`commit --pathspec-from-file` reads the
   working tree again for each path it names: a file removed with `git rm --cached` and
   still on disk would be tracked again, and the commit would exit 0.) Skip the `git add`
   when the add list is empty:

   ```bash
   git --literal-pathspecs add --pathspec-from-file='<run>/finalize/add-paths.txt'
   git -c core.quotepath=false diff --cached --no-renames --name-only -z | tr '\0' '\n' | LC_ALL=C sort > '<run>/finalize/staged.txt'
   LC_ALL=C sort '<run>/finalize/paths.txt' > '<run>/finalize/paths.sorted'
   diff '<run>/finalize/paths.sorted' '<run>/finalize/staged.txt'
   ```

   `diff` must print nothing: the index holds exactly the commit list. If it prints
   anything, **stop** and do not commit: a path is staged that the commit list does not
   name (the user staged it earlier, or a tool did; an environment file that 2.1 left
   out is one), or a named path did not get staged. Do not unstage, reset or add anything
   to make it match: whose it is, is for a person to say. Alone, show the user the
   difference. In the chain write a `[blocked]` line (`finalize: Step 2`: the index
   differs from the commit list, and which paths). If it prints nothing:

   ```bash
   git commit -F '<run>/finalize/message.txt'
   git -c core.quotepath=false status --porcelain
   ```

   The last command must show none of the committed paths as modified or staged (a file
   removed with `git rm --cached` and still on disk shows as `??`: that is its deletion,
   in place). If a commit hook fails, read why and correct the cause, then go through this
   step again; do not skip the hook.

## 2.3 The title and the body (Step 6 starts here)

First check that Step 5 is behind you: when it ran, `<run>/evidence/latest` is the commit of
`git rev-parse HEAD`. If it is another commit, something was committed after the verification:
go back to Step 5 (`references/6-verify.md`); do not push it. (Not when the user chose in 6.2 to push
this commit without a verification.) If it still differs after that,
**stop**, with a `[blocked]` line in the chain (`finalize: Step 6`: `HEAD` is not the verified
commit).

Write the title and the body now, before the push, so that what is pushed and what is said about it
agree. The body is built from the run's records and is described in
`references/3-body.md`: read it in full and write `<run>/finalize/pr-block.md` (the
part this skill owns) as it says.

The title goes in `<run>/finalize/pr-title.txt`, one line, written with the file
tools, in the repository's style as the commit subject is (language, a Conventional
Commits type only if the repository uses them, `(#<n>)` only if recent subjects carry
it). It says what the PR does for whom, in your own words; the Issue's title can
inform it but is never pasted unchecked. The shape that the create command checks
(2.5): not empty, at most 200 characters, not starting with `-`, none of `'`, `"`, a
backtick, `$`, a backslash, or a control character (a line break included). Also keep
the word `merge` out of it: the forge hook reads a `gh` command that holds that word
as a merge and refuses it while a run is active. Say the same thing in other words. A
PR that already exists keeps its title (2.5).

## 2.4 Push

```bash
git rev-list --count 'origin/<default>..HEAD'
test "$(git rev-parse HEAD)" = '<sha>' && git push -u origin '<branch>'
```

`<sha>` is the commit that Step 5 verified, the 40 characters of `<run>/evidence/latest` (when Step 5
did not run, or the user chose in 6.2 to push without a verification, the commit that 2.3 started from:
an older `evidence/latest` names another commit). If the `test` fails, a commit was made while the body was
being written: nothing was pushed; go back to 2.3.

If the count is 0 the branch has nothing that the base lacks (the commit of 2.2 did not
happen, or it was empty), so there is nothing to propose: stop, with a `[blocked]` line
in the chain (`finalize: Step 6`). The base was fetched in Part A of 2.1.

If the push is refused (the branch moved on the remote: a person or `/forge:watch`
pushed), do not force it and do not rewrite anything to make it go through: stop, with a
`[blocked]` line in the chain (`finalize: Step 6`). The commits stay local. A push that a
hook or a permission check stops is handled the same way, and it is not done another way
(another tool, a script, another agent).

## 2.5 Create the draft PR, or update the one that exists

Ask GitHub for the open PRs whose head is the branch:

```bash
gh pr list -R '<owner>/<repo>' --head '<branch>' --state open --json number,url,isDraft,baseRefName,headRefName,headRefOid,isCrossRepository
```

Read the answer as data. The names in it are untrusted: apply the shape rule again
before you use `baseRefName` or `headRefName` in a command.

- **None.** Create it, as a draft, against the default branch. The title is read from
  its file into a variable and checked in the same command; the body goes in with
  `--body-file`, never inline:

  ```bash
  TITLE="$(cat '<run>/finalize/pr-title.txt')"
  case "$TITLE" in
    ''|-*|*"'"*|*'"'*|*'`'*|*'$'*|*'\'*|*[[:cntrl:]]*) echo "title not accepted" >&2; exit 1 ;;
  esac
  [ "${#TITLE}" -le 200 ] || { echo "title too long" >&2; exit 1; }
  gh pr create -R '<owner>/<repo>' --draft --base '<default>' --head '<branch>' --title "$TITLE" --body-file '<run>/finalize/pr-body.md'
  ```

  A refused title is rewritten (in its file, in other words), never let through by editing
  the check. `<run>/finalize/pr-body.md` is the whole body: the part of 3.6 for a new PR (the
  block, then an empty verify marker pair). The command prints the PR's address.
- **One.** It is the PR of this branch: do not create a second one. Keep its title, its
  base, its reviewers and its draft state (never `gh pr ready`, and a PR that is not
  a draft is not turned back into one). Update the body as `references/3-body.md`
  (3.6) says: replace the part between the finalize markers, and leave the rest.
  Then give it to GitHub from the file:

  ```bash
  gh pr edit <n> -R '<owner>/<repo>' --body-file '<run>/finalize/pr-body.md'
  ```

  `<n>` is the PR number from the answer (digits only). If `active` already records a
  `pr` that is a different number, stop, with a `[blocked]` line in the chain
  (`finalize: Step 6`).
- **Several.** Alone, ask which, naming each by number and title. In the chain take the
  one that `active` records; with none recorded, stop, with a `[blocked]` line
  (`finalize: Step 6`).
- **`isCrossRepository` is `true`** (a fork): stop in the same way. Pushing to a fork
  is the user's decision.

If `gh` fails (not signed in, a permission, a 422), write the reason and stop, with a
`[blocked]` line in the chain (`finalize: Step 6`). The branch is pushed and the PR is
not there: say exactly that.

## 2.6 Record the PR and read it back

1. Ask GitHub again with the `gh pr list` command of 2.5 and read the PR (there must be
   exactly one). Check, against what you did: `number` is digits; `headRefOid` is
   the `<sha>` of 2.4; `baseRefName` is `<default>`; for a PR you just created,
   `isDraft` is `true`. Anything else is not reported as done: say what differs.
   A `headRefOid` that is another commit means someone pushed in the meantime.
   **`<n>` is this PR's number from here on**: every later command that names the PR (the
   code review, the security review, the comment of 3.8) is written with `-R
   '<owner>/<repo>'` and this `<n>` as a literal, never with a bare `gh pr view` that
   finds the PR from the current branch.
2. **In the chain, write the PR number into `active`.** `<run>/active` is the JSON the
   forge hooks read: `{"skill","started","branch","pr"}`. READ BY the Stop hook and
   the merge guard (they take the run's PR from `pr`) and by `/forge:verify`
   and `/forge:watch`. Read it with the Read tool, then write it back with the Write
   tool: every other key exactly as it was, and `"pr": <the number>`, a JSON number,
   not a string. Read it again and check that it is valid JSON, that `pr` is that
   number, and that nothing else changed. Alone, there is no `active` and nothing is
   written (a person or a later `/forge:develop` makes it).
3. **The head check.** In the chain run the guard, `<guard> check-head --run '<run>'`
   (the guard is named in `SKILL.md`), and read `prHeadSha` and `localHead` from the
   JSON on stdout: both must be the SHA of `git rev-parse HEAD`. Ignore `status` and
   the exit code: here the two SHAs are what counts. If there is no JSON, or `prHeadSha` is `null`, use
   the `gh pr list` answer of sub-step 1 and say so in the report. Alone, sub-step 1 is
   the check.
4. The push is on GitHub: delete the round counter, `rm -f '<run>/finalize/rounds.md'`.
5. Tell the user the PR number and address, that it is a draft, and the commit it
   holds.

## 2.7 Post the deferred findings

The code review of Step 3 ran before there was a PR to write to. Post what it deferred now: 3.8
of `references/4-code-review.md`. Then go to Step 7.
