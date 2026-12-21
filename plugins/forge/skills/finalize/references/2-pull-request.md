# Step 2: Commit, push, and open (or update) the draft PR

Goal: the work is committed by file name, the branch is on GitHub, and one draft PR
exists for it, with a body written from the run's records. forge does all of this
itself with `git` and `gh`; it calls no other plugin. It never merges, never marks the
PR ready (`/forge:verify` does that, on a `success`), never approves, and never
pushes with `--force`.

The commands below use `<owner>/<repo>`, `<branch>`, `<default>` and `<run>`. Each is
checked by shape first, then written in single quotes: a name that comes from GitHub,
from the branch, or from a document is never put into a command unchecked, and never
inside double quotes (where `$(...)` and backticks still run).

## 2.1 The branch, the base, and what there is to commit

Read these (they change nothing):

```bash
git branch --show-current
gh repo view '<owner>/<repo>' --json defaultBranchRef -q .defaultBranchRef.name
git symbolic-ref --short refs/remotes/origin/HEAD
git -c core.quotepath=false status --porcelain -z -uall --no-renames | tr '\0' '\n'
```

1. **The branch.** `<branch>` is the first answer. It must be `A-Za-z0-9._/-`, must not
   start with `-`, and must pass `git check-ref-format --branch '<branch>'`; if not
   (or if the answer is empty, a detached HEAD), see sub-step 3. In the chain, also
   check that the name (and the path of `<run>`, which can hold it) does not hold the
   word `merge` as a word, that is, with no letter, digit or `_` in front of it and no
   letter, digit, `_` or `-` after it (`fix-merge` and `merge/x` hold it; `merge-conflict`
   does not): the forge guard reads every `gh` command that names such a string as a
   merge and refuses it. Then write a `[blocked]` line (`finalize: Step 2`: the branch
   name holds the word merge, which the guard refuses in a `gh` command; a person
   renames the branch or opens the PR by hand) and stop. Alone no guard runs, so there
   is nothing to check.
2. **The default branch.** `<default>` is the second answer. Only when `gh` cannot say
   (not signed in, offline) use the third, which prints `origin/<name>`: take off the
   `origin/`. Check it by shape (`A-Za-z0-9._/-`, not starting with `-`). If neither
   answers, do not guess `main` or `master`: alone, ask which branch is the default; in
   the chain write a `[blocked]` line (`finalize: Step 2`) and stop.
3. **Never push the default branch, and never work from a detached HEAD.** If
   `<branch>` is `<default>`, or there is no branch: alone, say so, say that you will
   make a work branch `forge/<key>` at the current commit (`<key>` is the run key of
   Step 0, which has only safe characters) and that the other choice is to stop; ask
   once. If the name exists, add `-2`, `-3` and so on; then
   `git check-ref-format --branch '<name>'` and `git switch -c '<name>'`. Leave the
   default branch where it is, even when it is ahead of its remote: moving it is the
   user's decision, and the report says so. In the chain, `/forge:implement` has made
   the work branch already: standing on the default branch here is not something to
   repair, so write a `[blocked]` line (`finalize: Step 2`) and stop.
4. **The remote.** The push goes to `origin`. Check, without printing the URL (it can
   hold a token), that it names the run's repository:

   ```bash
   git remote get-url origin | grep -qiF -- '<owner>/<repo>'
   ```

   Exit 0 passes. Anything else (a fork, another host, no `origin`): stop. Alone, say
   so. In the chain write a `[blocked]` line (`finalize: Step 2`). Working from a fork
   is the user's decision.
5. **The changed files.** The last command prints one line for each changed path:
   two status characters, a space, the path (`??` is a new file, ` D` a deleted one).
   A line that does not look like that means a path with a line break in it: stop and
   name it. Decide each path:

   | Path | What to do |
   |---|---|
   | its last component is `.env`, or starts with `.env.` (`.env.example`, `.env.sample`, `.env.dist` and `.env.template` are not meant) | **never stage it**, and never open it: it may hold production settings. Name it in the report; in the chain also a `[decide]` line (`finalize: Step 2 <path>`: left out of the commit; a person stages it if it belongs) |
   | the path holds a `"`, a backslash, or a line break | cannot be passed to git safely: leave it out, name it, same `[decide]` line |
   | in the chain, and not in the `Files:` of any task of the plan, not a change that Step 1 made, and not the design or plan file that Step 0 found | this run did not make it: leave it out, name it, same `[decide]` line |
   | anything else | commit it |

   Alone, with the rest: show the user the list of what will be committed. If an
   untracked path is not plainly part of this change (a scratch file, a log, a dump, an
   archive, build output), ask which to leave out; otherwise go on without asking: the
   user asked for this skill to commit.

A tree with nothing to commit is normal in the chain (`/forge:implement` commits each
task). Then go to 2.3.

## 2.2 Commit the files, by name

Never stage the whole tree (`git add -A`, `git add` with the path `.`, or `git commit -a`), and never `--no-verify`. The paths
and the message reach git through files that you write with the file tools, so that no
name from the repository passes through a shell:

1. Write the paths of 2.1 (the "commit it" rows), one on each line and nothing else, to
   `<run>/finalize/paths.txt`. Make the directory if it is not there. An empty list
   is never given to git (an empty list makes `git commit` take everything that is
   staged): then there is nothing to commit.
2. Write the message to `<run>/finalize/message.txt`. The subject says what the change
   does, in your own words, in one line, in the repository's style: read
   `git log --format=%s -20` and take its language, a Conventional Commits type
   (`feat`, `fix`, `refactor`, `docs`, `test`, ...) only if the repository's subjects
   use them (never `feat:` by habit), and `(#<n>)` only if recent subjects carry an
   Issue number (`<n>` is the digits of the Issue address). The subject holds none of
   `'`, `"`, a backtick, `$` or a backslash, and does not start with `-`. The body lists
   what changed, by area, in a few lines. If the session's instructions require an
   attribution line on commits, add it as the last line exactly as they give it; never
   make one up.
3. Commit:

   ```bash
   git --literal-pathspecs add --pathspec-from-file='<run>/finalize/paths.txt'
   git --literal-pathspecs commit -F '<run>/finalize/message.txt' --pathspec-from-file='<run>/finalize/paths.txt'
   git -c core.quotepath=false status --porcelain
   ```

   The last command must show nothing of the committed paths. If a commit hook
   fails, read why and correct the cause, then commit again; do not skip the hook.

## 2.3 The title and the body

Write them now, before the push, so that what is pushed and what is said about it
agree. First bring the base up to date, because the body compares the branch with
`origin/<default>` and a stale remote-tracking branch would make that comparison wrong:

```bash
git fetch origin '<default>'
```

If the fetch fails (offline), stop as 2.4 says. The body is built from the run's records and is described in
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
git push -u origin '<branch>'
```

If the count is 0 the branch has nothing that the base lacks, so there is nothing to
propose: alone, say so and stop; in the chain write a `[blocked]` line
(`finalize: Step 2`) and stop. A fetch that failed in 2.3 stops here in the same way.

If the push is refused (the branch moved on the remote: a person or `/forge:watch`
pushed), do not force it and do not rewrite anything to make it go through: alone,
say so and stop; in the chain write a `[blocked]` line (`finalize: Step 2`) and stop.
The commits stay local. A push that a hook or a permission check stops is handled the
same way, and it is not done another way (another tool, a script, another agent).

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

  `<run>/finalize/pr-body.md` is the whole body: the part of 3.6 for a new PR (the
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
  `pr` that is a different number, stop: alone, say so; in the chain write a
  `[blocked]` line (`finalize: Step 2`).
- **Several.** Alone, ask which, naming each by number and title. In the chain take the
  one that `active` records; with none recorded, write a `[blocked]` line and stop.
- **`isCrossRepository` is `true`** (a fork): stop in the same way. Pushing to a fork
  is the user's decision.

If `gh` fails (not signed in, a permission, a 422), write the reason: alone, say so and
stop; in the chain a `[blocked]` line (`finalize: Step 2`). The branch is pushed and
the PR is not there: say exactly that.

## 2.6 Record the PR and read it back

1. Ask GitHub again with the `gh pr list` command of 2.5 and read the PR (there must be
   exactly one). Check, against what you did: `number` is digits; `headRefOid` is
   `git rev-parse HEAD`; `baseRefName` is `<default>`; for a PR you just created,
   `isDraft` is `true`. Anything else is not reported as done: say what differs.
   A `headRefOid` that is another commit means someone pushed in the meantime.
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
   the exit code: `status` compares the PR head with the commit `/forge:verify` last
   verified, and there is none yet. If there is no JSON, or `prHeadSha` is `null`, use
   the `gh pr list` answer of sub-step 1 and say so in the report. Alone, sub-step 1 is
   the check.
4. Tell the user the PR number and address, that it is a draft, and the commit it
   holds.
