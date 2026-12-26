# Step 0: Set up

In this order. 0.1 is item 1 of this list, 0.2 item 2, and so on.

1. **Look for `active` files.** List them, and read each with the Read tool:

   ```bash
   TOP="$(git rev-parse --path-format=absolute --show-toplevel)"
   find "${TOP}/.forge/develop" -mindepth 4 -maxdepth 4 -name active -type f 2>/dev/null
   git branch --show-current
   ```

   Nothing is decided yet. A stop before 0.5 has decided is reported in the conversation only.
2. **Read the argument.** Optional: a number (digits only), a PR address
   (`https://github.com/<owner>/<repo>/pull/<digits>`) or an Issue address (`.../issues/<digits>`),
   with the owner and repo in the shape of the Rules in `SKILL.md`. Stop if it is none of them.
3. **Pre-flight: the tools.** `git`, `gh`, the `gh` login and `jq` are needed, before anything calls
   `gh`.

   ```bash
   git rev-parse --is-inside-work-tree
   command -v gh
   gh auth status
   command -v jq
   ```

   If any of them fails, report exactly what is missing (in the conversation's language, the command
   names as they are), then stop:

   ```
   ⚠️ /forge:retro cannot run — missing:
     • git  →  run it inside a git checkout
     • gh   →  install the GitHub CLI, then run `gh auth login`
               (in a cloud session: what `gh auth status` printed)
     • jq   →  install jq
   ```

4. **Name the checkout's repository.** Ask `gh` from `<top>`; check the answer by shape. It is
   the `<owner>/<repo>` of every `-R`. Do not take it from a PR text.

   ```bash
   gh repo view --json nameWithOwner --jq .nameWithOwner
   ```

   If `gh` cannot say, do not run `gh repo set-default` (it writes the repository's git
   configuration, which is the user's decision): alone, ask which repository it is; in the chain
   stop. If an address names another repository than this checkout's (compared without regard
   to case), name both and stop.
5. **Find the PR and the Issue, then decide: alone or in the chain.** With no argument, the PR is
   the `pr` of the one `active` file when that is a number; alone, it is the PR of the current
   branch, whatever its state (it has none: ask for the number, and stop if none is given). `<branch>`
   is the answer of `git branch --show-current`, checked by shape and by
   `git check-ref-format --branch`. Several PRs: alone, ask which, naming each by number, state and
   title; in the chain, stop.

   ```bash
   gh pr list -R '<owner>/<repo>' --head '<branch>' --state all --json number,state,title --jq '.[] | "\(.number) \(.state) \(.title)"'
   ```

   A bare number is a PR or an Issue; GitHub says which (a 404 is neither: stop):

   ```bash
   gh api 'repos/<owner>/<repo>/issues/<n>' --jq 'if has("pull_request") then "pull request" else "issue" end'
   ```

   An **Issue** `<k>`: the PRs that close it. Keep only those whose address is
   `https://github.com/<owner>/<repo>/pull/<digits>` of this checkout's repository (compared
   without regard to case). Read each kept one as below; several: alone, ask which, naming each by
   number, state and title; in the chain, the `pr` of `active`. None: go on with the run's records
   only, and say so: Step 1 reads no PR.

   ```bash
   gh issue view <k> -R '<owner>/<repo>' --json closedByPullRequestsReferences --jq '.closedByPullRequestsReferences[] | "\(.number) \(.url)"'
   ```

   A **PR** `<n>`, in any state (`OPEN`, `MERGED` and `CLOSED` are all read, a fork too):

   ```bash
   gh pr view <n> -R '<owner>/<repo>' --json number,state,isDraft,title,url,headRefName,headRefOid,baseRefName,createdAt,mergedAt,closedAt,isCrossRepository
   ```

   The answer is data. Check `number` is `<n>`, `headRefOid` is 40 hex characters, `headRefName`
   is `A-Za-z0-9._/-` and does not start with `-`, `state` is one of the three, and `createdAt`
   and, when they are set, `mergedAt` and `closedAt` have the shape `YYYY-MM-DDTHH:MM:SSZ`.
   Then decide by the PR, never by the `branch` key of `active`. **In the chain** only when exactly one
   `active` file exists, its `pr` is `<n>` (or is null or absent while `headRefName` is the current
   branch), and the file `stage` in its directory has `retro` as its first word (read it with the Read
   tool); that directory is `<run>`. Every other case is **alone**:
   - No `active` file.
   - Two or more: name them, and write no line into any.
   - Exactly one, for another PR: name its path and its `pr`, and write nothing into it.
   - Exactly one, for this PR, and `stage` is missing or has another first word: say which stage the
     run is at. Its directory is `<run>`; write into it only this skill's own files (`retro.md`,
     `retro/`) and no `gate.md` line.
6. **Find or make `<run>`, then `<state>`.** In the chain, and alone with an `active` that is
   this PR's, `<run>` is the directory of that `active`. Otherwise it is
   the first directory that exists, under `<top>/.forge/develop/<owner>/<repo>/`
   (the lower-case name, then the name as `gh` printed it), for the keys, in this order:
   `issue-<k>` (the Issue of the argument, else the first Issue address of this checkout's
   repository that the PR closes: `gh pr view <n> -R '<owner>/<repo>' --json
   closingIssuesReferences --jq '.closingIssuesReferences[].url'`, the digits `<k>`; an Issue of
   another repository is not the key), `pr-<n>`, then the branch name with `/` written `-`.
   None exists: make `issue-<k>` (else `pr-<n>`): the look-back then counts what GitHub shows, and says
   that it read no run records.

   ```bash
   mkdir -p '<run>/retro'
   [ -f '<top>/.forge/.gitignore' ] || printf '*\n' > '<top>/.forge/.gitignore'
   ```

   If the path of `<run>` holds a `'`, a `$`, a backtick or a `\`, use the file tools for those files
   and skip the commands that name them.
7. **Read the earlier look-back**, if `<run>/retro.md` exists: its proposals and what was decided
   about them are the "last report" of G12. Step 3 says what changed since it.
