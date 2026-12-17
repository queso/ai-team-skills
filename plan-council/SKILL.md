---
name: plan-council
description: Plans a change to an existing codebase by having several strong models from different providers each write a full plan, judge each other's plans with the authors hidden, and then picking a base plan and folding in the best parts of the others. Planning only, never edits the repo. Runs inside T3 Code. Use when the user says "plan council", "council this plan", "arena this plan", or asks for several models to plan an architecture change, a feature flow or a UX flow before any code is written.
---

# Plan Council

Several models plan the same change independently. They then judge each other's plans without knowing who wrote what. You, the lead, pick one base plan and fold in the best parts of the others. The target repo is never edited.

**Requires T3 Code.** If `delegate_task` is not among your tools, tell the user this skill needs T3 Code and stop. Do not fall back to a single provider.

T3 tells you when a child finishes. Do not poll a running child.

## Step 1: Resolve the configuration

Read the user's ask and settle each setting below. Then print the result as one short block and go on without asking for confirmation.

| Setting | Values | Default |
| --- | --- | --- |
| Kind | `architecture`, `feature-flow`, `ux-flow` | inferred from the ask |
| Seats | the models that plan | see `references/seats.md` |
| Judging | `full` (every seat judges the others), `quick` (no judge round, you score alone) | `full` |
| Output | `plan`, `issues` (also one issue body per planned issue) | `plan` |
| Scout | on, off | on; off when the user supplies a grounding file or says to skip it |
| Live site | `read-only`, `off` | `read-only`; `off` when the user says not to touch the running site, or the repo has no deployed site |
| Run directory | where all files for this run go | a new directory outside the target repo, `${TMPDIR:-/tmp}/plan-council/<slug>-<timestamp>` |

- Infer the kind from the ask: how the system is divided or what data it holds is `architecture`; behaviour over steps, states and failures is `feature-flow`; what a person sees and does on screen is `ux-flow`. A kind the user names wins.
- Resolve seats as `references/seats.md` describes. Call `orchestrator_capabilities` once, check every seat against it, and drop any seat that is missing or rejected. Report each dropped seat. Never substitute another model unless the user asks. With fewer than two seats left, stop and say why.
- "Quick council" means `quick`. File issues on GitHub only when the user asks for that in so many words.
- Create the run directory. Never write inside the target repo.
- If the target repo is on a linked machine, you pass `target.environmentId` and `target.projectId` and the run uses shared-checkout mode (Step 4). Create the run directory on that machine. The repo must be its own T3 project on that machine. If it is only a folder inside a larger project, create the project with `t3_project_create` and the same `environmentId`. If the checkout is clean and behind its upstream, fast-forward it, and report that to the user.

## Step 2: Scout

Skip when the user supplied a grounding file. Use it as `grounding.md` in the run directory.

Otherwise start cheap scouts in parallel with the harness's native subagent tool, on a small fast model (Haiku or Sonnet), one per finding or per area of the ask. Each maps the starting point: files and functions involved, current behaviour, callers, tests that cover it, related open issues and pull requests. Facts with `file:line` only. No proposals, no opinions. Merge all scout output into one `grounding.md`. Scouts follow the Live site setting.

## Step 3: Frame

Write the task statement: what the change must achieve, its constraints, and the kind. Then write a rubric of 3 to 6 criteria that can each be graded from a plan. Hold the rubric in your own notes. Candidates and judges never see it. Write it to `rubric.md` only after all candidate plans are in.

## Step 4: Candidates

Start one candidate per seat in one message, each with `delegate_task`:

- `target`: the seat's `providerInstanceId`, `model` and `options`
- `isolation`: `"worktree"`, or omitted in shared-checkout mode
- `mode`: `"async"`
- `role`: `"design"`
- `title`: `plan-council candidate`
- `task`: `references/candidate-brief.md` filled in

A child has no parent history and no read-only mode, so the brief carries everything and says to change no file in the repo. Paste the kind's template from `references/` into the brief. The child writes its plan to `.plan-council/plan.md` in its own worktree and replies with that file's absolute path. Fill `{{LIVE_SITE_RULE}}` from the Live site setting, in the candidate brief and in the judge brief. A child's worktree holds the parent's last commit, not uncommitted edits. If the plan depends on uncommitted work, put that diff in `grounding.md` and tell the user.

**Shared-checkout mode.** `delegate_task` refuses `isolation: "worktree"` when the target is a linked machine. There, omit `isolation`. Every child works in the one checkout, so each writes only to its own folder in the run directory: `<run-dir>/cand-<n>/plan.md`. Assign n in shuffled order, so the number does not follow seat order. Use the shared-checkout wording in the brief. Separation between seats then rests on an instruction, not on separate checkouts. Say so in `synthesis.md`.

When a child replies `UNREADABLE: <path>`, start that seat again with the file's content pasted into its task. A seat that fails or returns no plan drops out. Continue if two or more seats remain, and record the dropout.

## Step 5: Blind the plans

Do not open any candidate's plan file yourself before this step: you know which seat wrote each path. Do not list, count or measure the plan files before the script has run. Pass the paths straight to the script. In shared-checkout mode, run the script on the machine that holds the run directory.

Run `node <skill-dir>/scripts/blind.mjs <run-dir> <seat>=<plan-path> ...` with one pair per seat that returned a plan, where `<skill-dir>` is the directory that holds this file. Seat names are short and filename-safe, such as the model id. The script writes `A.md`, `B.md` and so on in shuffled order, one `packet-<seat>.md` per seat holding the other seats' plans, and `key.json`. Add `--seed <n>` only to make a run repeatable.

Do not open `key.json`. The script warns when a line near the top of a plan contains a model or provider name, or when any line of a plan names a candidate folder (`cand-<n>`) or `.plan-council/`. Read that one line in the lettered file. If it identifies the author, remove it from the lettered file and from every packet before anyone reads them. If the word is part of the plan's subject, leave it. Remove a line that names the plan's own folder. The candidate brief already forbids self-identification, and the script never edits plan text itself. A second round needs a new run directory.

## Step 6: Cross-judge

Skip when judging is `quick`. Say in the synthesis note that you scored alone.

Start one judge per surviving seat in one message, on the same target as that seat's candidate, with `isolation: "worktree"`, `mode: "async"`, `role: "review"` and `references/judge-brief.md` filled in. In shared-checkout mode omit `isolation`, and each judge writes `<run-dir>/judge-<n>/review.md`, with n shuffled as for candidates. Each judge gets its own `packet-<seat>.md` and nothing else from the run.

An objection counts only when it is shown against the current code: a `file:line` that contradicts the plan, or the output of a command run in the judge's own worktree. Check each objection yourself by opening the cited line or rerunning the command. Drop any objection without that evidence or that fails the check. Count the drops per judge. An objection raised against a plan that is not the base still gets checked, because it may apply to the base as well.

## Step 7: Pick and graft

1. Read every lettered plan end to end. Do not skim a plan because a judge ranked it low.
2. Score each plan against the rubric, criterion by criterion, with one sentence of evidence for each. Write the scores to `scores.md` before you open `key.json`.
3. Compare your scores with the judges' verdicts and their held objections. With two seats each judge read one plan and there is no ranking to compare against. Say so in the synthesis note.
4. Pick the base a maintainer can extend most easily. Prefer the cleaner boundary and the smaller surface when two are close.
5. Fold in one or two parts from each other plan by hand, so the result reads as one design. Do not paste sections together.
6. If the plans diverge so far that no base fits, the framing was wrong. Reframe, then rerun Steps 4 to 7 in a new run directory. Do not average. If they converge, say so and use the shared shape without grafts.
7. Only now open `key.json` and name the authors. You may share a vendor with one seat. If your pick favours that seat, say so in the note.

## Step 8: Output

Write to the run directory and show in the reply:

- `plan.md`: the final plan in the kind's template from `references/`.
- `synthesis.md`: the base and why; each graft with its source seat; the objections that held; dropped objections per judge; what was rejected; seats that dropped out; where your pick differed from the judges; and whether judging was `quick`; faults in this run (dropped isolation, any break in your own blinding, any seat that went outside its allowed sources).
- With output `issues`, also `issues/NN-<slug>.md`, one body per planned issue, each with its own done-when.

Stop there. Do not implement the plan.

## Sources

Phase structure is adapted from the `arena` skill in t3-pstack (MIT, copyright Lauren Tan, Michael Denyer and Christian Bager Bach Houmann), itself ported from pstack. The rule that an objection counts only when shown against the real code comes from the `interrogate` skill in pstack, and the one-model-per-provider panel from the `council` skill in tstack. The full notice is in `NOTICE.md` at the root of the source repository.
