---
name: address-pr-feedback
description: Address pull request feedback with TDD fixes, evidence, replies and thread resolution. Process existing feedback first, then use T3 Code PR events for pending checks or reviews. Supports one pass with --once or outside T3.
---

# Address PR Feedback

Handle existing feedback **without confirmation prompts**. Categorize it, test and push fixes, then reply and resolve. In T3 Code, resume the same run on PR events while checks or reviews are outstanding. A wake never authorizes approval, merge, auto-merge or a change to review policy.

## Arguments

- A PR number or URL. Optional. Falls back to the current branch's PR.
- `--once`: handle the current snapshot once, summarize and stop, even with zero items. Never start a watch.
- `--create-issues`: open a GitHub issue for each New Issue item. Off by default because issue creation is visible to the whole repo and is not reversible by this skill.

## Step 1: Identify the Pull Request

Choose reads, writes and waiting independently from the tools available in this session. Prefer T3 for each supported operation. For missing operations use authenticated `gh` where permitted, following `references/gh-api-examples.md`.

| Capability | T3 tool | If unavailable |
|---|---|---|
| Live PR and feedback | `pull_request_read` | `gh pr view` and paginated `gh api` |
| Review decision | `pull_request_list` | `gh pr view` |
| Requested reviewers | None | `gh pr view --json reviewRequests` |
| Replies and resolution | `pull_request_respond` | `gh api` |
| Watch lifecycle | `list_thread_pull_requests`, `watch_pull_request`, `unwatch_pull_request` | Single pass |

**Hybrid example.** With only T3 link and watch tools, use `gh` for reads and writes and T3 for linking and waiting. Never wait via `gh`. Only `--once` or lack of watch support selects single-pass mode. In that mode summarize remaining work and give the manual rerun command `/address-pr-feedback <PR-URL> --once`. If essential reads or writes are unavailable, report the gap and hand back. Never switch tools to retry an uncertain write.

On a fresh invocation, prefer the supplied URL (keep its host and repository), then a number in this repo, then the current branch's PR. Ask for a number or URL only if necessary. Use `pull_request_read` with `repository` and `number` (omit both for branch discovery) or the selected fallback. Verify the returned identity. When available, call `link_pull_request({url})` on takeover and immediately after each push.

On a **wake**, restore the Step 2e ledger from this thread first. Match the event to the active run's exact PR URL. Ignore unrelated events. Ignore late wakes for a finished run too, unless a watch this run did not start is still on: then tell the user what arrived and do nothing else. Never start another run from a wake. For a matching wake, even one about an old SHA, refresh the live PR and Step 2. Check this thread's watch status before writing. If the watch is gone, hand back, unless the wake message says T3 itself stopped it (Step 7b). If context is missing, reconstruct from this thread and the PR or hand back with the uncertainty. Never replay from an empty ledger.

Record the URL, repository, number, head branch and `headSha`, author and operator (posting account). Use the authenticated identity for the actual posting tool. GitHub CLI's `gh api user --jq .login` applies only to its own account. If T3 does not show its posting account, take the author of your first T3 reply on readback. Check for closure and Step 7 exits before acting.

Before editing, check out the correct head branch from a clean working tree and verify the live SHA. Fetch and fast-forward safely if behind. Stop on unrelated changes, divergence or an unverifiable target. On **any new head**, discard stale checks, review conclusions and planned actions, retain the ledger and reassess outstanding points against the new code. Never assume a push alone causes a wake.

## Step 2: Fetch Review Comments and Current Status

### 2a. Read a complete snapshot

On initial read and every wake use the selected tools. With `pull_request_read`, request `include: ["checks", "threads", "comments"]` and `includeResolved: true`. Follow `conversation.nextCursor` with `cursor`. Check `truncated`, `moreComments` and `unresolvedThreadsTruncated`. A partial count cannot establish that threads are clear. Verify all pages belong to the same open PR and head.

### 2b. Reconcile feedback

Collect inline threads (ID, resolution, outdated flag, file and line), conversation comments and submitted review summaries, including body-only `CHANGES_REQUESTED` reviews. Keep IDs, authors, bodies, timestamps and review states. Match the flat `conversation.comments` records to thread context without counting the same comment twice. Nested comments may lack IDs. Check outdated findings against live code. If history or identity remains ambiguous, stop and report the gap.

### 2c. Reconcile checks and reviews

Read `checkRuns` for this head, including `required`, `status` and `placeholder`, and check `checks.incomplete`. Distinguish pending required checks from optional checks, failures and missing data. For the current repo, match the exact URL in paginated `pull_request_list` for `reviewDecision` when needed. Compare it with submitted reviews, requested reviewers, active review bots and unresolved threads. T3 does not return requested reviewers. If `gh` cannot read them either, report them as unknown and do not wait for them. Preserve the project's review requirements. A prior approval, passing checks or an empty conversation alone cannot establish that a new head has been reviewed.

### 2d. Filter out noise

Honor a request to stop auto-replying before filtering. Skip comments that are:

- **From the PR author or the operator**: self-comments and this skill's own replies
- **CI/infrastructure bots**: `dependabot`, `codecov`, `netlify`, `vercel`, and similar bots that do not review code. **Keep** comments from code review bots like `coderabbitai`, `github-actions`, `pr-agent`, `codeclimate`, `sonarcloud`. Those are categorized like any other reviewer
- **Non-substantive**: fewer than 10 characters after stripping whitespace and emoji, or only a confirmation or thanks
- **Already resolved**: inline threads whose `isResolved` is true, unless someone other than the PR author or operator commented after the operator's last reply in it. Decide this from the thread on every run, not from the ledger. Skip a resolved thread the operator never replied in. An edit the ledger shows as new (Step 2e) is never skipped here

Group reply chains together. If a comment has `in_reply_to_id`, attach it to the parent thread rather than treating it as separate feedback.

### 2e. Keep a ledger

Keep one compact ledger in the conversation across turns. Checkpoint it before yielding and after each write. Keep it out of the PR and source tree.

- PR URL, head SHA, flags, active/finished status, watch ownership, pending checks/reviews and any unfinished work
- `seen_ids` keyed by source and ID, including ignored items and own replies. Track pending versus handled items, a one-line summary of each comment's text, resolved thread IDs, reply links, issue URLs and commit SHAs. An edit that changes what a comment asks for makes it new feedback
- `passes` completed, next item number and category totals
- `decisions`: one entry per point the skill declined (Won't Fix), deferred (New Issue), proved, or changed its mind on. Each entry holds the item number, reviewer, `path:line` (or "conversation"), a one-line statement of the reviewer's claim in your own words, the category, the reason, any evidence (test name and commit, code comment location and commit, or manual check), the thread URL, and how many times the point has been raised

Process every existing actionable item before watching. Compare each full snapshot with the previous ledger, including replies in resolved threads. Resume unfinished steps only. Check the live thread, prior operator replies, issues and commits before repeating any side effect, including on manual reruns. If a write may have succeeded and cannot be verified, stop and report it. A duplicate delivery, own reply or status change never counts as a raise or a pass.

**Fresh run on a PR the operator already answered.** Rebuild the ledger from those replies before categorizing. Mark each answered point as handled. For each point a reply declined, deferred or proved, add a `decisions` entry with its reason, evidence and thread URL. Set its raise count to the number of reviewer comments making that point that the operator has answered. A later reviewer comment on it is the next raise.

On later passes, match each new comment against `decisions` before categorizing it. Match on substance: the same file or symbol and the same claim, whatever the wording, comment ID, or thread. Review bots such as Nitpick and CodeRabbit re-review after every push and often post a declined point again as a brand-new comment. A match is a re-raise and goes through the re-raise rules in Step 3, not fresh categorization. Increment the entry's raise count.

Log the count: "Pass N: found **X** actionable review comments (Y inline, Z conversation-level)."

If there are no actionable items, go straight to Step 7 without incrementing `passes`.

## Step 3: Categorize Each Comment

Assign one of three categories to each comment or thread. Do this without asking the user. Print the table so the decision is visible in the transcript.

### Will Fix

The feedback is valid, actionable, and within the scope of this PR:

- Points out a bug, missing edge case, or incorrect behavior
- Requests a reasonable improvement to code this PR touches
- Identifies a missing or inadequate test
- Flags a security or performance concern in changed code

### Won't Fix

The feedback is not worth acting on:

- Style preference that contradicts the project's established conventions
- Suggestion that would significantly expand PR scope without clear benefit
- Based on a misunderstanding of the code or requirements
- Already addressed in a different part of the code (explain where)

### New Issue

The feedback is valid but out of scope for this PR:

- Identifies a real problem in code this PR did not change
- Suggests a feature enhancement beyond the PR's intent
- Points out tech debt that predates this PR
- Requests a refactor that would touch many files beyond the diff

### Tie-break rules

Because no one confirms these decisions, apply these rules when a comment could go either way:

- If the fix is small, local to files this PR already changes, and does not alter public behavior beyond what the reviewer asked for, choose **Will Fix** over Won't Fix.
- If the point is valid but the change would touch files outside the diff, choose **New Issue** over Won't Fix.
- Choose **Won't Fix** only when you can state a concrete reason a maintainer would accept: a project convention with a file to cite, a factual misreading you can point at in the code, or an existing implementation elsewhere.
- A reviewer replying inside a thread the skill already answered is new feedback. If they say a fix is incomplete, treat it as a new Will Fix item. Pushback on a Won't Fix follows the re-raise rules below.

Record every Won't Fix and New Issue in `decisions`. New Issue is the deferred category; there is no separate Deferred entry. The re-raise rules below update these entries when a point is proved or reversed.

### Re-raised points

A re-raise is a point already in `decisions` coming back, either as a reply in its thread or as a new comment that matches it (Step 2e). Re-raises never stop the run. Handle them by raise count:

**Second raise: prove it.**

1. Re-read the code and the new comment. If the reviewer brings an argument you had not considered, or on a second look they are right, change the decision to Will Fix and fix it in this pass. Record the change in `decisions` with the reason.
2. Otherwise, settle the point with evidence a reviewer can check, in this order of preference:
   - **A test.** Write a test that runs the scenario the reviewer describes and asserts the behavior you claimed. Run it against the current code with no source change, and commit nothing until you have the result. If it passes, commit it with this pass. If it fails, the reviewer was right: do not commit it as evidence. Change the decision to Will Fix and use that failing test as the first step of the normal TDD loop.
   - **A code comment.** When the point is about design intent, a convention, or something a test cannot observe, add a short comment at the code site saying why it is written this way. Commit it with this pass.
   - **A manual check.** When neither fits (UI behavior, an external service, timing or performance), run the check yourself and post the exact commands and trimmed output in the reply.
3. Reply in the thread with the evidence: the test name and commit, the comment location and commit, or the manual-check output. Resolve the thread and continue.

**Third and later raises with no new argument:** reply with one line that links the evidence reply, resolve the thread, and continue. Do not write more evidence and do not re-argue. A new argument at any raise count goes back to step 1 of the second-raise rules.

### Print the categorization

| # | Comment (truncated) | Author | Category | Rationale |
|---|---------------------|--------|----------|-----------|
| 1 | "This should handle null..." | reviewer1 | Will Fix | Valid edge case in changed code |
| 2 | "Consider using a factory..." | reviewer2 | New Issue | Refactor beyond PR scope |
| 3 | "I'd prefer const here..." | reviewer3 | Won't Fix | Project uses let per convention |

Number items continuously across passes so a reply can be traced back to a row in the transcript.

## Step 4: Execute Fixes (TDD Style)

Use **SDET subagents** where supported. If delegation is unavailable or disallowed, follow the same workflow yourself. See `references/sdet-agent.md` for the full agent prompt.

Evidence items from the re-raise rules (a proving test or an explanatory code comment) go to the same agents as **evidence assignments**, grouped by file with the Will Fix items. Manual checks you run yourself.

If there are no Will Fix items and no evidence assignments in this pass, skip to Step 6.

### 4a. Detect the test framework (once per run)

Check the project for its test setup and cache the result for every pass:

- Read `package.json` for test scripts and dependencies (`jest`, `vitest`, `bun:test`, `mocha`, `pytest`, `rspec`, etc.)
- Look for config files (`jest.config.*`, `vitest.config.*`, `pytest.ini`, `.rspec`, etc.)
- Examine existing test files for import patterns and naming conventions
- Determine the test run command (e.g., `bun test`, `npm test`, `pytest`)

### 4b. Group fixes for parallelization

Analyze the Will Fix items and group them by file independence:

- **Independent fixes** touch different files. These can run in parallel.
- **Dependent fixes** touch the same file, or need coordinated changes across files (renames, shared interfaces, lockfiles, shared config). These run sequentially inside one agent.

| Group | Fixes | Why |
|-------|-------|-----|
| Agent 1 | #1, #2 | Both touch `parser.ts`, run sequentially within one agent |
| Agent 2 | #3 | Independent, `api.ts` |
| Agent 3 | #4 | Independent, `validator.ts` |

### 4c. Spawn SDET subagents

When delegating, use the host’s supported agents (general-purpose Sonnet in Claude Code). Run independent groups in parallel. Keep all PR writes and watch management with the parent.

Each agent prompt must include:

1. The SDET role and workflow from `references/sdet-agent.md`
2. The test framework details from step 4a
3. The specific Will Fix item(s) assigned to this agent: reviewer's comment body, file path and line, and the diff hunk if available
4. Instructions to follow the TDD loop: write failing test, implement fix, verify, run full suite
5. For evidence assignments: the reviewer's claim, the behavior the skill says is correct, and which kind of evidence to produce (proving test or code comment), following the evidence section of `references/sdet-agent.md`

### 4d. Collect results

Each agent reports which comments it addressed, files changed, tests added or modified, whether the suite passes, and any issues. If an agent reports a failing suite, spawn one more SDET agent to resolve it.

### 4e. Final test suite run

After all agents complete, run the full test suite once more to catch cross-agent conflicts. If it fails, spawn one SDET agent to fix the conflicts. If the suite still fails after that, do not commit. Stop the run and report the failure to the user (see Step 7).

## Step 5: Commit and Push

### 5a. Stage changes

Stage only files modified by the fixes with `git add <specific-files>`. Do not use `git add -A` or `git add .`.

### 5b. Commit

```
Address PR #<number> review feedback (pass <N>)

- Fix: <brief description of fix 1>
- Fix: <brief description of fix 2>
- Test: <brief description of tests added/updated>
- Evidence: <proving test or code comment for a re-raised point>

Addresses review comments from <reviewer1>, <reviewer2>.
```

Record the commit for this pass. Cite the actual pushed SHA after any rebase.

### 5c. Push

Verify the PR is still open and the target branch is correct before `git push`. If the remote advanced, fetch and rebase once. On conflict abort the rebase, stop and report. Otherwise reassess the changes on the new base and rerun tests before retrying. Never force push. Link the pushed PR immediately in T3, then verify the live head against the pushed commit and refresh Step 2. Carry newly arrived feedback forward to Step 7.

## Step 6: Reply and Resolve

Before writing, verify the open PR, expected head and current thread. Honor stop requests immediately. If the target changed, reconcile before acting. Reply to each categorized point in the same pass, without a draft review.

### 6a. New Issue handling

Only with `--create-issues`, create a GitHub issue for each New Issue point before replying. Reuse any recorded issue. Use `create_issue` when the tracker targets this GitHub repo, or the GitHub fallback in the reference. Otherwise explain the deferral and list suggested issue titles in the final summary.

### 6b. Reply wording

Keep replies short, specific, and free of hedging. One to three sentences. Name what changed, or why nothing changed.

**Will Fix**: cite the commit and say what changed.

```
Fixed in <short-sha>. Added a null check on the input parameter and a test for the empty-input case.
```

**Won't Fix**: give the concrete reason from the tie-break rules.

```
Keeping the current approach. The project uses `let` for variables reassigned in this pattern, see CONTRIBUTING.md under "Variable declarations".
```

**New Issue**: reference the created issue, or explain the deferral.

```
Agreed, and this predates the PR. Split into #89.
```

```
Valid point, but out of scope here. The factory pattern would touch several modules this PR does not change. Suggest a follow-up.
```

**Re-raise, second time**: lead with the evidence, not the earlier argument.

```
Added `parses empty input without throwing` in <short-sha>. It runs the case you describe against the current code and passes, so I'm keeping this as is.
```

```
Ran it by hand against <short-sha>:

    $ bun run cli import --file empty.csv
    Imported 0 rows

No exception. Keeping the current handling.
```

**Re-raise, third time or later**: one line pointing at the evidence.

```
Covered by the test in <short-sha>, see <link to evidence reply>.
```

Do not thank the reviewer in every reply, and do not apologize. Do not restate the reviewer's comment back to them.

### 6c. Post replies

Use the reply tool selected in Step 1. If replies go through `gh`, also read inline comments through `gh`, because the reply endpoint needs the numeric ID. With `pull_request_respond`, supply `repository`, `number`, `body` and the inline `reviewThreadId`. Its response exposes `replied`, with no guaranteed comment ID. With `gh api`, target the root review comment ID for inline replies. For conversation comments and review summaries post a PR comment without a thread ID and quote enough to identify the point. Record success immediately. Match the posted reply on readback and add its ID to `seen_ids`.

### 6d. Resolve threads

After replying, re-read the thread. If a new reviewer reply arrived, leave it open for Step 7. For each still-open inline thread fully answered in any category, including re-raises, call `pull_request_respond` with the same target and `reviewThreadId`, `resolved: true` and **no body**, or use the selected GitHub mutation. Verify resolution and record the thread ID. A failed resolution must never duplicate a successful reply.

### 6e. Update the ledger

Increment `passes` once per completed feedback batch. Print a pass summary.

**Pass N summary**

| # | Comment | Author | Category | Action | Thread |
|---|---------|--------|----------|--------|--------|
| 1 | "Handle null input..." | reviewer1 | Will Fix | Null check + test, `abc1234` | Replied, resolved |
| 2 | "Factory pattern..." | reviewer2 | New Issue | Deferred, suggested issue | Replied, resolved |
| 3 | "Use const..." | reviewer3 | Won't Fix | Cited CONTRIBUTING.md | Replied, resolved |

Report actual tests and commits, if any.

## Step 7: Decide Whether to Watch or Hand Back

### 7a. Reconcile before deciding

Before registering a watch or handing back normally, make one final Step 2 read to catch arrivals during the work. Reuse the post-write verification if fresh. If the head moved, follow Step 1. Apply the first matching row below. Never spend a pass on an empty wake.

| Condition | How to recognize it | Action |
|---|---|---|
| Exit | An exit condition below applies | Finish |
| Single pass complete | `--once` or no watch support after handling the initial snapshot, even if empty | Finish |
| Feedback | Safe, actionable items or unfinished replies, including arrivals during a pass, or a failed check this run must repair (see below) | Process |
| Blocked | Merge conflict, a check waiting for a person to approve it, a question about the change only a person can answer, or insufficient data to act safely | Finish |
| Checks pending | Required checks are running or expected on this head. If none is required, any check is running or expected | Wait |
| Review pending | Any of: `REVIEW_REQUIRED`, `CHANGES_REQUESTED` with every point answered, a requested reviewer who has not reviewed, a review bot still running or due to review this head | Wait |
| Otherwise | No actionable work or concrete pending event | Finish |

**Process** means run Steps 3–6 only for outstanding items. Report open threads and changes requested even when no further action is possible. Handback implies no readiness or merge decision.

**Missing approval** on its own is Review pending, never Blocked. The same goes for `CHANGES_REQUESTED`, whether it comes from `reviewDecision` or from a reviewer's latest review. The wait has no time limit. Name the review you are waiting for in the turn summary.

**Failed checks.** This is the only rule for them. Read `ci_logs`, or `gh run view --log-failed`. If the log points to a change this run pushed, repair it once through Steps 4 and 5 and count that as a pass. Otherwise, or if the repair did not work, report the failure and its cause, then apply the remaining rows: wait if something else is pending, finish if not. Never rerun a check or comment on the PR about it.

**Expected** means the check or review has not started, but project policy, a review request or an earlier head of this PR shows that it will. A push alone is not evidence. If T3 reports that no checks arrived, stop expecting them.

### 7b. Wait for a T3 event

Only **Wait** for a concrete event. T3 wakes on failed checks, passed required checks (all checks when none is required), new or edited comments, new reviews, conflicts and normally merge or close. It only delivers what arrives **after** registration. Use the current thread's paginated `list_thread_pull_requests` to check `watching` for this URL, never as the live PR snapshot. If watch status cannot be verified, report the uncertainty and hand back.

- **Already watching** (including after a push or on a duplicate wake): keep the existing watch, checkpoint and **end the turn**. Do not re-register or change its settings.
- **First wait**: record the head, outstanding event and ledger. Call `watch_pull_request({url, until: "checks"})` once. Then do one more Step 2 read, even if the tool's own text says to end the turn, because anything that landed before registration never wakes you. Apply the Step 7a table to it: Process new items, **end the turn** on Wait, or Finish and unwatch. `until` controls how long the thread shows as working. The watch persists across wakes. Record `watching`, `wasWatching` and any `next` guidance in the turn summary. Only claim ownership when `watching` is true and `wasWatching` was false.
- **Missing or failed watch**: if registration fails, returns `watching: false`, or the watch disappeared on wake, finish with the returned state or error and the manual fallback.
- **T3 stopped the watch** (the wake message says so, for example after ten comment-only updates in a row): handle the feedback in that wake first. If the PR is open and the table still says Wait, register again as a first wait. This is the only case for calling `watch_pull_request` on a wake.

On wake, resume at Step 1. A stale or duplicate event can coincide with real new work. If nothing changed and the same event is pending, leave the watch alone and end the turn without posting. Never sleep, poll, schedule follow-ups or run a wait loop.

### 7c. Exit and cleanup

Stop on merge or closure, a reviewer asking the skill or author to stop auto-replying, a rebase conflict, tests still failing after one repair attempt, ten completed passes, or an unsafe checkout or write. Repeated feedback follows Step 3.

**Finish** on every handback, including early exits. Mark the run finished so queued wakes cannot restart it. If this run started a watch, call `unwatch_pull_request({url})` before handback and verify `watching: false`. Leave pre-existing watches and PR links intact. If such a watch is still on, say so in the summary. Report any cleanup failure, remaining blockers and what needs a human decision.

### Final summary

When the run ends, print a run-level summary covering every pass:

- Number of passes, commits pushed (with SHAs), total comments handled by category
- **Decisions made during the run**: one row per entry in `decisions`, so the user can review every judgment call without reading the threads

  | # | Point | Reviewer | Decision | Basis | Raised | Thread |
  |---|-------|----------|----------|-------|--------|--------|
  | 3 | Empty CSV throws in `importRows` | nitpick | Won't Fix | Test `parses empty input without throwing`, `def5678` | 3x | link |
  | 7 | Retry loop has no cap | coderabbitai | Will Fix (was Won't Fix) | Proving test failed on pass 2, fixed in `9abc012` | 2x | link |
  | 9 | Extract a shared HTTP client | nitpick | New Issue | Touches 6 files outside the diff | 1x | link |

  "Basis" names what the decision rests on: the evidence (test, code comment, manual check, with commit), the tie-break rule, or the file or convention cited. Flag any row where the basis is reasoning alone with no test, comment, or check behind it.
- Suggested issue titles for New Issue items if `--create-issues` was not used
- Any threads left unresolved and why
- PR URL, latest head SHA, checks and review status, exit reason and watch status
