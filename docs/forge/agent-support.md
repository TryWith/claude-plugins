# forge on each agent: what has been checked

The record behind the short table "Support by agent" in the root `README.md`.

forge is built for Claude Code, so the parts that use Claude Code features may not work on other agents. This table shows what has been checked.

| | Claude Code | Codex | Cursor | Grok |
|---|---|---|---|---|
| Add the marketplace | ✅ | ✅ | ✅ | ✅ |
| Install forge | ✅ | ✅ | not checked | ✅ |
| `review-design`, `review-pr` | ✅ | ✅ report only | ✅ report only | ✅ report only |
| `develop`, `trace`, `design`, `plan`, `implement`, `verify`, `retro` | two full runs | not checked | not checked | not checked |
| `finalize`, `watch` (changed from commands to skills) | two full runs | not checked | not checked | not checked |
| `debug` | one full run | not checked | not checked | not checked |
| `issue`, `spec` | not checked | not checked | not checked | not checked |
| Hooks that prevent finishing on outdated test results and merging before approval | partly checked | `"hooks": {}` in the manifest (effect not checked) | not checked | not checked |

- **report only**: The agent has no tool for asking you about each finding, so `review-design` outputs its report and ends.
- **one full run**, **two full runs**: The full workflow was run on that many real Issues, up to the look-back, without a merge. Changes made since the last run have only passed static checks and unit tests, except `retro`, which was run again on its own.
- **not checked**: It has not been tried on that agent.
- **Hooks work only on Claude Code.** On other agents, you can still use the instructions in each skill and the commit status `forge/verify`.

## Claude Code cloud sessions

Version 3.2.0 is the first with support for them. The design is `docs/forge/specs/2026-12-26-forge-cloud-design.md`. Checked in Anthropic-hosted sessions on 2026-12-26:

| What | Result |
|---|---|
| Reading PRs, Issues, checks and review threads over REST | works |
| Creating and editing a draft PR, comments, resolving a thread, the ready mark, a merge at a named commit | works (tried by hand on a throwaway PR, not through forge's program) |
| Setting `forge/verify`; deleting a branch | refused by the cloud's GitHub proxy |
| Putting forge's own `gh` first on the `PATH`, with a test plugin uploaded to claude.ai | works in the main conversation, a subagent, and a session resumed after a compaction |
| forge's program against the real `gh` (`plugins/forge/hooks/compare-gh.mjs`, on a local machine) | 28 of 29 read commands the same, apart from the known differences that the headers of the two programs list; the other one (`pr checks` on a cli/cli PR) picked the link of another of several runs with the same name and start time |
| forge 3.2.0, uploaded to claude.ai before its release: `/forge:develop` on a small Issue without a screen, up to the gate (Issue 27, PR 28 of this repository) | works, in about 22 minutes: forge's program did the reads and writes; `forge/verify` was refused as expected, and the PR body held the result |
| `/forge:develop` on the same Issue in a new session, with none of the first run's records | works, in about 12 minutes: it found the PR, switched to its branch, traced and verified again, and reached a new gate; it pushed nothing and opened no second PR. The session's task text had named the PR, but the skill's own commands found it |
| `/security-review` inside finalize | could not start in the first run, because the clone had no `origin/HEAD`; finalize sets it since then, and it ran in the second |
| A merge command before the approval | refused by the merge hook, for the missing approval |
| Version 3.2.0 on a local machine, loaded from this directory: `/forge:develop` on a small defect, up to the gate (Issue 30, PR 31 of this repository) | works, in about 37 minutes: the real `gh` stays in use, `forge/verify` is set, and `/code-review` and `/security-review` ran. The merge hook also refused a search that held `gh` and `eval`, which was no merge |
| A screen checked in the cloud; review comments and failing CI; a rebuilt run that has to push; anything after the gate; an install from the marketplace on claude.ai; a rebuilt machine | **not checked** |

Self-hosted cloud environments, and the clouds of Codex, Cursor and Grok, are not covered.

## Details

- **report only** — On agents without `AskUserQuestion`, `review-design` outputs its report and ends instead of asking about each finding. A full run was confirmed on Codex. On Cursor and Grok, the skills were confirmed to be listed and loaded, but not run to the end. These ✅ results are from before `review-design` and `review-pr` gained support for forge's documents, links, real devices and `forge/verify`. The evals (`plugins/forge/evals/BASELINE.md`) have not been re-run since then; only their pattern check has.
- **Full runs** — `/forge:develop` took two Issues of a web application from reading them to the final approval and the look-back. The first (finished on 2026-12-22) used the earlier order, where the PR was opened before the test. The second (finished on 2026-12-24) was a defect: it included `debug`, and the work was tested in a browser before the PR was opened. Neither included a merge, a simulator, an emulator or a real device. Of the new steps, only `retro` is confirmed to work when run on its own (2026-12-24). The `PreToolUse` hook ran and denied a few commands that were not merges; it has not been seen denying a real merge, and the `Stop` hook has not been seen stopping anything. All skills and hooks pass `claude plugin validate --strict`, and the hooks and scripts have `node --test` tests.
- **`finalize`, `watch`** used to be commands, which Codex does not read. They are now skills, so other agents load them in the same way as `review-design`, but whether they work there has not been checked. They use Claude Code features (`/code-review`, `/security-review`), and `/forge:develop` also uses subagents and Claude Code's iOS Simulator tool. None of these has been checked on Codex, Cursor or Grok.
- **Hooks work only on Claude Code.** forge's hooks (`plugins/forge/hooks/hooks.json`) use Claude Code's `Stop` and `PreToolUse` events. The Codex manifest contains `"hooks": {}` so that Codex does not load them, but whether Codex follows this has not been checked. Whether Cursor and Grok read `hooks/hooks.json` has not been checked either. Based on Cursor's documentation, the design document (`docs/forge/specs/2026-12-21-forge-develop-design.md`, chapter 12) notes that its `stop` event only sends a notification and that `beforeShellExecution` may be able to deny a command. Neither has been tried. Where hooks do not run, you can still use the instructions in each skill and the commit status `forge/verify`, plus branch protection if you set it up. These have not been run yet either.
- **`${CLAUDE_PLUGIN_ROOT}` in skills** — `develop`, `finalize`, `verify` and `watch` use this variable for the location of the script they run. They rely on Claude Code replacing it with the real path when it loads `SKILL.md`. If it was not replaced, they tell the agent to find the script itself. The replacement has not been checked in a real session yet.
- **Installing forge on Cursor** — forge is listed after you add the marketplace, but installing it from there has not been checked. A copy of `plugins/forge` in `~/.cursor/plugins/local/` is loaded; a symbolic link is not.
- **Grok and Cursor also load Claude Code's plugins.** Grok loads skills from the marketplaces cloned by Claude Code (`~/.claude/plugins/marketplaces/`) and prefers them to those installed in Grok. The Cursor CLI loads plugins installed in Claude Code (`~/.claude/plugins/cache/`). If you also use Claude Code, use `trywith-dev` there too, so that every agent uses the same forge.
