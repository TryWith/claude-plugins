# forge guide

**English** | [日本語](./guide.ja.md) | [中文](./guide.zh-CN.md)

This guide supplements the [forge README](../README.md). Read the README first, then look up the topics you need here.

- [Steps](#steps)
- [Running a step on its own](#running-a-step-on-its-own)
- [Running the full workflow](#running-the-full-workflow)
- [Final approval](#final-approval)
- [Where files are saved](#where-files-are-saved)
- [Preventing unintended merges](#preventing-unintended-merges)
- [Setting up real devices](#setting-up-real-devices)
- [Branch protection (optional)](#branch-protection-optional)
- [Using forge in the cloud](#using-forge-in-the-cloud)
- [Features it uses](#features-it-uses)
- [`/forge:review-design`](#forgereview-design)
- [`/forge:review-pr`](#forgereview-pr)
- [Output language](#output-language)
- [Requirements](#requirements)

## Steps

These are in the order `/forge:develop` runs them. You can also run each one on its own.

| Skill | What it does |
|---|---|
| `/forge:trace <issue>` | Opens every link in the Issue and lists whether each one opened, and why not if it did not. Creates a requirements list, with one row for each screen, state, action, permission and screen transition, and the source of each. In the files and the PR, this list has the heading `Trace table`. Records every provisional decision made where sources conflict. |
| `/forge:debug [<issue> \| <what goes wrong>]` | Finds the cause of a bug or a failing test before anything is fixed. Checks first whether the behaviour is what the requirements ask for, reproduces it on your machine, and tests one possible cause at a time. Records the cause with evidence, where to fix it, and other places with the same cause. Does not change code, and restores any data it changed. If it cannot reproduce the problem or find the cause, it says so instead of guessing. `/forge:develop` runs it only when the Issue reports a defect. |
| `/forge:design [<issue>]` | Creates a design document in `docs/forge/specs/` from the requirements list. Decides only what the requirements leave open. Describes where data and screen state are kept and for how long, input limits, and error responses, and shows which part of the design covers each requirement. Lists the test cases (steps, expected result, how each is checked) before any code is written, with a table that shows for each requirement which viewpoints have a case (usual, states, limits, errors, rights, repeated or simultaneous use, effect on other places) and why the others need none. A second AI then looks for missing cases. Reviews the document with `/forge:review-design` and commits it. |
| `/forge:plan [<design>]` | Creates an implementation plan in `docs/forge/plans/` from the design. Each task lists the requirements it covers, the files it changes, and checks that are confirmed to run in this environment. Confirms that every requirement belongs to a task. Reviews the plan with `/forge:review-design` and commits it. |
| `/forge:implement [<plan>]` | Implements the plan one task at a time. One subagent writes the tests for the listed test cases first and then the code, and can add cases it finds on the way; another runs the checks and reviews the change together with the surrounding code. Commits locally only, naming each file. |
| `/forge:finalize [<issue>]` | Prepares the work on your machine first, and opens the PR last. Runs the same checks as CI, commits the files by name, repeats `/code-review --fix`, and runs `/security-review` if the change affects security. Then `/forge:verify --local` tests every screen and state in a browser, simulator, emulator or real device. Defects found there are fixed and tested again, up to 2 times. Only then does it push and open a draft PR, with the test results in the description. When run on its own, it tests the screens only if a requirements list exists, and finishes by running `/forge:watch`. |
| `/forge:verify [<PR>]` | Tests the latest commit of the PR. After the CI checks, it goes through every screen and state in the requirements list in a browser, the iOS simulator, an Android emulator or a real device, and compares them with Figma. If the repository's rules say that the code is right for a property, such as colours, a difference there is not a failure. Saves the results by commit SHA, sets the commit status `forge/verify`, and updates the test results in the PR description, with screenshots of the tested screens. Each screenshot is checked first, and any that shows personal data or a password is left out. In a public repository, screenshots are attached only if you agree. Marks a draft PR ready for review only when the status is `success`. It does not change code or push. With `--local`, it tests the commit on your machine before it is pushed, and writes nothing to GitHub. With `--publish <PR>`, it puts those results on the PR without testing again. |
| `/forge:watch [<PR>]` | Checks the PR every 5 minutes until two checks in a row find that CI has passed (if every check was skipped, it reports that CI has not run), every review comment has a reply, and no "Changes requested" review remains. Fixes what it can and commits the files by name. Replies to a review comment before resolving it. Within `/forge:develop`, it runs `/forge:verify` after each push. |
| `/forge:retro [<PR>]` | Looks back at the work using its records. Counts rework, unchecked items, reversed decisions and review findings, identifies which step could have prevented each problem, and suggests improvements to the repository's `CLAUDE.md` or to the AI's memory. It does not apply them. Shows everything in the conversation and saves it in `retro.md`. Posts nothing on the PR or the Issue. |

### Before the workflow

`/forge:develop` does not run these two. They need your answers, so you run them yourself.

| Skill | What it does |
|---|---|
| `/forge:spec [<idea> \| <issue> \| <document>]` | Decides with you what to build: screens, states, actions, permissions, wording and rules. It starts from an idea, from an Issue that asks for a design (it takes the open points one by one), or from an existing document (it shows before and after, and what else the change affects: other documents, code, open Issues). Reads the repository first and proposes which documents to write and where to save them; you decide. If the repository defines this, it follows that and tells you. Screens are first drawn as text to settle what is on them. Then, after you say yes, it draws them in a separate draft section in Figma, so that you can check how they look; today's screens stay untouched. Small changes skip this. Shows every place it would write, and writes after you approve. Then compares the documents with each other and reports what does not match. It never deletes anything unless you ask for it. |
| `/forge:issue [<subject> \| <links> \| <change or bug> \| <issue>]` | Finds the Issues on a subject, for example `menu`, compares them with the design documents and the code, and shows what is done, in progress, planned and missing. If Issues exist, it proposes to use, complete or divide them. If there is none, it proposes new ones. One Issue is the normal case; it divides the work only for a reason, such as size, release order or different apps, and shows the order and what can run at the same time. Follows the repository's Issue template, asks only for what is missing, and creates or changes Issues after you approve the text. |

`/forge:spec` decides what to build. `/forge:design` decides how to build it, from the Issue.

## Running a step on its own

```bash
/forge:trace 123
/forge:debug 123
/forge:design 123
/forge:plan
/forge:implement
/forge:finalize
/forge:verify 456
/forge:watch 456
/forge:retro 456
```

Within `/forge:develop`, questions are saved to `gate.md` and the work continues. When you run a step on its own, it asks you right away, one question at a time. If a file from an earlier step is missing, it does the minimum earlier work needed. For example, `/forge:design 123` without a requirements list starts by creating one. `/forge:verify` also creates only the requirements list first.

## Running the full workflow

```bash
/forge:develop 123
```

The order is Issue, trace, debug (only when the Issue reports a defect), design, plan, implement, finalize, verify, watch, **final approval**, retro. If the cause of a defect cannot be confirmed, forge stops there and reports it instead of guessing at a fix. **The PR is opened only after the work has been tested on your machine:** finalize runs verify before it pushes. If something could not be tested (for example, no device is connected), the PR stays a draft and lists what is missing. forge reports after each step and asks no questions along the way. When a decision is needed, it makes a provisional one, giving priority to decisions in the Issue, then Figma, then other documents, then the current code. It saves the decision and the reason to `gate.md` and shows you all of them at the final approval. Before it starts to implement, it brings the latest default branch into the work branch when that is possible without a conflict. If a change there removes the reason for a provisional decision, forge makes that decision again before it writes any code.

By running `/forge:develop`, you approve the following, for that run only: switching to a work branch, bringing the latest default branch into it, committing, pushing that branch, creating the draft PR, replying to review comments, and three GitHub updates by `/forge:verify` (the commit status `forge/verify`, the test results and screenshots in the PR description, and marking the PR ready for review when the status is `success`). This does **not** include updating Figma or documents, creating new Issues, marking the PR ready for review after the final approval, reverting changes to data or containers, or merging. forge does those only after the final approval, when you ask.

To continue after the conversation was summarized, or in a new session, run `/forge:develop` without an argument. If exactly one run is in progress in the worktree, forge resumes it from the saved files.

Each worktree can have one run in progress at a time. If another run is in progress in the same worktree, for another Issue or another repository, `/forge:develop` stops and tells you which one instead of starting a new run. While two or more are in progress, the hook described below denies every merge. Runs in other worktrees are not checked, because each worktree keeps its own records in its own `.forge/`. To end an abandoned run, delete its `active` file.

## Final approval

This is the only point where `/forge:develop` waits for you. It comes before the merge and has three parts:

1. **The result**, in a few sentences, and how many decisions you need to make (five at most).
2. **The decisions, one at a time.** Each comes with an explanation, the choices with a recommendation, and a picture when it helps: the screen now and after the change, a flow, or a table. To accept every remaining recommendation, reply "all as you recommend".
3. **The request for approval.** It lists what you decided, what could not be checked, what happens when you approve, and a suggested reply you can send as it is. Only your reply to this message counts as the approval.

If the session ends in the middle, run `/forge:develop` again to continue from the first question you have not answered. The full report is saved as `gate-report.md` in the run's folder. It contains:

- The SHA of the commit it tested, which is the latest commit of the PR, and the state of `forge/verify` on it.
- How many commits the PR is behind the default branch, and the files changed on both sides.
- How many items passed, failed or could not be checked, and the screenshots compared with Figma.
- Every item in `gate.md`, grouped by tag. Repeated items, and items that a later step resolved, are listed separately: `[decide]` (a provisional decision made for you), `[unopened]` (a link that could not be opened), `[unverified]` (something that could not be checked), `[blocked]` (an action that was denied), `[follow-up]` (something outside the scope of this Issue, with a suggested Issue title) and `[waiting]` (something only a person can do).
- The data and containers it created, changed or deleted, with their previous values.

Reply in the conversation. If you **approve**, forge sets `forge/verify` to `success` if you accepted the unchecked items (a `failure` does not change), marks the PR ready for review, waits for any CI that starts then, updates Figma or the documents with the decisions, creates the Issues you selected, restores the data you selected, and runs `/forge:retro`. If the report lists failures, approving also accepts them, and the PR still becomes ready for review. If CI then fails, forge fixes what it can and asks for your approval again. To keep the PR a draft, say so in your reply. If you **request changes**, it starts again from the earliest step affected and then asks for your final approval again.

**forge does not merge unless you tell it to.** To merge, name the method (squash, merge or rebase) at the final approval. `/forge:develop` then runs `gh pr merge` once, on the commit you approved. If new commits were added to the PR after your approval, it does not merge and asks you to approve again.

forge also stops before the final approval when it cannot continue: `git`, `gh` or `jq` is missing, the latest commit of the PR cannot be read, another run is in progress, or a step did not finish. It tells you what is missing or what was denied. Fix that and run `/forge:develop` again to resume.

## Where files are saved

The main files, by location:

| Location | Contents | Tracked by git |
|---|---|---|
| `docs/forge/specs/`, `docs/forge/plans/` | Design document and plan | Yes, committed with the PR. If the repository keeps such working documents out of git, they stay on your machine |
| `.forge/develop/<owner>/<repo>/<key>/` in the worktree | `trace.md` (list of links, provisional decisions, requirements list), `cause.md` (cause of a defect), `gate.md`, `rulings.md`, `progress.md`, `ledger.md`, `testcases.md` (test cases added during implementation), `evidence/<SHA>/` (screenshots, comparison with Figma, results), `retro.md`, and the files that track progress (`active`, `stage`, `approval`, `answers.md`) | No (`.forge/.gitignore` contains `*`) |
| GitHub | The commit status `forge/verify`; the PR description (requirements list, shared code changed, differences from the design, what the PR does not change, links that could not be opened, test results); replies to review comments; a comment by `/forge:watch` on reviews that request changes; a comment listing the review findings `/forge:finalize` postponed, if any | — |
| `.forge/spec/<topic>/`, `.forge/issue/<topic>/` in the worktree | Drafts and notes of `/forge:spec` and `/forge:issue` | No |
| Figma, Outline, other documents | Decisions added to them | Only after the final approval, when you ask. `/forge:spec` writes the places you approved |

`<key>` is `issue-<n>`. A step run on its own for a PR with no Issue uses `pr-<n>`. If there is no PR either, it uses the branch name with `/` replaced by `-`.

**What you lose when you delete the worktree.** Everything in `.forge/` is deleted with it: `retro.md` (the analysis), `trace.md` (list of links, provisional decisions, requirements list) and `evidence/` (all screenshots and the comparison with Figma). GitHub keeps which commit was tested and the results (`forge/verify` and the PR description), the screenshots attached to the PR, and the requirements list as it was when the PR description was last updated. The retrospective is not on GitHub. Copy anything you want to keep before you delete the worktree.

## Preventing unintended merges

Three mechanisms help prevent two mistakes: treating test results from an old commit as current, and merging before you approve.

1. **Instructions in each skill.** Before reporting completion, showing results or writing the PR description, the skill checks that it is talking about the latest commit of the PR.
2. **The commit status `forge/verify`.** `/forge:verify` sets it on the commit it tested. A new commit does not have it until it is tested again. This works on any agent that can use `gh`.
3. **Claude Code hooks** (`hooks/hooks.json`, run with `node`). They act only while a `/forge:develop` run is in progress (its directory contains a file named `active`), so they do not affect your other work.
   - The `Stop` hook prevents the AI from ending its turn during verify, watch or the final approval, but only when test results exist and the latest commit of the PR is not the last one tested. If there are no results yet, or `gh` cannot read the PR, it allows the turn to end.
   - The `PreToolUse` hook denies `gh pr merge` unless you approved the current latest commit of the PR. It accepts only a single command in a fixed form. While a run is in progress, the command must include `--match-head-commit <SHA of the approved commit>` (all 40 characters, without quotes), so that GitHub refuses the merge if a commit is pushed after the hook's check. While a run is in progress, it also denies any command that contains both `gh` and the word `merge`, even if it is not a merge. Put such text in a file, or in a command without `gh`.

The hooks prevent merges before the final approval. They cannot tell whether the approval record is truthful, and they do not detect merges made with `curl`, the GraphQL API or an MCP tool. Claude Code also does not block a command when a hook fails to start or times out. To require a human review, set up branch protection as described below.

## Setting up real devices

`/forge:verify` and `/forge:review-pr` can operate a real phone or tablet. They do so only when all three conditions are met:

1. The PR changes a screen of a mobile app. For `/forge:review-pr`, this also applies when the Issue's completion criteria require testing on a device.
2. You have completed the setup below.
3. The device ID is registered in `.forge/devices`.

If the first condition is not met, no device is needed and the result is "not needed". If it is met but the second or third is not, the result is "unverified", with the missing setup listed. It is never skipped without telling you. Android emulators and the iOS simulator are not real devices and do not need to be registered in `.forge/devices`. Start the emulator beforehand, and have Xcode ready to use.

**Use dedicated test devices only.** forge installs the build under test over the existing app and operates only that app. It does not uninstall the app, clear its data, change device settings, or sign in with a personal account. Because an AI operates the device, use one that has no personal accounts or data on it.

**Android**

1. Install the Android platform tools so that `adb` works.
2. On the device, open Settings > About phone and tap *Build number* seven times to enable Developer options. In Developer options, turn on *USB debugging*.
3. Connect the device by USB and allow this Mac when *Allow USB debugging?* appears.
4. Run `adb devices` and confirm that the device is shown as `device`, not `unauthorized`.

**iOS**

1. Install Xcode. On the device (iOS 16 or later), open Settings > Privacy & Security and turn on *Developer Mode*. The device restarts.
2. Connect the device by USB and tap *Trust* when *Trust This Computer?* appears.
3. Install Appium and its XCUITest driver: `npm install -g appium`, then `appium driver install xcuitest`. Start it with `appium`.
4. Sign WebDriverAgent: `appium driver run xcuitest open-wda` opens its project in Xcode. Select your team under *Signing & Capabilities* of the `WebDriverAgentRunner` target.
5. Run `xcrun devicectl list devices` and confirm that the device is listed.

For details, see the Appium documentation: [device setup](https://github.com/appium/appium-xcuitest-driver/blob/master/docs/getting-started/device-setup.md) (which also has you turn on *UI Automation* under Settings > Developer) and [provisioning profile](https://github.com/appium/appium-xcuitest-driver/blob/master/docs/getting-started/provisioning-profile/index.md).

**Register the device.** Write the device ID, one per line, in `.forge/devices` at the top of the worktree you use. For Android, use the serial number shown by `adb devices`; for iOS, use the `identifier` shown by `xcrun devicectl list devices`. Each worktree needs its own file. Do not add it to git: `/forge:review-pr` ignores a `.forge/devices` that is part of the PR's commits.

```bash
mkdir -p .forge && printf '*\n' > .forge/.gitignore
printf '%s\n' '<device id>' >> .forge/devices
```

## Branch protection (optional)

forge never changes repository settings. To have GitHub prevent unintended merges as well, set up a branch protection rule (or a ruleset) on the default branch:

1. Under Settings > Branches (or Rules), add a rule for the default branch.
2. Turn on *Require a pull request before merging* and require at least one approval. forge creates the PR from your account, and GitHub does not let you approve your own PR, so another person must approve it.
3. Turn on *Require status checks to pass before merging* and add `forge/verify`. It is a commit status, not a GitHub Actions check. If it is not in the list, run `/forge:verify` on any PR first. GitHub lists only checks completed in the past 7 days, so it may disappear from the list after a week without use. This is documented by GitHub and has not been checked with forge.

With this rule, a commit whose status is `pending` (nothing failed, but some items are unchecked) or `failure` cannot be merged. If you accept the unchecked items at the final approval, forge sets the status to `success` and records how many you accepted in its description.

## Using forge in the cloud

You can run forge in a Claude Code cloud session ([claude.ai/code](https://claude.ai/code)) as well as on your own machine. The commands and the workflow are the same.

1. **Connect GitHub to Claude** once: allow the Claude GitHub App for the repository, or run `/web-setup` in Claude Code on your machine. You do not need to create a token, and do not set `GH_TOKEN` in the cloud environment: it does not lift the limits below, and other people who use the environment could read it.
2. **Install forge for cloud sessions** at [claude.ai/customize/plugins](https://claude.ai/customize/plugins): add the marketplace `TryWith/trywith-dev-agent-plugins`, then `forge`. A plugin that you installed on your machine, or that the repository's settings name, is not used there.
3. **Start a new session** with the repository and run `/forge:develop 123`. If the Issue is in another repository, add that one to the session too.

What is different in the cloud:

| | On your machine | In the cloud |
|---|---|---|
| GitHub | `gh` | forge's own small `gh`, which does the same work through the part of the GitHub API that the cloud allows. It is used only there |
| Commit status `forge/verify` | set | **cannot be set.** The result is in the PR description, and the final approval gives you the command that sets the status from your machine. If the repository requires `forge/verify`, run that command before the merge |
| Screenshots in the PR | attached when `gh` supports it | not attached |
| iOS, Android and real devices | tested | "unverified" |
| Issue links that were made by hand on GitHub | read | not seen: write `Closes #123` in the PR description |
| Merged branch | deleted if you ask | delete it on GitHub |

A cloud session's files can disappear, and with them `.forge/` and any commit that was not pushed. Once the PR exists, run `/forge:develop 123` in a new session: forge rebuilds its records from the PR, tests again and asks for a new final approval.

Reading, commenting, resolving threads, marking ready and merging were each tried from a cloud session. The full workflow was run there up to the final approval, on one small Issue without a screen; what follows the approval has not been tried. [What has been checked](../../../docs/forge/agent-support.md)

## Features it uses

forge needs no other plugin. It uses two Claude Code features:

| Command | Provided by | Used by |
|---------|--------|---------|
| `/code-review --fix` | Built into Claude Code | `/forge:finalize` |
| `/security-review` | Skill bundled with Claude Code | `/forge:finalize` |

`/forge:trace`, `/forge:verify` and the document updates after the final approval also use the Figma, document, browser and simulator tools available in your session. forge does not install them. If one is missing, the link is reported as not opened, or the test as unverified, with what is missing.

> **About `/code-review`:** Whether the AI can start it depends on a runtime
> setting, not on your version of Claude Code. `/forge:finalize` first tries to
> start it. If that is denied and you are running the step on its own, it pauses
> and asks you to type `/code-review --fix`, once per review, then resumes by
> itself when the review ends. Within `/forge:develop`, it records a `[blocked]`
> item in `gate.md` and skips the review. If the command is not available at all,
> it records that the review was skipped and continues.

> **About SuperPowers:** forge does not need it. `/forge:review-design` can also
> review designs and plans written with SuperPowers. If a SuperPowers plan is
> judged `READY`, it is passed to `superpowers:subagent-driven-development` or
> `superpowers:executing-plans` when they are installed.

## `/forge:review-design`

Reads a design document (spec) or a plan and decides whether it is ready to implement. `/forge:design` and `/forge:plan` use it automatically. Run it yourself for any other document.

```bash
# Review the latest design document and go through the findings one by one.
# If a feature's spec and plan have the same date, it normally asks which one to review.
/forge:review-design

# Only output a report (for hooks and CI)
/forge:review-design docs/forge/specs/2026-08-29-foo-design.md --report-only
```

**Documents it can review.** Those written by forge (`docs/forge/specs/`, `docs/forge/plans/`) and by SuperPowers (`superpowers:brainstorming`, `superpowers:writing-plans`).

**What it checks.**

- Ten aspects: completeness, internal consistency, consistency with the repository, blind spots, whether it is concrete enough to build, scope, basis for assumptions, alternatives considered, YAGNI (no unnecessary features), and acceptance criteria.
- Input limits and error responses.
- Combinations of data states.
- Documents and API definitions that the change makes outdated.
- Other places that use the shared code being changed.
- For forge design documents that list test cases: missing cases, wrong reasons for leaving a viewpoint out, and expected results that are too vague.
- For forge documents only: whether the design or plan covers every row of the requirements list. This needs a file that exists only in the checkout where `/forge:trace` was run. Without it, the check is skipped and the report says so in one line. This does not count as a failure.

**Verdict.** `READY` only when there are no `Blocker`, `Major` or unresolved `Ask` items.

**After the verdict.** It shows each finding as a multiple-choice question: apply the fix or keep the text, or, for a design decision, which option to take. It then applies all your answers and reviews again, up to 3 times. The first question also lets you view the full report instead.

**In hooks and CI.**

- With `--report-only`, it only outputs the report and changes no files. It does this automatically where it cannot ask questions (`claude -p`, a hook, an eval sandbox).
- To run fully unattended, also give a path that shows the document type: under `specs/` or `plans/`, or ending in `-design.md`, but not containing both `specs/` and `plans/`. Otherwise it may ask which document to review or what type it is.
- `--fix` is still accepted but has no effect.
- **Upgrading from 1.x:** Add `--report-only` to jobs that ran `/forge:review-design <path>` with no option. They still work without it, but only because an unattended session has no tool for asking questions.

## `/forge:review-pr`

Prepares a PR for its final human review. It checks everything an AI can check and shows you only what needs a person. It does not decide whether to approve, and it posts nothing to GitHub unless you ask.

```bash
/forge:review-pr https://github.com/OWNER/REPO/pull/123
/forge:review-pr 123 --no-env
```

**What it reads.** The PR, the completion criteria of related Issues, **every link in those Issues** (links that do not open are reported with the reason), the repository's rules (`CLAUDE.md`, `REVIEW.md`, setup instructions), and all earlier reviews.

**What it checks.** Code, tests, CI logs and the Issues. After asking you once, it also builds a local environment and runs E2E tests and browser checks. If the latest commit of the PR has a `forge/verify` status, it uses that result. It operates a real device only when the device is set up and registered ([Setting up real devices](#setting-up-real-devices)).

**Output.** Two Markdown files. Their full paths are shown when it runs.

1. A document that opens with **the complete list of what the reviewer needs to do**: decisions to make, steps to try with expected results, and spot checks of the AI's findings. The full checklist is at the end.
2. A draft of the review comment.

They are saved in `.forge/review-pr/` in the worktree, or in `.git/forge/review-pr/` in a regular checkout. Files in `.forge/` are not tracked by git and are deleted with the worktree.

**Effect on your machine.**

- Building an environment runs the PR's code on your machine, so it asks first. Use `--no-env` to skip this.
- In a git worktree, it checks out the latest commit of the PR there (detached HEAD, with git hooks disabled). It stops if tracked files have uncommitted changes.
- If the PR changes Claude Code settings or `CLAUDE.md`, it does not check out the commit until you agree to run the PR's code.
- In a regular checkout, it does not check anything out.
- Before you submit the review, it checks the latest commit of the PR again.

## Output language

Messages, notifications, commit message bodies and review replies are written in **the language of your conversation**. There is nothing to configure: write in Japanese and the output is Japanese; write in English and it is English.

> **Removed in 1.6:** Earlier versions let you set the language with the
> `FORGE_LANG` environment variable (`FORGE_LANG=en /forge:finalize`, or
> `export FORGE_LANG=en`). It is no longer used and has no effect. There is no
> replacement, because forge follows the language of the conversation. If your
> shell profile still contains `export FORGE_LANG=…`, you can delete that line.

> **Text that is not translated:** Text that programs read stays in English in
> every language: Conventional Commits prefixes (such as `fix:`), all emoji,
> command names, file names, and the keys each skill reads back from its own
> output. For example, translating `Verdict:` or `NOT READY` would break a CI job
> that searches the output of `/forge:review-design` for them.
>
> There is no list of them here. Each one is defined in the skill's own files,
> along with what reads it. A separate list would become outdated when a key is
> added.

## Requirements

- **`git`** and a **git repository**: forge resolves paths from the repository root. This is all you need if you only use `/forge:review-design`.
- **`gh`**, installed and logged in with an account that can access the repository: used by every skill that works with PRs, Issues or commit statuses. To attach screenshots to a PR, `gh pr edit` must support `--attach` (confirmed with 2.105.0). With an older version, the screenshots stay on your machine.
- **`node`**: runs the hooks and the scripts the skills use. There are no packages to install.
- **`jq`**: the skills use it to read JSON records.
- **CI** on the repository, such as GitHub Actions: `/forge:finalize`, `/forge:verify` and `/forge:watch` run its checks and read its results.
- **MCP servers** for the services your design documents are in, such as Figma or Outline, connected and signed in. forge reads and writes them only through MCP. If one is missing, it tells you which. GitHub is the exception: forge uses `gh`.
- **macOS**: needed only for the desktop notification when `/forge:watch`, run on its own, finishes. Without `osascript`, you get only the report in the terminal.
- Run `/forge:review-pr` inside a local clone of the PR's repository. A fork works if one of its remotes points to that repository. A worktree is recommended: there it checks out the latest commit of the PR, while in a regular checkout it only fetches it. Building an environment for testing also needs whatever the repository's setup instructions require.
- `/forge:verify` needs the browsers, simulators, emulators or devices that the app requires. If something is missing, the result is "unverified", with the preparation needed.
