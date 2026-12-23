# Steps 1 to 4: what exists, and what is missing

## 1.1 The repository's rules (Step 1)

1. Which repository, and can everybody read it:

   ```bash
   gh repo view --json nameWithOwner,visibility,defaultBranchRef
   ```

2. Read the Issue templates (`.github/ISSUE_TEMPLATE/`, `.github/ISSUE_TEMPLATE.md`, `docs/`; none here: the
   `.github` repository of the same owner), `config.yml` beside them, `CLAUDE.md` and what it names about Issues,
   the contribution guide and the glossary. The comments inside a template are its rules and are taken out of the
   final text. Its front matter is not part of the body: `type`, `labels` and the title prefix are values to set;
   leave `assignees` out.
3. The rules decide the form, not this file. Look also for what they say about parents and children, milestones, and
   about Issues for documents only.

## 1.2 What exists on the subject (Step 2)

1. **The words.** The subject as the person said it, the names the glossary, the code and the screens use for it, and its
   parts (for "menu": the menu, its groups, its options). A subject that means several things here: ask which.
2. **The titles.** Get all of them and read through those that fit, instead of trusting a search. Make `<dir>`, write the list to
   a file, put the words into another file, one on each line, and look for them with the Grep tool or `rg -i -F -f`. Reached the limit: raise it.

   ```bash
   gh issue list -R '<owner>/<repo>' --state all --limit 3000 --json number,title,state,labels,milestone,url --jq '.[] | [.number,.state,.title] | @tsv' > '<dir>/titles.tsv'
   ```

3. **The text.** One argument for each word: words inside one argument are searched as an exact phrase. Search each name of
   the subject by itself too, and leave out the word that joins branches (a guard of forge reads it as a command).

   ```bash
   gh search issues '<word>' '<word>' --repo '<owner>/<repo>' --include-prs --limit 100 --json number,title,state,url,isPullRequest
   ```

4. **Open PRs**, because the ones that only mention an Issue are not in its data. Look at titles, branches and files:

   ```bash
   gh pr list -R '<owner>/<repo>' --state open --limit 200 --json number,title,headRefName,files
   ```

5. Read the ones that fit: purpose, scope, criteria, comments, parent, children, what they wait for (also when only the text
   says so), and the PRs that close them
   (`gh issue view <n> --json title,body,comments,state,parent,subIssues,blockedBy,closedByPullRequestsReferences`). More
   than about fifteen: read the parents and the open ones in full, the others by title and scope, and say so.

## 1.3 The picture (Step 3)

1. **The code first**: it settles most rows. Read the default branch as it is on the remote (`git fetch`, then `git show` and
   `git grep` on `origin/<default branch>`), not the branch you happen to be on, and note the commit. For each part look
   for its route or entry, and where its screen takes its data from: sample data, or a call that nothing answers, is not done.
2. Then the design: the overview of each document that the rules, the Issues or the person name. Open single frames and
   sections only where a part stays unclear. What was given does not open: tell the person now.
3. Put together what the subject consists of, one row for each thing a user can do or that has to exist. Write it to
   `<dir>/map.md`:

   | Part | Design | Code today | Issue or PR | State |
   |---|---|---|---|---|

   State is `done` (in the code, seen by you), `partly` (say what is there and what is not), `in progress` (an open PR),
   `planned` (an open Issue), `missing` (designed, in no open Issue and not in the code) or `not designed`; two may hold at
   once. A closed Issue does not prove `done`.
4. Show it to the person: a short table or tree, the Issues with number, title and state, and in one or two sentences what
   is covered and what is not. Say what you searched. Two Issues for the same thing, or an Issue that the code or
   the design has overtaken: name them.

For a defect: does a source ask for what happens now? Then it is a change of the specification: say so and ask which
they want. Finding the cause is `/forge:debug`'s work; write what was observed, and `unknown` for what nobody knows.

## 1.4 Use, complete or create (Step 4)

| What the picture shows | Propose |
|---|---|
| open Issues cover it | use them: which one first and why. Nothing is created |
| an Issue covers it, but it lacks scope, criteria or links, or is out of date | complete that Issue |
| an open Issue is too large to be built as one | divide it; it becomes the parent |
| part of it is `missing`, or `partly` there with no open Issue for the rest | new Issues for the missing part only, beside the existing ones or under their parent |
| no Issue at all | new Issues, divided as in 2.1 |
| `not designed`, and it is more than a detail | `/forge:spec` first. On the person's word, an Issue with an open point |
| everything is `done` | say so, and ask what they had in mind |

Several rows may hold at once. Ask one question: what to do, with the recommended answer first. A subject with much missing:
ask which part they want now. Do not fill the repository with Issues for everything that could be built.
