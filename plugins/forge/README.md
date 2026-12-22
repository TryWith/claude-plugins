# Forge

**English** | [日本語](./README.ja.md) | [中文](./README.zh-CN.md)

A plugin for AI coding agents, written for Claude Code, that takes a GitHub Issue to a verified pull request in separate steps: trace, design, plan, implement, finalize, verify, watch and retro. You can call each step on its own, or chain them with `/forge:develop`, which waits for a person only at a gate before the merge. forge never merges unless you say so in the conversation. It also reviews design documents (`/forge:review-design`) and prepares a pull request for its final human review (`/forge:review-pr`).

The new skills (`trace`, `design`, `plan`, `implement`, `verify`, `retro` and `develop`) and the rewritten `finalize` and `watch` have not been run end to end yet. [What works where](../../README.md#what-works-where) says what was checked and what was not.

## Install

```bash
# Claude Code
/plugin marketplace add TryWith/trywith-dev-agent-plugins
/plugin install forge@trywith-dev

# Codex
codex plugin marketplace add TryWith/trywith-dev-agent-plugins
codex plugin add forge@trywith-dev

# Grok
grok plugin marketplace add TryWith/trywith-dev-agent-plugins
grok plugin install forge --trust
```

On Cursor, run `cursor-agent plugin marketplace add https://github.com/TryWith/trywith-dev-agent-plugins` for yourself, or a team admin imports the repository as a team marketplace. forge was written for Claude Code: see [What works where](../../README.md#what-works-where) for what runs on the other agents, and the same page for moving from the old `trywith` marketplace.

## Skills

The steps of the chain, in order. Every one of them also runs on its own.

| Skill | What it does |
|---|---|
| `/forge:trace <issue>` | Opens every link in the Issue and lists each one with whether it opened, and why not when it did not. Writes a trace table: one row for each screen, state, action, permission and transition, with the source of each. Every difference between sources that it settled provisionally is recorded. |
| `/forge:design [<issue>]` | Turns the trace table into a design document under `docs/forge/specs/`. Decides only what the trace leaves open, says where and for how long each piece of state lives, lists input limits and error responses, and maps every trace row to the part of the design that handles it. Reviews it with `/forge:review-design` and commits it. |
| `/forge:plan [<design>]` | Turns the design into a plan of ordered tasks under `docs/forge/plans/`. Each task names the trace rows it satisfies, the files it touches and the checks that were confirmed to run here. Proves that every trace row lands in a task. Reviews it with `/forge:review-design` and commits it. |
| `/forge:implement [<plan>]` | Builds the plan task by task. An implementer subagent writes the test first, and a reviewer subagent runs the task's checks itself and reads the code around the diff. Commits locally only, by file name. |
| `/forge:finalize [<issue>]` | Runs on this machine the checks the CI runs, commits by file name, pushes, and opens a draft PR whose body is written from the trace table and the run's records. Then the `/code-review --fix` loop and, when the diff touches something security-relevant, `/security-review`. Called alone, it ends by running `/forge:watch`. |
| `/forge:verify [<PR>]` | Verifies the newest commit of the PR: the CI's checks, then every screen and state of the trace table on a browser, the iOS simulator, an Android emulator or a real device, compared with Figma. Keeps the evidence under that commit's SHA, sets the commit status `forge/verify`, rewrites the verification part of the PR body, and marks the draft ready only when the status is `success`. It changes no code and pushes nothing. |
| `/forge:watch [<PR>]` | Checks the PR every 5 minutes until CI is green, every review thread is answered and no "changes requested" review is active, on two checks in a row. Fixes what can be fixed, commits by file name, and replies in a thread before resolving it. In the chain it runs `/forge:verify` after each push. |
| `/forge:retro [<PR>]` | Looks back at a run from what it recorded: counts rework, unverified items, overturned decisions and review findings, says for each problem which step could have stopped it, and proposes fixes. It applies none. Writes `retro.md` and one PR comment of counts that it edits in place. |

Three more skills sit beside them:

| Skill | What it does |
|---|---|
| `/forge:develop [<issue>]` | Runs the whole chain above, [as described below](#run-the-whole-chain). |
| `/forge:review-design [<path>]` | Judges whether a spec or a plan is ready for implementation. [Details below.](#forgereview-design) |
| `/forge:review-pr <PR>` | Prepares a pull request for its final human review. It is not part of the chain. [Details below.](#forgereview-pr) |

### Calling a skill on its own

```bash
/forge:trace 123
/forge:design 123
/forge:plan
/forge:implement
/forge:finalize
/forge:verify 456
/forge:watch 456
/forge:retro 456
```

Alone, a skill asks you on the spot where the chain would write the question into `gate.md` and go on. If the file it needs from an earlier step is missing, it does the smallest earlier step itself instead of asking you to run it first: `/forge:design 123` with no trace file starts by tracing, and `/forge:verify` with no trace file does the trace and nothing else before it.

## Run the whole chain

```bash
/forge:develop 123
```

The chain is Issue, trace, design, plan, implement, finalize, verify, watch, **gate**, retro. It reports after each step without being asked, and it asks nothing on the way: a question it would have asked is decided provisionally (the Issue's decisions first, then Figma, then documents, then the code as it is now), recorded with its reason in `gate.md`, and put to you at the gate.

One pass of `/forge:develop` over an Issue is called a run here. Calling `/forge:develop` is your approval, for that run only, of: switching to a work branch, commits, pushes of that branch, creating the draft PR, replies in review threads, and the three things `/forge:verify` writes to GitHub (the status `forge/verify`, the verification part of the PR body, and the ready mark when the status is `success`). It is **not** approval of writing back to Figma or any document, creating a new Issue, marking a PR ready after the gate, undoing what the run did to data or containers, or merging. Each of those happens only after the gate, on your words.

If the conversation is summarised or you start a new session, call `/forge:develop` with no argument: when exactly one run is live in the worktree, it picks that run up from its files.

One run at a time in each worktree: if another run is already live in the same worktree (another Issue's, or another repository's), `/forge:develop` stops and names it instead of starting a second one, and the merge guard below refuses any merge while more than one run is live there. Runs in different worktrees do not see each other: each worktree keeps its own runs under its own `.forge/`, and neither the check nor the guard looks into another worktree. An abandoned run ends when you delete its `active` file.

## The gate: where the chain waits for you

The chain waits for a person only here, before the merge. It tells you:

- the verified commit: its SHA, which is the PR's newest commit, and what `forge/verify` shows on it;
- the counts of what passed, failed and could not be checked, and the screens it captured next to Figma;
- every open item of `gate.md`, grouped by tag: `[decide]` (a choice made in your place), `[unopened]` (a link nobody could read), `[unverified]`, `[blocked]` (an action that was refused), `[follow-up]` (something outside this Issue, with a draft Issue title) and `[waiting]` (something only a person can finish);
- the data and containers the run created, changed or removed, with their values before the change.

You answer in the conversation. **Approve**, and forge sets `forge/verify` to `success` if you accepted what was unverified (a `failure` stays a `failure`), marks the PR ready (not while the status is `failure`), writes the decisions back to Figma or the documents, creates the follow-up Issues you named, restores the data you named, and runs `/forge:retro`. **Ask for a change**, and it re-runs from the earliest step the change concerns and comes back to the gate.

**forge never merges unless you say so in the conversation.** Ask for it at the gate, with the method (squash, merge or rebase), and `/forge:develop` runs one `gh pr merge` on the commit you approved. Without that request nothing is merged. A merge on a PR that moved after your approval is refused: it asks you to approve the new commit. Call `/forge:retro` again after the merge to bring its comment up to date.

The chain also stops, with no gate, when it cannot go on: a tool it needs is missing, the PR's newest commit cannot be read, another run is live, or a step is not done. It says what is missing or what was refused and ends its turn. Once you have fixed that, call `/forge:develop` again: it picks the run up.

## Where the artifacts go

The main artifacts, by where they live:

| Where | What | In git |
|---|---|---|
| `docs/forge/specs/`, `docs/forge/plans/` | the design document and the plan | yes, committed with the PR |
| `.forge/develop/<owner>/<repo>/<key>/` in the worktree | `trace.md` (the link list, the provisional decisions and the trace table), `gate.md`, `rulings.md`, `progress.md`, `ledger.md`, `evidence/<SHA>/` (captured screens, the Figma comparison, the result), `retro.md`, and the control files of the run (`active`, `stage`, `approval`, `answers.md`) | no: `.forge/.gitignore` holds `*` |
| GitHub | the commit status `forge/verify`, the PR body (trace table, shared code touched, differences from the design, what the PR does not touch, links that could not be opened, the verification part), the replies in review threads, a comment on a review that asks for changes (`/forge:watch`), a comment that lists the review findings `/forge:finalize` deferred (only when it deferred some), and one retro comment of counts | — |
| Figma, Outline, other documents | the decisions written back | only after the gate, on your words |

`<key>` is `issue-<n>`. A skill called alone on a PR with no Issue uses `pr-<n>`, and then the branch name with `/` turned into `-`.

**What is lost when the worktree is deleted.** Everything under `.forge/` goes with it: `retro.md` (the analysis), `trace.md` (the full link list, the provisional decisions and the trace table) and `evidence/` (the captured screens and the Figma comparison). What stays on GitHub is which commit was verified and what the checks found (`forge/verify` and the PR body), a copy of the trace table in the PR body as it was when the PR was opened, and the counts in the retro comment. Copy what you want to keep before you delete the worktree.

## Guards

Three layers keep two failures from getting through: a "verified" that belongs to an older commit, and a merge before you approved.

1. **The instructions in each skill.** They check that the commit they talk about is the PR's newest commit before they say "done", hand you a result, or write the PR body.
2. **The commit status `forge/verify`**, set by `/forge:verify` on the commit it checked. A new commit has no such status until it is verified again, on any agent where `gh` works.
3. **Claude Code hooks** (`hooks/hooks.json`, run with `node`). They act only while `/forge:develop` has a run live (a file `active` in the run directory), so your other work is not touched.
   - The `Stop` hook refuses to end the turn at the verify, watch or gate step only when the run has a verification record and the PR's newest commit is not the last verified commit. With no record yet, or when `gh` cannot read the PR, it lets the turn end.
   - The `PreToolUse` hook refuses `gh pr merge` unless you approved the PR's current newest commit, and accepts one plain command form only. While a run is live, that command must carry `--match-head-commit <approved full SHA>` (all 40 characters, unquoted), so that GitHub itself refuses the merge if a commit was pushed after the hook read the PR. It also refuses a command that has both `gh` and the word `merge` while a run is live, even if no merge is meant: put such text in a file, or in a command without `gh`.

The hooks stop a merge before the gate. They cannot tell whether the approval file was written honestly, they do not see a merge made through `curl`, the GraphQL API or an MCP tool, and Claude Code does not block a command when its hook fails to start or times out. If you need the human review enforced, use branch protection, below.

## Real devices: first-time setup

forge can drive a real phone or tablet in `/forge:verify` and `/forge:review-pr`. It does so only when all three of these hold:

1. the PR changes a screen of a mobile app (for `/forge:review-pr`, also: a completion criterion of the Issue names a test on a device);
2. you did the first-time setup below;
3. the device's id is listed in `.forge/devices`.

If the first does not hold (the PR changes no mobile screen and, for `/forge:review-pr`, no criterion names a device test), no device is needed and the result is *not needed*. If the first holds and the second or third does not, the check is reported as unverified with the missing step named. It is never skipped quietly. An Android emulator and the iOS simulator are not real devices: they need no listing in `.forge/devices` (the emulator has to be running, and Xcode set up).

**Use test devices only.** forge installs the build under test over the existing app and operates only that app. It never uninstalls the app, clears its data, changes a setting of the device, or signs in with a person's own account. Use a device kept for testing, with no personal accounts or data on it.

**Android**

1. Install the Android platform tools, so that `adb` works.
2. On the device, open Settings, About phone, and tap *Build number* seven times to unlock Developer options. In Developer options, turn on *USB debugging*.
3. Connect it by USB and accept the *Allow USB debugging?* prompt for this Mac.
4. `adb devices` must list the device as `device`, not `unauthorized`.

**iOS**

1. Install Xcode. On the device (iOS 16 or later), open Settings, Privacy & Security, and turn on *Developer Mode*. The device restarts.
2. Connect it by USB and tap *Trust This Computer*.
3. Install Appium and its XCUITest driver: `npm install -g appium`, then `appium driver install xcuitest`. Start it with `appium`.
4. Sign WebDriverAgent: `appium driver run xcuitest open-wda` opens its project in Xcode; choose your team under *Signing & Capabilities* of the `WebDriverAgentRunner` target.
5. `xcrun devicectl list devices` must list the device.

Appium's own pages cover the details: [device setup](https://github.com/appium/appium-xcuitest-driver/blob/master/docs/getting-started/device-setup.md) (it also asks you to turn on *UI Automation* under Settings, Developer) and [provisioning profile](https://github.com/appium/appium-xcuitest-driver/blob/master/docs/getting-started/provisioning-profile/index.md).

**List the device.** Put its id, one per line, in `.forge/devices` at the top of the worktree you run in: the `adb` serial from `adb devices`, or the `identifier` from `xcrun devicectl list devices`. The file belongs to one worktree, so a new worktree needs its own copy. Keep it out of git: `/forge:review-pr` does not read a `.forge/devices` that the PR's own commit carries.

```bash
mkdir -p .forge && printf '*\n' > .forge/.gitignore
printf '%s\n' '<device id>' >> .forge/devices
```

## Branch protection (optional)

forge never changes a repository's settings. If you want GitHub itself to hold the line, set a branch protection rule (or a ruleset) on the default branch yourself:

1. Under Settings, Branches (or Rules), add a rule for the default branch.
2. Turn on *Require a pull request before merging*, with at least one approval. forge opens the PR from your account and GitHub does not let you approve your own PR, so the approval has to come from another person.
3. Turn on *Require status checks to pass before merging* and add `forge/verify`. It is a commit status, not a GitHub Actions check. If GitHub does not offer the name in its list, let `/forge:verify` set it on one PR first. GitHub offers only checks that completed in the past 7 days, so after a quiet week the name may be missing from the list again (GitHub's documented behaviour; not checked here).

With that rule, a commit whose status is `pending` (nothing failed, something is unverified) or `failure` cannot be merged. If you accept the unverified items at the gate, forge sets `success` and writes the count of accepted items in the status description.

## Dependencies

forge needs no other plugin. It uses two Claude Code features:

| Command | Source | Used by |
|---------|--------|---------|
| `/code-review --fix` | Claude Code built-in | `/forge:finalize` |
| `/security-review` | Claude Code bundled skill | `/forge:finalize` |

`/forge:trace`, `/forge:verify` and the write-back after the gate also use the Figma, document, browser and simulator tools that your session has; forge installs none of them. When one is missing, a link is reported as not opened, or a check as unverified, with what is missing.

> **About `/code-review`:** whether Claude is allowed to start it is a runtime
> feature gate, not a fixed property of your Claude Code version. `/forge:finalize`
> simply tries. If the session allows it, the review starts on its own. If the
> session refuses it, then alone, `/forge:finalize` pauses and asks you to type
> `/code-review --fix` (once per review iteration) and resumes by itself; in the
> chain it writes a `[blocked]` line into `gate.md` and skips the review. If the
> command is not available at all, the review is skipped and the gap is written
> down. Nothing else changes.

> **About SuperPowers:** forge does not need it. `/forge:review-design` also reads
> the specs and plans SuperPowers writes, and a `READY` SuperPowers plan is handed
> to `superpowers:subagent-driven-development` or `superpowers:executing-plans`
> if you have them.

## `/forge:review-design`

`/forge:review-design` reads a spec or a plan and reports whether it is ready to implement. It reads the documents forge writes (`/forge:design` writes a spec under `docs/forge/specs/`, `/forge:plan` a plan under `docs/forge/plans/`) and the ones SuperPowers writes (`superpowers:brainstorming`, `superpowers:writing-plans`). `/forge:design` and `/forge:plan` call it themselves; call it by hand on any other document.

It checks ten perspectives — completeness, internal consistency, grounding against this repository, blind spots, buildability, scope, assumptions, alternatives, YAGNI, and acceptance criteria — and five more checks: input limits and error responses, the combinations of data states, the documents and API definitions the change makes untrue, who else uses the shared code that changes, and, for a forge document only, that every row of the trace table the Issue was traced into is carried by the design or plan. That last check needs the trace file, which is local to the checkout that ran `/forge:trace`. In a checkout with no trace file it is skipped and the report says so in one line; the skip is never a failure. It reports `READY` only when no `Blocker`, no `Major` and no unresolved `Ask` remain.

By default it is interactive: after the verdict it puts every finding to you as a multiple-choice card — apply this fix or keep the document as written, and for a design decision, which alternative — then applies your answers in one batch and re-reviews, up to 3 rounds. The first card also offers the full report instead. Pass `--report-only` to stop at the report and change nothing, which is the mode for a hook or CI; a run with no way to ask a question (`claude -p`, a hook, an eval sandbox) falls back to it on its own. For a fully unattended run pass `--report-only` and an explicit, self-typing path (under `specs/` or `plans/`, or ending in `-design.md`, but not carrying both components), since without one it may still ask which document to review or what type it is. `--fix` is still accepted and changes nothing — the interactive run is what it used to switch on. **Upgrading from 1.x:** a hook or CI job that ran `/forge:review-design <path>` with no flag should now pass `--report-only`; it keeps working without one only because a headless session has no question tool to fall back from.

```bash
# Review the newest design document and work through the findings as cards.
# When a feature's spec and plan share a date, this normally asks which one you mean first.
/forge:review-design

# Report only — for a hook or CI gate
/forge:review-design docs/forge/specs/2026-08-29-foo-design.md --report-only
```

## `/forge:review-pr`

`/forge:review-pr` prepares a pull request for its final review by a human. It reads the PR, its linked issues' completion criteria, **every link in those issues** (a link that does not open is reported with its reason, never dropped), the repository's own rules (`CLAUDE.md`, `REVIEW.md`, setup docs) and every first-pass review. It then verifies everything an AI can verify — code, tests, CI logs, issue lookups, and, after one confirmation, a local environment with E2E and browser checks. When the PR carries a `forge/verify` status for its newest commit, it uses that result, and it drives a real device that is set up and listed in `.forge/devices` (see above). It writes two Markdown files: a package that opens with **the reviewer's complete to-do list** (decisions, hands-on checks with expected results, spot-checks of the AI's evidence) followed by the full checklist as an appendix, and a review draft, both under `.forge/review-pr/` of the worktree it runs in, or under `.git/forge/review-pr/` when it runs in a primary checkout (the run prints their full paths). Run inside a git worktree, it checks the PR head out there, detached and with git hooks off, and stops if tracked files have uncommitted changes; if the PR changes Claude Code settings or `CLAUDE.md`, it leaves the head off disk until you agree to run the PR's code. In a primary checkout it checks nothing out. Files under `.forge/` are untracked, kept out of `git add` by their own `.gitignore`, and go away with the worktree. It does not post to GitHub unless you ask it to, and never decides the verdict; it re-checks the head commit before you submit. Building an environment runs the PR's code on your machine, so the run asks first; pass `--no-env` to skip it.

```bash
/forge:review-pr https://github.com/OWNER/REPO/pull/123
/forge:review-pr 123 --no-env
```

## Output language

Messages, notifications, commit message bodies and review replies come back in the language of your conversation. Nothing to configure — talk to Claude in Japanese and the output is Japanese; in English and it is English.

> **Removed in 1.6:** earlier versions read a `FORGE_LANG` environment variable
> (`FORGE_LANG=en /forge:finalize`, or `export FORGE_LANG=en`). It is no longer
> read anywhere, and setting it now does nothing at all. Nothing replaces it —
> the conversation's language is the answer, and a variable that only restated
> that was a second place for the same fact. If a shell profile still carries
> `export FORGE_LANG=…`, the line can go.

> **Not translated:** a handful of strings stay English in every language,
> because something reads them mechanically rather than a person reading them —
> Conventional Commits prefixes (`fix:` etc.), all emoji, command and file
> names, and the internal keys each skill reads back out of its own
> output. A CI gate greps `/forge:review-design`'s output for `Verdict:`
> and `NOT READY`; translating those would break it.
>
> This is deliberately not a list. Every such string is marked where it is
> defined in the skill file, alongside what reads it — a roster kept here as
> well would be a second copy, and a copy of a fact like this drifts out of date
> the first time a key is added.

## Requirements

- **`git`** and a **git repository**: forge resolves every path from the repository root. `/forge:review-design` needs nothing else on this list.
- **`gh`**, installed and authenticated with access to the repository: every skill that reads or writes a PR, an Issue or a status.
- **`node`**: runs the hooks and the scripts the skills call. forge has no packages to install.
- **`jq`**: the skills read their JSON records with it.
- A **CI** such as GitHub Actions on the repository, for `/forge:finalize`, `/forge:verify` and `/forge:watch` to have checks to run and watch.
- **macOS** only for the desktop notification at the end of `/forge:watch` when it is called alone; without `osascript` the terminal report carries the message.
- `/forge:review-pr` has to be run inside a local clone of the PR's repository (a fork works if one of its remotes points at that repository), ideally in a git worktree of it, where the PR head is checked out for you (in a primary checkout it only fetches the head). Building a verification environment additionally needs whatever the repository's own setup docs require.
- Browsers, simulators, emulators and devices for `/forge:verify` are the ones the app under test needs; what is missing is reported as unverified, with the preparation named.

## Credits

The order of the flow — design, plan, implement, verify, finish, review — follows [SuperPowers](https://github.com/obra/superpowers) v7.1.0 (obra/superpowers, MIT). forge takes the ideas and writes them in its own words; it copies none of SuperPowers' text.
