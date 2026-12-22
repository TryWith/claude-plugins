# Forge

**English** | [日本語](./README.ja.md) | [中文](./README.zh-CN.md)

Give forge a GitHub Issue number, and it takes the Issue to a verified pull request: it reads the sources, designs, plans, writes the code, opens the PR, checks it on real screens and answers the reviews. It waits for you once, before the merge, and it never merges unless you say so.

It is a plugin for AI coding agents, written for Claude Code.

> **Not run end to end yet.** This applies to the whole chain, to every step of it called on its own, and to the hooks. [What works where](../../README.md#what-works-where) says what was checked.

## How it works

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 420}}}%%
flowchart TD
    issue(["GitHub Issue"]) --> trace["<b>trace</b><br/>Open every link, build the trace table"]
    trace --> design["<b>design</b><br/>Write the design document"]
    design --> plan["<b>plan</b><br/>Split it into ordered tasks"]
    plan --> implement["<b>implement</b><br/>Test first, then code, then review, task by task"]
    implement --> finalize["<b>finalize</b><br/>Run the CI checks, push, open a draft PR, review"]
    finalize --> verify["<b>verify</b><br/>Run the app on the newest commit, compare with Figma"]
    verify --> watch["<b>watch</b><br/>Wait for CI, fix, answer the reviews"]
    watch -->|"a new commit"| verify
    watch -->|"all clear, or needs a person"| gate{{"<b>GATE</b><br/>You read the result and answer"}}
    gate -->|"ask for a change"| design
    gate -->|"approve"| after["Write back the decisions<br/>Merge, only if you asked for it"]
    after --> retro["<b>retro</b><br/>Look back at the run"]

    classDef person fill:#fde68a,stroke:#b45309,stroke-width:3px,color:#111827
    class gate person
```

The yellow box is the only place where it waits for you. If it cannot go on (a tool is missing, a step did not finish), it stops earlier and says why.

## Quick start

1. **Install** (Claude Code; for other agents see [Install](../../README.md#install)):

   ```bash
   /plugin marketplace add TryWith/trywith-dev-agent-plugins
   /plugin install forge@trywith-dev
   ```

2. **Open Claude Code in the repository**, best in a git worktree of its own, and give it the Issue number:

   ```bash
   /forge:develop 123
   ```

3. **Wait for the gate.** It reports after each step and asks nothing on the way. A question it would have asked is decided provisionally and shown to you at the gate.

4. **Answer at the gate** in your own words. See [At the gate](#at-the-gate).

If the session was closed or summarised, or the run stopped, call `/forge:develop` with no number. It picks the run up where it was.

**You need** `git`, `gh` (signed in), `node`, `jq`, and a CI on the repository. No other plugin is needed. [Full list](./docs/guide.md#requirements)

## Which command to use

| You want to | Command |
|---|---|
| Take an Issue all the way to a verified PR | `/forge:develop 123` |
| Know what an Issue really asks for, with every link opened | `/forge:trace 123` |
| Write the design document | `/forge:design 123` |
| Turn the design into a plan of tasks | `/forge:plan` |
| Build the plan | `/forge:implement` |
| Commit, push, open the PR and review the code | `/forge:finalize` |
| Check the PR's newest commit on real screens | `/forge:verify 456` |
| Watch CI and reviews until all is clear | `/forge:watch 456` |
| Look back at what went wrong and why | `/forge:retro 456` |
| Judge whether a design or a plan is ready | `/forge:review-design` |
| Prepare someone's PR for your final review | `/forge:review-pr 456` |

`123` is an Issue number and `456` a PR number. Called on its own, a step asks you on the spot instead of waiting for the gate. [What each step does](./docs/guide.md#the-steps)

## At the gate

You are shown the verified commit, what passed and failed, the screens next to Figma, and a list of open items:

| Tag | Meaning |
|---|---|
| `[decide]` | It made a choice in your place |
| `[unopened]` | A link nobody could read |
| `[unverified]` | Something it could not check |
| `[blocked]` | An action that was refused |
| `[follow-up]` | Something outside this Issue |
| `[waiting]` | Something only a person can finish |

Then you answer:

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 420}}}%%
flowchart LR
    gate{{"Your answer"}} -->|"Approve"| a["PR marked ready, decisions written back"]
    gate -->|"Approve, and squash merge"| b["The same, then one merge<br/>of the commit you approved"]
    gate -->|"Change this"| c["Back to design or plan,<br/>then to the gate again"]

    classDef person fill:#fde68a,stroke:#b45309,stroke-width:3px,color:#111827
    class gate person
```

If a check failed, the PR stays a draft even when you approve. If the PR moved after your approval, forge does not merge and asks you to approve the new commit. [More about the gate](./docs/guide.md#the-gate-where-the-chain-waits-for-you)

## What it does without asking

| Calling `/forge:develop` allows | Only after the gate, on your words |
|---|---|
| Switching to a work branch, commits, pushes of that branch | Merging |
| Creating the draft PR and writing its body | Writing back to Figma or documents |
| Replying in review threads | Creating new Issues |
| Setting the status `forge/verify`, and marking the PR ready when it is `success` | Marking the PR ready after the gate |
| | Undoing what the run did to data or containers |

On Claude Code, hooks also refuse a merge you did not approve while a run is live. They have limits; to have GitHub enforce it, use branch protection. [Guards](./docs/guide.md#guards) · [Branch protection](./docs/guide.md#branch-protection-optional)

## Where the files go

| Where | What | Kept? |
|---|---|---|
| `docs/forge/specs/`, `docs/forge/plans/` | The design document and the plan | Yes, committed with the PR |
| The PR on GitHub | The trace table, the check results, the status `forge/verify` | Yes |
| `.forge/` in the worktree | Captured screens, the full link list, the retrospective | **No.** Not in git, and gone when you delete the worktree |

Copy what you want to keep from `.forge/` before you delete the worktree. [Full list](./docs/guide.md#where-the-artifacts-go)

## More

The [guide](./docs/guide.md) has the details:

- [What each step does](./docs/guide.md#the-steps) and [calling a step on its own](./docs/guide.md#calling-a-step-on-its-own)
- [Checking on a real phone or tablet: first-time setup](./docs/guide.md#real-devices-first-time-setup)
- [`/forge:review-design`](./docs/guide.md#forgereview-design) and [`/forge:review-pr`](./docs/guide.md#forgereview-pr): options, and use in a hook or CI
- [Output language](./docs/guide.md#output-language): forge answers in the language you talk to it in
- [Dependencies](./docs/guide.md#dependencies) and [requirements](./docs/guide.md#requirements)

## Credits

The order of the flow follows [SuperPowers](https://github.com/obra/superpowers) v7.1.0 (obra/superpowers, MIT). forge takes the ideas and writes them in its own words; it copies none of SuperPowers' text, and it does not need SuperPowers installed.
