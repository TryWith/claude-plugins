# Forge

**English** | [日本語](./README.ja.md) | [中文](./README.zh-CN.md)

Give forge a GitHub Issue number, and the AI takes it to a tested pull request: it reads the sources, designs, plans, implements, opens the PR, tests it on real screens and handles the reviews. It waits for your approval once, before the merge, and it does not merge unless you tell it to.

It is a plugin for AI coding agents, built for Claude Code.

> **Still new.** The full workflow has been run on two real Issues, without a merge by forge, so check the results before you rely on them. [What has been checked](../../docs/forge/agent-support.md)

## Workflow

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 420}}}%%
flowchart TD
    issue(["GitHub Issue"]) --> trace["<b>trace</b> (requirements)<br/>Open every link, list the requirements"]
    trace -->|"the Issue reports a defect"| debug["<b>debug</b> (cause)<br/>Reproduce it, prove the cause"]
    debug --> design
    trace --> design["<b>design</b><br/>Write the design document and the test cases"]
    design --> plan["<b>plan</b><br/>Split the work into ordered tasks"]
    plan --> implement["<b>implement</b><br/>Test, code and review each task"]
    implement --> finalize["<b>finalize</b> (review)<br/>Run the CI checks and review the code. No push yet"]
    finalize --> verify["<b>verify</b> (testing)<br/>Run the app in a browser, simulator, emulator or real device, compare with Figma"]
    verify -->|"defect found: fix it"| finalize
    verify --> pr["<b>finalize</b> (pull request)<br/>Push the tested commit, open a draft PR with the results"]
    pr --> watch["<b>watch</b> (CI and reviews)<br/>Wait for CI, fix problems, reply to reviews"]
    watch -->|"fixed something: test again"| verify
    watch -->|"all clear, or needs you"| gate{{"<b>Final approval</b><br/>You check the result and reply"}}
    gate -->|"request changes"| design
    gate -->|"approve"| after["Update the documents with the decisions<br/>Merge only if you asked for it"]
    after --> retro["<b>retro</b> (retrospective)<br/>Look back at how it went"]

    classDef person fill:#fde68a,stroke:#b45309,stroke-width:3px,color:#111827
    class gate person
```

It waits for your reply only at the yellow box, the final approval. If it cannot continue, for example because a tool is missing or a step did not finish, it stops earlier and tells you why.

## Getting started

1. **Install it** (Claude Code; for other agents see [Install](../../README.md#install)).

   ```bash
   /plugin marketplace add TryWith/trywith-dev-agent-plugins
   /plugin install forge@trywith-dev
   ```

2. **Open Claude Code in your repository** and give it the Issue number. A dedicated git worktree is recommended.

   ```bash
   /forge:develop 123
   ```

3. **Wait for the final approval.** forge reports after each step and does not ask questions along the way. When a decision is needed, it makes a provisional one and shows you all of them at the final approval.

4. **Check the result and reply** in your own words. See [Final approval](#final-approval).

If you closed the conversation, it was summarized, or the work stopped, run `/forge:develop` without a number to resume.

**In the cloud:** forge also runs in Claude Code cloud sessions, with a different installation and a few limits. [Using forge in the cloud](./docs/guide.md#using-forge-in-the-cloud)

**You need** `git`, `gh` (logged in), `node`, `jq`, and CI on the repository. No other plugin is required. [Full requirements](./docs/guide.md#requirements)

### Before there is an Issue

```mermaid
flowchart LR
    idea(["An idea"]) --> spec
    ask(["An Issue asking for a design"]) --> spec
    doc(["A document to revise"]) --> spec
    spec["<b>spec</b> (specification)<br/>Decide what to build with you,<br/>write or change the design documents"] --> new
    subject(["A subject, such as &quot;menu&quot;"]) --> new["<b>issue</b> (Issues)<br/>Find the Issues that exist,<br/>propose what is missing and how to divide it"]
    new -->|"for each Issue"| dev["<b>develop</b><br/>The workflow above"]
```

Both work with you: they ask one question at a time, show what they would write, and write only after you approve.

- **`spec`** first settles with you which documents to write and where to save them, for example screens in Figma and behaviour in Outline. If your repository already defines this, it follows that.
- **`issue`** looks before it proposes. `/forge:issue menu` shows the Issues about menus, what is done and what is missing. If there is none, it proposes new Issues and how to divide the work.

You start each step yourself.

## Commands

| What you want to do | Command |
|---|---|
| Decide what to build, and write or revise the design documents (Figma, Outline, files) | `/forge:spec <idea, Issue or document>` |
| See which Issues a subject has, and create the missing ones | `/forge:issue menu` |
| Take an Issue all the way to a tested PR | `/forge:develop 123` |
| Open every link in an Issue and list its requirements | `/forge:trace 123` |
| Find the cause of a bug or a failing test, without changing code | `/forge:debug 123` |
| Write a design document with its test cases | `/forge:design 123` |
| Turn the design into an implementation plan | `/forge:plan` |
| Implement the plan | `/forge:implement` |
| Review the code, test it on this machine, then push and open a PR | `/forge:finalize` |
| Test the latest commit of a PR on real screens | `/forge:verify 456` |
| Watch CI and reviews until everything is resolved | `/forge:watch 456` |
| Review what went wrong and why | `/forge:retro 456` |
| Check whether a design or plan is ready to implement | `/forge:review-design` |
| Have a PR examined before your final review | `/forge:review-pr 456` |

`123` is an example Issue number and `456` an example PR number. When you run a step on its own, it asks questions right away instead of saving them for the final approval. [About each step](./docs/guide.md#steps)

## Final approval

forge first tells you the result. It then goes through the decisions you need to make, one at a time, each with an explanation, a recommendation and, when it helps, a picture. Last, it asks for your approval and gives you a suggested reply you can send as it is. Open items are marked with these tags:

| Tag | Meaning |
|---|---|
| `[decide]` | A provisional decision made for you |
| `[unopened]` | A link that could not be opened |
| `[unverified]` | Something that could not be checked |
| `[blocked]` | An action that was denied |
| `[follow-up]` | Something outside the scope of this Issue |
| `[waiting]` | Something only a person can do |

Check them and reply. If the report lists failures, approving also accepts them.

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 420}}}%%
flowchart LR
    gate{{"Your reply"}} -->|"Approve"| a["Mark the PR ready for review,<br/>update the documents"]
    gate -->|"Approve and squash merge"| b["Do the same, then merge<br/>the approved commit"]
    gate -->|"Request changes"| c["Redo from design or plan,<br/>then ask for final approval again"]

    classDef person fill:#fde68a,stroke:#b45309,stroke-width:3px,color:#111827
    class gate person
```

To keep the PR a draft after you approve, say so in your reply. If new commits were added to the PR after your approval, forge does not merge and asks you to approve again. [More about the final approval](./docs/guide.md#final-approval)

## What forge does on its own

| Done automatically when you run `/forge:develop` | Done only after the final approval, when you ask |
|---|---|
| Switching to a work branch, committing, and pushing that branch | Merging |
| Creating the draft PR and writing its description | Updating Figma or documents |
| Replying to review comments | Creating new Issues |
| Setting the commit status `forge/verify`, and marking the PR ready for review when it is `success` | Marking the PR ready for review after the final approval |
| | Reverting changes made to data or containers |

On Claude Code, hooks also help prevent unapproved merges while `/forge:develop` is working. They cannot catch every merge, so set up branch protection if you need GitHub to enforce it. [Preventing unintended merges](./docs/guide.md#preventing-unintended-merges) · [Branch protection](./docs/guide.md#branch-protection-optional)

## Where files are saved

| Location | Contents | Kept? |
|---|---|---|
| `docs/forge/specs/`, `docs/forge/plans/` | Design document and plan | Yes, committed with the PR (on your machine only if the repository keeps such documents out of git) |
| The PR on GitHub | Requirements list, test results with screenshots, commit status `forge/verify` | Yes |
| `.forge/` in the worktree | All screenshots, list of links, retrospective | **No.** It is not tracked by git and is deleted with the worktree |

Copy anything you want to keep from `.forge/` before you delete the worktree. [Full list of files](./docs/guide.md#where-files-are-saved)

## Learn more

The [guide](./docs/guide.md) covers:

- [Each step](./docs/guide.md#steps) and [running a step on its own](./docs/guide.md#running-a-step-on-its-own)
- [Using forge in the cloud](./docs/guide.md#using-forge-in-the-cloud)
- [Setting up a real phone or tablet for testing](./docs/guide.md#setting-up-real-devices)
- [`/forge:review-design`](./docs/guide.md#forgereview-design) and [`/forge:review-pr`](./docs/guide.md#forgereview-pr): options, and use in hooks and CI
- [Output language](./docs/guide.md#output-language): forge replies in the language of your conversation
- [Features it uses](./docs/guide.md#features-it-uses) and [requirements](./docs/guide.md#requirements)

## Credits

The order of the steps is based on [SuperPowers](https://github.com/obra/superpowers) v7.1.0 (obra/superpowers, MIT). Only the ideas were adopted; no text was copied. You do not need to install SuperPowers.
