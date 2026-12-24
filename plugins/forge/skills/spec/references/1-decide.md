# Steps 1 to 4: settle what to build

## 1.1 What is written, and where (Step 1)

What a design consists of, and where it is kept, differs from repository to repository. Never assume Figma, a wiki
or a folder: find out, and let the person decide.

1. Read `CLAUDE.md` and what it names about design documents, screens, wording and the glossary; `README*`, `docs/`; and
   the documents those point at, also outside the repository (a design guide on the wiki). Then look at what the
   neighbouring features have: which documents, in which place, linked from which Issues.
2. Look for the tools before you say there is none: connectors for Figma, Outline or another wiki, some of them listed
   by name only.
3. Fill this table in `notes.md`, one row for each output this work needs. Leave out what it does not need (no screen
   changes: no screens).

   | Output | Place | Defined by | Rules and template | Tool in this session |
   |---|---|---|---|---|
   | for example screens, behaviour, a flow, a table of rights | a service and the page or file; a folder of the repository | the rule (`path`, heading), `seen in <feature>`, or `not found` | | |

4. **Settle the outputs and the places** before anything else is asked:
   - **A rule of the repository names both**: use them. Say in one or two lines what will be written where, and by
     which rule, and go on; the person can still change it.
   - **Only habit shows it, or part is missing**: show the table as a proposal and ask, "These outputs, in these
     places?", with what you saw that speaks for each. The person can drop an output, add one, or name another place.
   - **Nothing shows it**: propose the least that fits the work, with two or three places that this session can
     write to (files in the repository always work), and ask.
   - Two rules disagree: show both and ask.

   The person's answer wins over a rule and over habit, for this work. Write it into `notes.md` with `person` under Defined
   by. When no rule defined it, offer once to add it to the repository's `CLAUDE.md`, so that it is not asked again;
   on a yes it becomes one of the places of 2.1 in `2-write.md`.
5. No tool for a place, or no access: say it now. The draft can still be written, for the person to put in place, or
   they choose another place.

## 1.2 What exists (Step 2)

1. The document of this feature, if there is one, and of the features next to it. Two documents for one feature
   is what to avoid: an existing one is updated.
2. The screens where they are drawn, if they are (Figma: every page by name, the frames of this feature in full, the
   shared components).
3. The screens and the code today: the states that are handled, the limits, the messages, the rights. What the
   code does and no document says is worth showing to the person.
4. An Issue or a link that was given: all of it, with its comments. What does not open is told to the person now,
   with the reason.

5. **What a change affects.** Search each place for the old wording, value or screen name, and list what depends on it:
   other documents, screens that use the same component, the API definition and the schema, the code and its tests, and open
   Issues and PRs that build on it. Each one: has to change, may have to, or only mentions it.

Tell the person in a few lines what exists today, what the request would touch, and what surprised you.

## 1.3 The purpose, then the way (Step 3)

1. Who has which problem, and what they can do afterwards. Not known: ask that first, as an open question with
   no answers to pick from. Then what is out of scope.
2. When there is more than one sensible way, show two or three with a picture each: what each does, what it costs,
   how close it is to what the product does already. One is recommended. One sensible way only: say why.
3. It is several features: say so, agree on the order, and take one.

**From an Issue that asks for a design**: its text and comments say the purpose; do not ask it again. List its open points, add
those you found, show the list with the most far-reaching first, and take them one by one. A point the comments already
settled: say by whom and where, and go on.

**A change to an existing document**: ask why, unless they said so. Show what it says today, what the code does today, and the
change. Leave the rest of the document alone; what else looks wrong is named, not changed.

## 1.4 The details (Step 3)

Go through every screen, by state, action and right, and list what is not settled. Take the list of states from
"The states to count" in section 2.3 of `trace/references/2-table.md` (the `trace` folder next to this skill's): it is what the Issue will be
checked against later. For each screen also:

- where it is opened from and where each action leads;
- the exact text: labels, buttons, messages, the empty state;
- each input: required or not, format, limit, and what is shown when it is wrong;
- what is kept when the person leaves and comes back; what others see, and when;
- each size or app the product supports.

Beside the screens: rules with numbers and units, what happens when the same thing is done twice or by two
people, notices and mails that go out, data that already exists.

**Do not ask all of it.** What the product already does the same way everywhere, and what a rule document fixes, is
your proposal: put it in the draft, and note in `notes.md` that it is one. Ask what changes what gets built and has no such answer,
the most far-reaching first. After each part, say it back in a few lines with a picture and ask what is wrong.

**Documenting what exists**: the code and the running screen are the source; ask only about what looks unintended.
Do not improve it on the way: what should change is an open point.

## 1.5 The draft (Step 4)

Go back to the table of 1.1 first: an output or a place that 1.2 to 1.4 added, dropped or changed is settled with the person in
the same way. Then one draft for each output. The proposals and the open points are kept in `notes.md`, not in the drafts; an open
point goes into a document only where its rules ask for that. The two usual drafts are:

1. `<dir>/document.md`: the text as it will stand in the document, by the template and rules of 1.1. Decisions, not
   the way to them, unless the rules ask for it. For an existing document: only the parts that change, each with
   the text before and after.
2. `<dir>/screens.md`: for each screen and state a small text drawing, the components used (by the names of the
   shared library), the exact text, and whether the frame is new or changed (its page and name); for a changed one, today's
   screen beside it.
3. Started from an Issue that asks for a design: save its body as it is now to `<dir>/issue-before.md`, and the changed one to
   `<dir>/issue.md`.
4. **Check**, and fix or ask:
   - every screen has every state of 1.4, or a line that says why not;
   - every label and message is the same in all drafts, and uses the words of the glossary;
   - every component exists in the shared library or the code, or is named as new with the reason;
   - every limit has a number and a message; every action has a result and a failure;
   - nothing contradicts another document that you read. The API definition, the schema or the glossary would have to
     change: list it;
   - `notes.md` has every proposal of yours and every open point, and every place of 1.2 that has to change is either among
     the places to write or named as left for later.

## 1.6 The screens as a draft in the design file (Step 4)

A text drawing settles what is on a screen, not how it looks. When the screens are kept in Figma, and the person has agreed to
the text drawings, show them there before the approval.

**Skip it** when only wording or one small part changes, when the screens are kept elsewhere, or when the person does not want
it. Say that you skip it and why.

1. **Ask once**: "May I draw a draft here?", with the file, the page and the place, and that today's screens stay untouched. The
   yes covers this area only. No: go on with the text drawings.
2. Follow what 2.2 of `2-write.md` says about loading the tool's instructions, shared components, names, one frame for each
   state, and looking at every node.
3. Make one section beside the screen, outside the bounds of everything on the page, named so that anybody sees that it is not
   settled ("Draft, to be confirmed: <subject>", in the language of the file). Everything you draw goes into it. Look for it by
   name first: after a break it may be there. Note its ID and those of its frames in `notes.md`.
4. **Never touch the original.** For a changed screen, draw on a copy that is detached from the screen's component; the
   shared parts inside stay instances. A shared component that would change is copied into the section and changed there. Put
   today's screen next to the draft, as a picture or an unchanged instance.
5. Show the person the link and a screenshot of each state, say what differs from today, and ask what to change. Change it in the
   section, look again, show again. Carry every change of text or parts back into `screens.md` and `document.md`.

The draft is not the approval: that comes in Step 5, for the real places.
