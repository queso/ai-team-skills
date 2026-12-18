# Output template: goal

With output `goal`, the final plan is also written as `goal.md`: the body of one GitHub issue that goal-flow (queso/theaiteam-flows) can run. A person files it and labels it `goal`. An orchestrator then holds the goal, files its own child issues, has each one built and merges them into a goal branch until the Done when is met.

The orchestrator and its builders see the issue body and the repo. They never see the run directory, `plan.md` or `synthesis.md`. Anything they must follow has to be in `goal.md`.

## Format goal-flow reads

`goal.md` has exactly these three `##` sections, in this order, and nothing before, between or after them:

```markdown
## Goal

## Done when

## Rules
```

- The headings are spelled exactly `Goal`, `Done when` and `Rules`. A missing `Goal` or `Done when` stops the goal.
- Inside a section, use `###` or lower. Another `##` heading ends the section.
- Close every code fence. An unclosed fence stops the goal.
- No title line: the issue title is separate. Write a title of at most 70 characters on the first line of your reply, not in the file.
- Do not add `Plan`, `Children`, `Questions for the owner` or `Log` sections, or any HTML comment. Those are the flow's half and it writes them.
- The whole body is sent to the orchestrator on every tick. Keep it under 15,000 characters: GitHub caps an issue body at 65,536 characters and the flow's own half below yours can take 50,000. Cut background and history, never a decision.

## What goes in each section

**Goal.** What is built and why, for a reader who knows nothing but this issue. Then the design the council settled, under `### Design`: the parts, the boundary between them and the data each holds, named with the real files and functions in the repo (`file:line`) where the work starts. This is the plan's first sections, shortened.

**Done when.** A list of checks for the whole goal, each a command someone can run or a behaviour someone can observe. Take them from the plan's test plan and from the done-when of each planned issue, merged so that no check names a single child. The orchestrator declares the goal done against this list and nothing else.

**Rules.** What the orchestrator and builders must not reopen or break. Rules outrank everything else the orchestrator is told. Use these subsections, leaving out any that would be empty:

- `### Constraints`: what must not change, and limits on dependencies, languages and scope.
- `### Frames needed`: when any piece changes how a screen is laid out. A table of frame name, the piece it is for, the screen it changes (the route a shopper or user would visit, not a file), the states the frame has to show, and the numbers of the decisions in this goal that the frame has to follow. Give numbers only and do not restate a decision in the table. Check each decision against each frame; write "none" when no decision applies. Say that a layout piece is not released until its frame is on the issue, that builders do not draw frames, and that every other piece starts without waiting. Do not name a file, folder or format for frames: how frames reach the issue is not the goal's to decide. Take every UI or design rule from what the repository documents, and point to those documents by path. Do not restate their rules and do not add sizes or rules of your own. If it documents no UI rules, add none.
- `### Decisions made by the council`: every open question from the plan, decided, as a numbered list so other sections can cite an item by number. For each: the question, the options, the choice and the reason. A goal runs without its owner, so leave no question open. When a choice is the owner's to overrule, say so in that item.
- `### Rejected`: each rejected alternative in one line with its reason, so that it is not proposed again.
- `### Order of work`: the plan's split into issues as a suggested order, one line per piece with what it depends on. The orchestrator files the child issues itself. Do not write issue bodies. Mark each piece that needs a frame with the frame's name.
- `### At merge time`: what the owner has to do or check before or after merging. Nothing here blocks the build: a step only the owner can take (a credential, a setting in an admin screen, an install) is never a prerequisite. Open the section with a line telling the orchestrator to copy the list into the final pull request's description. A credential the work needs goes here: the rule says to build against a stub that reads the real value from configuration, and names the value. A `.github/workflows/` file goes here too, with its full contents, because a builder's token cannot push one.

## Before you finish

- Write `plan.md` first and write `goal.md` from it, not from memory of the plans or the reviews.
- Walk `plan.md` from top to bottom: every issue, and every change described outside the issue list (events, measurement, copy, error handling). Each one is in `goal.md`, or is named in the reply as left out with the reason. The orchestrator never sees `plan.md`, so anything dropped without a word is never built.
- Every held objection from `tally.md` is either fixed in the design or stated under Constraints.
- Nothing in `goal.md` points to a file in the run directory.
- Every Done when item can be checked on the goal branch without the owner.
