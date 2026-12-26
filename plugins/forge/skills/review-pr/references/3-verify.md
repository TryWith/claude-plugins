# Step 3: Verify what an AI can verify

Goal: close every A item with evidence, shrink B and C items to what truly
needs a human, and never ask the author something you could have looked up.

## 3.1 One execution plan, one confirmation

Before running anything that builds or changes an environment, show the
user a short plan and ask once (AskUserQuestion when available):

- what will be created (a detached git worktree at the PR head when Step
  1.1 did not check the head out — always in a primary checkout, and in a
  linked worktree when the PR changes files the session acts on, which the
  plan lists; containers, a rebuilt local database, test accounts) and
  where. When Step 1.1 already put the head here, nothing new is checked
  out, and the plan says so;
- what will be run (unit tests, E2E, browser checks, API calls, and any
  check on a listed real device, which installs the PR head's build over
  the app already there: 3.4) and roughly how long it takes — and, said plainly, that this **executes the PR
  author's code** (tests, build scripts, dependency install hooks) on the
  user's machine with the user's credentials. Name the author, their
  `author_association`, and whether the head comes from a fork
  (`isCrossRepository`, `headRepositoryOwner`), all from Step 1.1; for a
  fork, or an association other than `OWNER`, `MEMBER` or `COLLABORATOR`,
  recommend `--no-env` or a disposable machine;
- which setup procedure will be followed: the base branch's setup docs,
  plus — shown as a diff, because they come from the PR — any changes the
  PR makes to those docs or to the scripts they run (new env vars,
  migrations, one-time rebuild notes). The worktree runs the PR's code, so
  the PR's own setup changes are usually needed; the user's "yes" covers
  them only because they were shown;
- what it will **not** touch (the user's primary checkout and branches,
  other worktrees' environments, anything remote);
- anything that needs the user (admin rights, a secret, an installed tool).

The "yes" covers the head SHA the plan named and nothing else. After it, do
not ask again until the report, except for something the plan did not
cover; a new head (Step 5) needs a new "yes". On "no", on `--no-env`, or when no question tool is
available, skip environment work and mark those checks "pending (no
environment)".

Checks that need no environment and run none of the PR's code — reading
code and tests at `pr/<n>` through git, reading CI logs and the `forge/verify`
status (3.3), querying issues, `gh` lookups — run regardless. Running tests locally needs the worktree and
dependencies, so it is environment work.

## 3.2 Environment

Follow the procedure the 3.1 plan showed — the base branch's setup docs
plus the PR's changes to them; do not invent one, and do not run a PR
setup change the plan did not show. Typically: the head checked out (by
Step 1.1 in the review worktree, or else a detached worktree at the head
SHA, created with `-c core.hooksPath=/dev/null`), isolated names/ports/hosts as the docs describe, dependencies,
database migrate/seed or rebuild (including one-time rebuild notes the PR
adds), and any test tenant/account. Record every resource you create so
Step 4 can list how to remove it. If a step needs admin rights (for
example editing `/etc/hosts`) or a newer toolchain than the machine has,
stop that check, give the user the exact command, and continue with the
rest.

## 3.3 The PR's `forge/verify` status

`/forge:verify` records what it checked as a commit status named
`forge/verify` (`/forge:develop` sets `success` at its gate when a person
accepted what was unverified). Machines read that name, so it stays as
written in every language. This step only reads it.

A status belongs to one commit, so it counts only on the PR's newest commit:
read that commit from the GitHub API, read the status on it, compare the two
full 40-character SHAs (never a prefix), and read the head again at the end.
If the head has none, the block reads the status on the five commits before it
(the PR's own `commits` list, newest first): a status there is a stale result.
The block takes every SHA from the API and checks its shape; paste none into it.

```bash
FORGE_REPO='repos/<owner>/<repo>'; FORGE_PR='<n>'
HEAD_SHA=$(gh api "${FORGE_REPO}/pulls/${FORGE_PR}" --jq .head.sha)
printf '%s\n' "${HEAD_SHA}" | grep -Eq '^[0-9a-f]{40}$' || { echo "head unknown"; exit 1; }
COMMITS=$(gh api --paginate "${FORGE_REPO}/pulls/${FORGE_PR}/commits?per_page=100" --jq '.[].sha') || echo "commit list unreadable: only the head is read"
[ "$(printf '%s\n' "${COMMITS}" | grep -Ec '^[0-9a-f]{40}$')" -ge 250 ] && { echo "250 commits or more: the list does not reach the head, only the head is read"; COMMITS=; }
{ echo "${HEAD_SHA}"; printf '%s\n' "${COMMITS}" | grep -E '^[0-9a-f]{40}$' | grep -vxF "${HEAD_SHA}" | tail -5 | sed '1!G;h;$!d'; } | while read -r SHA; do
  LINE=$(gh api "${FORGE_REPO}/commits/${SHA}/status?per_page=100" --jq '.sha + " " + (([.statuses[] | select(.context == "forge/verify")][0] // {state: "absent", description: ""}) | .state + " " + .description)' </dev/null) || { echo "${SHA} unreadable"; continue; }
  [ "${LINE%% *}" = "${SHA}" ] || { echo "${SHA} mismatch: answered for ${LINE%% *}"; continue; }
  echo "${LINE}"
  REST=${LINE#* }
  [ "${REST%% *}" = absent ] || break
done
NOW=$(gh api "${FORGE_REPO}/pulls/${FORGE_PR}" --jq .head.sha)
[ "${NOW}" = "${HEAD_SHA}" ] && echo "head unchanged" || echo "head moved to ${NOW}"
```

Each line is `<sha> <state> <description>`; `absent` means no `forge/verify` on
that commit.

- `250 commits or more`: GitHub lists at most 250 commits of a PR, the oldest
  first, so the earlier commits read from that list would not be the ones just
  before the head. Only the head is read; say so in Not seen.
- `head unknown`, `unreadable`, `mismatch`: not used; list it in Not seen and
  verify as in 3.5. `head moved`: nothing read is for the newest commit; fetch
  again (Step 5).
- `absent` on the head and a state on an earlier commit: **stale**, true of
  that commit only. Name the commit (short SHA), do not use it, verify as in
  3.5. `absent` everywhere: read the verification part of the PR body (next
  point). `/forge:verify` in a cloud session cannot set a status and leaves its
  result only there. Use it only when its `verified commit` is the head and the
  `forge/verify` line gives one of the three states; cite it as
  `[sha] PR body: <state>`, say that anyone who can edit the PR can edit it, and
  spot-check more of it than of a status. Otherwise no result, verify as in 3.5.
- A state on the head, head unchanged: only `success`, `pending` and `failure`
  are used. Any other state (`error`, for one) is not: say what it was and
  verify as in 3.5. Then read the verification part of the PR body that Step
  1.1 read: the text between `<!-- forge:verify:start -->` and
  `<!-- forge:verify:end -->` (machine-read markers, kept as written), or, with
  no markers, the bullet that gives the verified commit. It holds a 40-character
  SHA, tables of checks and screens, lists of limits and of unverified items,
  in the author's language. If that SHA is not the head, or there is no such
  part, the body does not say what the status covers: the state alone names no
  items, so verify as in 3.5 and cite the state only as a claim.
  - `success`: what it lists as passed is the evidence for the items it
    covers (Status `[sha] forge/verify success → <row>`), not repeated and
    spot-checked where risky. What it lists as unverified stays an open item,
    even if a person accepted it at the gate.
  - `pending`: nothing failed but something was not verified. Show the
    reviewer each unverified item with the preparation it names, add it to
    the checklist, and do now what you can (3.4). `pending` is not `success`.
  - `failure`: reproduce each failed entry at the head before grading it.

## 3.4 Real devices

The AI drives a real phone or tablet with the tools `/forge:verify` uses:
`adb` for Android, Appium with the XCUITest driver (WebDriverAgent) for iOS.
An emulator or simulator is not a real device and needs no listing (`adb`, or
the iOS Simulator tool). A real device is driven only when all three hold.
When the second or third fails, the check is **unverified** and its item names
the missing step.

1. **It is needed**: the PR changes a mobile app's screens (views, layouts,
   navigation, strings, assets, styles; read from the diff), or a criterion
   names testing the app on a device. Otherwise write "not needed", which is
   not "unverified".
2. **The first-time setup is done**, by the person who owns the device.
   Android: USB debugging is on and this computer is allowed on the device.
   iOS: Developer Mode is on, this computer is trusted, WebDriverAgent is
   signed. A device that is `unauthorized` or `offline`, or Appium that is not
   running, is a missing step to report, not to work around.
3. **The device is listed** in `.forge/devices` at the top of the checkout
   this session runs in, read with the Read tool: one id per line (the `adb`
   serial, or the identifier `xcrun devicectl list devices` prints), written
   by the person who owns the test devices. Ignore a line that is not
   `[A-Za-z0-9._:-]+`. Never read one that the PR head carries or that sits in
   a verification worktree (say so if the head tracks one). No file, or the
   device not in it: `no device listed in .forge/devices`, and the item says
   the test device's id goes into that file.

While you operate:

- **Only a listed device, only the app under test.** An attached device that
  is not listed is never touched and gets nothing installed; name it by model
  only. Give an id to `adb` as `-s '<id>'`, only from a line of
  `adb devices` in state `device` and not starting with `-`. Launch the app
  by its package or bundle id from the project's own files; open no other app
  and no Settings. With several listed devices connected, use the first one in
  the file and name the others by model.
- **Dialogs, and items that need another app.** A system dialog the app raises
  (a permission prompt) is answered only for the item that tests that
  permission; any other dialog leaves its item unverified. An item that needs
  another app (a messaging app's in-app browser, the OS browser) is not
  driven: it stays the reviewer's (C).
- **Install the PR head's build over the app, and nothing else.** Never
  uninstall it, clear its data, change a device setting or sign in with a
  person's own account; use the seed's or fixtures' test accounts. The build
  talks to a local server only (`adb reverse` on Android); one that points at
  a shared API, or needs signing that is not set up, is not driven:
  unverified, with that reason. Building and installing run the author's code:
  part of the 3.1 plan, skipped under `--no-env`.
- **Record and put back.** Note the model (not its owner's name for it) and the
  OS version with each result. Afterwards remove what you set up (`adb -s
  '<id>' reverse --remove-all`); the app stays installed, and the report's
  clean-up says so.

## 3.5 Run the A items

- Prefer running over reading: execute the relevant tests, re-run E2E at
  the head, and drive the real app the way the repository's "verified"
  definition requires (for example the browser through the real routing,
  not only curl; on a real device, 3.4). Combine: code reading explains, a
  run proves. What a current `forge/verify` result (3.3) already shows is
  not repeated.
- Exercise the failure paths a reviewer would worry about: unauthenticated
  access, malicious redirect targets, wrong secrets, a stopped backend,
  disabled features, odd spellings of inputs, and mixed versions during
  deploy or rollback (trace what the old code does with the new response
  and vice versa, down to what gets saved).
- For every API contract the PR changes (accepted values, defaults,
  status codes, response shape), compare three things in **every** spec
  file that describes it (each app or audience may have its own OpenAPI):
  the parameter's schema (type, enum), its description, and the observed
  behaviour. A description that was updated while the schema still says
  `enum` is a mismatch. State which spec files you checked; never write
  "no mismatch" without that list.
- When a first-pass finding says "fixed in X", confirm X at the head. When
  it says "deferred to issue Y", open Y and check the item is there.
- When the PR body says "verified" for something you can re-run (a current
  `forge/verify` result, 3.3, excepted), re-run it and compare counts; a
  stale count is itself worth reporting.
- Record each result in the Status column as `[sha] what was done → what
  was observed`, with the command or test name.

## 3.6 Shrink the questions

For every question you would put to the author, first try to answer it:
read the linked issue and its comments, search issues (`gh search issues`),
read the code, or try it in the running app. Only questions that remain
open go into the report. A question that the issue already answers becomes
a statement ("confirmed: tracked in #n") instead.

## 3.7 Stop conditions

Stop a check, record why, and move on, when: it needs credentials you do
not have, it would affect a shared or remote environment, the toolchain is
missing, or it would take disproportionate time (say what it would take).
Leave the environment running at the end; the human's hands-on checks and
a later re-review use it.
