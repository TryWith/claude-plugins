# Step 0: Set up

In this order. 0.1 is item 1 of this list, 0.2 item 2, and so on.

1. **Look for `active` files.** List them, and read each with the Read tool:

   ```bash
   TOP="$(git rev-parse --path-format=absolute --show-toplevel)"
   find "${TOP}/.forge/develop" -mindepth 4 -maxdepth 4 -name active -type f 2>/dev/null
   git branch --show-current
   ```

   Decide nothing yet. Until 0.5 has decided, a stop writes its `[blocked]` line (`watch: Step 0`)
   only when the list has exactly one `active` file and its `pr` is null or absent, into the
   `gate.md` next to it. In any other case report the stop in the conversation only.
2. **Resolve the argument.** Optional: a PR number (digits only; `/forge:develop` may pass it) or a
   PR URL (`https://github.com/<owner>/<repo>/pull/<digits>`, with the owner and repo in the
   shape of the Rules in `SKILL.md`). Stop if it is neither.
3. **Pre-flight: the tools**, before anything that calls `gh`:

   ```bash
   git rev-parse --is-inside-work-tree
   command -v gh
   gh auth status
   command -v jq
   ```

   If any of them fails, report exactly what is missing, in the conversation's language with the
   command names as they are, then stop (a `[blocked]` line, `watch: Step 0`, where 0.1 says one can
   be written):

   ```
   ⚠️ /forge:watch cannot run — missing:
     • git  →  run it inside a git checkout
     • gh   →  install the GitHub CLI, then run `gh auth login`
               (in a cloud session: what `gh auth status` printed)
     • jq   →  install jq
   ```

4. **Name the checkout's repository.** Ask `gh` from `<top>`; check the answer by shape
   (`<owner>/<repo>`, each part letters, digits, `.`, `_`, `-`, not starting with `-`). It
   is the `<owner>/<repo>` of every `-R`. Do not take it from a PR text.

   ```bash
   gh repo view --json nameWithOwner --jq .nameWithOwner
   ```

   If `gh` cannot say (not signed in, several remotes and no default), do not run `gh repo
   set-default` (it writes the user's git configuration). Alone, ask which repository it is; if the
   user does not answer, stop. In the chain stop (a `[blocked]` line where 0.1 says one can be
   written). If the argument was a URL and its `<owner>/<repo>` is not this one (compared without
   regard to case), name both and stop.
5. **Find the PR, then decide: alone or in the chain, and that no other run is live.**
   The PR is, in this order: the argument; the `pr` of the one `active` file when it is a
   number (an integer, or a string of digits); else the open PR whose head is the current
   branch. For the last, `<branch>` is the answer of `git branch --show-current`, and must
   be `A-Za-z0-9._/-`, not start with `-` and pass `git check-ref-format --branch` (if not, or if
   there is none, stop: the PR number must be given as the argument). With a run live, stop in the
   same way when the branch name holds the word `merge` as a word (no letter, digit or `_` in front
   of it, no letter, digit, `_` or `-` after it): the guard would refuse the command below.

   ```bash
   gh pr list -R '<owner>/<repo>' --head '<branch>' --state open --json number,title --jq '.[] | "\(.number) \(.title)"'
   ```

   No PR: say that a PR of the current branch must exist first and that `/forge:finalize`
   opens one; stop. Several: alone, ask which, naming each by number and title; in the
   chain, with none recorded in `active`, stop (a `[blocked]` line, `watch: Step 0`).
   `<n>` is the PR number, digits only. Read the PR once:

   ```bash
   gh pr view <n> -R '<owner>/<repo>' --json number,state,isDraft,title,url,headRefName,headRefOid,isCrossRepository
   ```

   Check that `number` is `<n>`, `headRefOid` is 40 hex characters and `headRefName` is
   `A-Za-z0-9._/-` and does not start with `-`. Stop unless `state` is `OPEN` and `headRefName` is
   the current branch (a detached HEAD stops too), and stop when `isCrossRepository` is `true`:
   pushing to a fork is the user's decision. Then decide by the PR, never by the `branch` key of
   `active` (a run can change branch and is still the same run):
   - No `active` file: you are **alone**.
   - Two or more: you cannot tell which is yours. Name their paths and stop. Write no line.
   - Exactly one, and its `pr` is null or absent, or is `<n>`: you are **in the chain**,
     and its directory is `<run>`. If its `pr` is another number, another run is live: name its path
     and its `pr`, and stop. Write no line to it.
6. **Find or make `<run>` (alone only; in the chain it is the directory of `active`), then
   `<state>`.** Alone the key is `issue-<k>` for the first Issue address of this
   checkout's `<owner>/<repo>` that the PR closes (the digits `<k>`; an Issue of another
   repository is not the key), else `pr-<n>`:

   ```bash
   gh pr view <n> -R '<owner>/<repo>' --json closingIssuesReferences --jq '.closingIssuesReferences[].url'
   ```

   Make the directory with the ignore file, so that nothing in `.forge/` can be swept into
   a commit (never edit the repository's own ignore files), and `<state>`:

   ```bash
   mkdir -p '<run>/watch'
   [ -f '<top>/.forge/.gitignore' ] || printf '*\n' > '<top>/.forge/.gitignore'
   ```

   If the path of `<run>` holds a `'`, a `$`, a backtick or a `\`, the quotes in the
   commands here do not hold: use the file tools for those files and skip the commands that
   name them.
7. **In the chain, write the stage** (one word and a newline; the forge hooks read it).
   Alone, write nothing:

   ```bash
   printf 'watch\n' > '<run>/stage'
   ```

8. **Read what the run knows**, each when it is there: `<run>/gate.md`, `<run>/trace.md` and
   `<run>/environment.md`.
