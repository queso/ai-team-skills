# AI Team Skills

A collection of open-source [Claude Code](https://claude.ai/code) skills for software teams. Install them with the [Skills CLI](https://skills.sh/) to extend your agent's capabilities.

## Skills

### address-pr-feedback

Handles existing pull request feedback without confirmation prompts. In T3 Code it resumes on new PR events while checks or reviews are pending.

The 5-minute recheck loop was removed. Outside T3 Code the skill does one pass and stops. Rerun it by hand when new feedback arrives.

- **Finds the PR automatically** from the current branch, or accepts a PR number/URL as an argument
- **Fetches all feedback**: inline code review comments, conversation-level comments, and review summaries
- **Filters noise**: skips self-comments, its own replies, CI bots, resolved threads with no new reviewer reply, and non-substantive reactions while keeping code review bot feedback (CodeRabbit, PR Agent, etc.)
- **Categorizes every comment** into **Will Fix** (address now via TDD), **Won't Fix** (explain why), or **New Issue** (valid but out of scope), using tie-break rules that favor fixing small in-scope requests
- **Fixes using TDD** with parallel SDET subagents: for each Will Fix item, writes a failing test first, implements the fix, then verifies the full test suite passes
- **Commits and pushes** with a descriptive message referencing the PR number and pass count
- **Replies to every thread and resolves it**, citing the commit for fixes and a concrete reason for anything declined or deferred
- **Uses one persistent T3 watch** when waiting. On wake it checks the live head, feedback, checks and reviews against the same ledger before acting
- **Settles repeated points with evidence**: when a reviewer raises a declined point again, even as a new comment, it proves its position with a passing test, a code comment, or a posted manual check, and flips to a fix if the evidence goes the reviewer's way. Repeats never stop the run
- **Waits for a missing approval** with no time limit in T3 Code, and says which review it is waiting for
- **Hands back** when work is complete or blocked, on closure, a stop request, rebase conflict, unrepaired tests or ten passes. It cleans up its watch and never merges
- **Ends with a decisions table**: every declined, deferred, proved, or reversed point, with what each decision rests on

#### Install

```bash
npx skills add queso/ai-team-skills@address-pr-feedback -g -y
```

#### Usage

Example invocations in T3 Code or Claude Code

```
/address-pr-feedback
/address-pr-feedback 42
/address-pr-feedback https://github.com/owner/repo/pull/42
/address-pr-feedback 42 --once
/address-pr-feedback 42 --create-issues
```

`--once` handles the current feedback and stops without watching. When T3 only provides linking and watching, the skill uses the GitHub CLI for missing reads and writes. Outside T3 Code, use an authenticated GitHub CLI. The skill reports what remains, and you rerun `/address-pr-feedback 42 --once` when feedback arrives. A rerun reads the earlier replies on the PR, so it picks up reviewer replies in threads it already resolved.

`--create-issues` opens a GitHub issue for each New Issue item so replies can link it. By default the skill lists suggested issue titles in its final summary.

### code-review

Automated code review that checks unmerged changes on your current branch for:

- **Readability** — naming, function design, immutability
- **Security** — injection, secrets exposure, OWASP top 10
- **Type safety** — `any` usage, proper generics, async patterns
- **Testing** — behavior vs. implementation tests, determinism, edge cases
- **API & data** — N+1 queries, pagination, consistent response shapes
- **Infrastructure** — Ansible best practices, shell script hygiene, Docker security, YAML correctness

The skill delegates the review to a `code-review-expert` subagent, keeping your main context window clean. It produces a severity-ranked summary (**Must Fix** / **Should Fix** / **Consider**) with file references and suggested fixes.

#### Install

```bash
npx skills add queso/ai-team-skills@code-review -g -y
```

#### Usage

In Claude Code, run:

```
/code-review
```

The skill will detect your base branch, diff all unmerged changes, and return a structured review.

### handoff

Captures the session's working state to a progress file so you can clear a bloated context and resume cheaply. In a long agentic session every turn re-reads the whole accumulated context — a file read is not charged once, it is charged again on every remaining turn. Clearing at 40% of the window and resuming from a 20k progress file, instead of continuing at 500k, saves roughly `remaining_turns × 480k`. The skill:

- **Rewrites, never appends** — the file describes current state, not history, so it cannot grow into the context bloat it exists to prevent
- **States conclusions, then points** — the resumed session should be able to act without opening a file; paths attach as corroboration rather than replacing the finding. A pointer that stands in for a conclusion just defers the cost to the reader
- **Writes to `.handoff/`, not `.claude/`** — the latter is a guarded path where writes are denied outright in sandboxed, headless, and CI contexts, and it is Claude Code's configuration directory besides. Session state is not configuration
- **Records what the repo cannot tell you** — why an approach was rejected, what failed and how, what the user asked for in their own framing
- **Emits a self-test** — a `.handoff/<lane>.checks.md` of questions answerable only from the pre-clear session, so information loss becomes a number instead of a feeling
- **Guards against staleness and bloat** — the file stamps repo, branch, and timestamp; a progress file from another branch, from days ago, or grown past a size cap warns instead of loading
- **Archives on completion** — `/handoff done` moves the file to `.handoff/progress-archive/<date>-<lane>-<slug>.md` rather than deleting it
- **Reloads automatically** — a `SessionStart` hook re-injects the progress file, so resuming needs nothing remembered. `/handoff install` registers it, because nothing else will
- **Can arm an opt-in idle timer** — `/handoff install --idle-timer` also registers a `Stop` hook that submits `/handoff` for you if the session sits idle long enough to risk the prompt cache lapsing. It never triggers `/clear`; the write is all it automates, clearing stays the user's call

This is not a replacement for auto-compaction so much as a better-timed, curated alternative to it: compaction fires late and does not let you choose what survives.

#### Install

```bash
npx skills add queso/ai-team-skills@handoff -g -y
```

#### Usage

In Claude Code, run:

```
/handoff
/handoff done
/handoff check
/handoff install
```

`/handoff` writes `.handoff/<lane>.md` and `.handoff/<lane>.checks.md`, where `<lane>` keys the files to the seat you're running in rather than to the repository, so multiple sessions sharing a repo each get their own file. `<lane>` resolves from `$HANDOFF_LANE`, then `$HERDR_PANE_ID`, then `$TMUX_PANE`, then falls back to the literal `progress` — a session with none of those set gets `.handoff/progress.md`, exactly as before. Set `HANDOFF_LANE` directly to force a specific lane name. Clear the context, resume, then `/handoff check` scores the resumed session against the checks to show what the handoff dropped. `/handoff done` archives everything when the work is finished.

#### Session hook

`scripts/session-start.sh` re-injects the progress file at the start of every new session, so resuming needs nothing remembered.

**It does not install itself, and nothing installs it for you.** `skills add` copies a skill directory and stops — it has no hook-installation mechanism — so until the hook is written into a settings file it ships as an inert script and the skill quietly behaves as though it had none. Register it with:

```
/handoff install
```

which runs `scripts/install-hook.sh`. That writes to `~/.claude/settings.json` by default; `--local` targets `~/.claude/settings.local.json`, `--project` the current repo, `--target <file>` anything else. It is idempotent, backs the file up before writing, follows a symlinked settings file to its real path instead of replacing the link, and reverses with `--uninstall`. It needs `python3`.

The equivalent by hand, in `settings.json`:

```json
{
  "hooks": {
    "SessionStart": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "bash \"$HOME/.claude/skills/handoff/scripts/session-start.sh\""
          }
        ]
      }
    ]
  }
}
```

The hook injects via `hookSpecificOutput.additionalContext` (plain stdout would only reach the transcript, not the model) and sends warnings to `systemMessage`. It stays silent when no progress file exists, and warns rather than injecting when the file is stale or oversized.

Tune with `HANDOFF_MAX_AGE_DAYS` (default 3), `HANDOFF_MAX_BYTES` (default 24000), and `HANDOFF_IGNORE_BRANCH=1`. Requires `jq` or `python3`.

#### Idle timer

`scripts/idle-timer.sh` is an opt-in `Stop` hook: at the end of every turn it cancels any timer the lane already had armed and arms a fresh one for `HANDOFF_IDLE_MINUTES` (default 58, comfortably under the ~60 minute prompt-cache TTL). If the session is still idle when it fires, it injects `/handoff` into the live pane — the handoff write itself still happens in the model's own session, since summarizing working state isn't something a detached script can do. It never triggers `/clear`; that stays the user's call.

It needs `$TMUX_PANE` or `$HERDR_PANE_ID` to have anything to inject into, so a bare terminal gets no timer and no error. The tmux injection path is verified end to end; the herdr path is implemented the same way but has not been confirmed against a live herdr pane.

Enable it with `/handoff install --idle-timer` (also registers the session hook above). `--uninstall --idle-timer` removes just the timer; `--uninstall` alone removes both. `HANDOFF_IDLE_TIMER=0` turns it off at runtime without uninstalling. Tune with `HANDOFF_IDLE_MINUTES`, `HANDOFF_IDLE_MIN_BYTES` (default 2000, a transcript-size floor below which nothing arms), and `HANDOFF_IDLE_COOLDOWN_SECONDS` (default 120, so a fresh write doesn't immediately get re-armed).

If there was text typed in the input box when the timer fired, it is salvaged to `.handoff/<lane>.draft.txt` before the line is cleared to make room for the injected command — otherwise the injection would concatenate with the typed text and silently produce no handoff.

### review-repo

Reports what is in flight in a repository — open pull requests and local branches that are unpushed, PR-less, or already merged. The skill:

- **Collects both views in parallel subagents** — GitHub's (`gh pr list`) and the local checkout's (`git for-each-ref`, `git branch --merged/--no-merged`, `git worktree list`) — so pages of command output stay out of your main context and only the conclusions come back
- **Cross-references them** on branch name, so a pushed branch with no PR and a PR with no local branch are both visible
- **Buckets every branch** into At risk (never pushed), Needs a PR, Needs attention (failing, conflicted, or changes requested), Waiting on others, Draft, or Deletable
- **Leads with what actually costs something** — a branch that exists only on your machine, and a PR that is blocking someone else
- **Reads only** — never pushes, deletes, merges, or closes; it tells you the command and lets you run it

#### Install

```bash
npx skills add queso/ai-team-skills@review-repo -g -y
```

#### Usage

In Claude Code, run:

```
/review-repo
```

Works without a GitHub remote too — it falls back to the branch half using plain `git`.

### review-issues

Finds open issues nobody has picked up and ranks them easiest to hardest. The skill:

- **Detects genuinely unclaimed issues** — no review label, and no pull request attached. Linked-PR data lives only in GitHub's GraphQL timeline (`gh issue list --json` has no field for it), so the skill queries it properly instead of guessing from titles
- **Treats an abandoned PR as available again** — a linked PR that was *closed unmerged* does not disqualify an issue, but is called out, because why it was abandoned is usually worth knowing before starting again
- **Sizes each candidate in its own subagent** that reads the actual code — which files it touches, whether tests exist there, whether there is a migration or API change hiding in it
- **Uses fixed effort bands** (XS through XL) so estimates from independent subagents are comparable
- **Separates "hard" from "underspecified"** — a low-confidence estimate is information about the issue, and those get a "do not start" rather than a big number
- **Caps and says so** — never silently truncates a long board

#### Install

```bash
npx skills add queso/ai-team-skills@review-issues -g -y
```

#### Usage

In Claude Code, run:

```
/review-issues
/review-issues owner/repo
/review-issues --label triage
```

### plan-council

Plans a change to an existing codebase with several strong models from different providers, then combines their plans. It runs inside T3 Code, because it starts each model through T3 Code's `delegate_task`. It plans only and never edits your repo. The skill:

- **Scouts first**: cheap subagents map the starting point (files, callers, tests, related issues) into one grounding file of `file:line` facts. Skipped when you supply your own grounding file
- **Frames a rubric**: the lead writes 3 to 6 gradeable criteria before any plan exists. The planning models never see them. The judges do
- **Runs one plan per seat**: each model writes a whole plan from a template for the kind (`architecture`, `feature-flow` or `ux-flow`), including how the work splits into issues and which alternatives it rejected
- **Blinds the plans**: `scripts/blind.mjs` relabels the plans A, B, C in shuffled order and builds one packet that holds every plan
- **Judges as a panel with evidence**: one fresh judge per seat, on that seat's model, reviews every plan, ranks them and scores them against the rubric. An objection counts only when shown against the code, as a `file:line` or the output of a command. The lead drops the rest and counts them
- **The panel picks the base, the lead grafts**: the plan with the most first-place rankings is the base. The panel always has an odd number of judges: with an even number of seats one extra full judge that wrote no plan joins (Gemini, or Claude Opus 5.5 when Gemini is not available). Fixed tie-breaks cover a three-way split. The lead does not override it, and folds in the parts the judges named. Plans that diverge wildly mean the framing was wrong, so it reframes and reruns instead of averaging
- **Adapts to the ask**: the kind, the seats, `quick` judging (the lead scores alone), `issues` or `goal` output and scouting are read from your request, with defaults for each. It runs with two seats or three. A seat that is not available is reported, never replaced with another model
- **Can hand off to goal-flow**: with `goal` output it also writes one issue body with `Goal`, `Done when` and `Rules` that goal-flow can run, with every open question decided and listed. You file it and add the `goal` label

Default seats and the format of a personal seat file are in `plan-council/references/seats.md`.

#### Install

```bash
npx skills add queso/ai-team-skills@plan-council -g -y
```

#### Usage

In T3 Code, say:

```
plan council: add retry handling to the upload flow
quick council on the new settings screen, ux flow
council this plan with fable and astra, and write the issues
```

The plan and a synthesis note are written to a run directory outside your repo and shown in the reply. Issues are filed on GitHub only if you ask for that.

### write-prd

Creates a new Product Requirements Document with auto-numbered filenames. The skill:

- **Finds your PRD directory** and determines the next sequence number (`0001`, `0002`, etc.)
- **Generates a kebab-case filename** from the feature description (e.g., `0020-fix-social-sharing.md`)
- **Gathers business context** — asks you directly if the "why" isn't clear
- **Writes a structured PRD** covering problem statement, business context, success metrics, user stories, scope, requirements, edge cases, and risks
- **Reviews the draft** against a quality checklist before finalizing

Includes reference guides on PRD best practices (with good/bad examples) and a battle-tested template.

#### Install

```bash
npx skills add queso/ai-team-skills@write-prd -g -y
```

#### Usage

In Claude Code, run:

```
/write-prd
```

The skill will ask for the feature context and produce a numbered PRD in your project's PRD directory.

### start-new-app

Scaffolds a new application from the [context-kit](https://github.com/queso/context-kit) template. The skill:

- **Asks for an app name** and where to create the project
- **Clones context-kit** and removes its git history
- **Renames everything** — updates `package.json`, `CLAUDE.md`, `app/layout.tsx`, and any other "context-kit" references to your app name
- **Sets up environment** — copies `.env.example` to `.env`
- **Creates a PRD directory** at `prd/` for structured product requirements
- **Creates a docs directory** at `docs/` for technical and repo documentation
- **Makes an initial commit** so you start with a clean git history
- **Asks for your first PRD** — describe what you want to build and it will create a structured PRD to guide development

#### Install

```bash
npx skills add queso/ai-team-skills@start-new-app -g -y
```

#### Usage

In Claude Code, run:

```
/start-new-app
```

The skill will walk you through naming your project, scaffold it from the template, and prompt you to describe what you want to build.

### v0-setup

Fetches v0.dev designs via the Platform API and adapts them into projects using Next.js App Router, Tailwind CSS v4, and shadcn/ui. The skill:

- **Downloads v0 source code** — uses the zip download endpoint to reliably pull all source files into `designs/<feature-name>/v0-source/` (requires `V0_API_KEY`). This bypasses a known v0 API bug where inline JSON returns `"GENERATING"` placeholders instead of real file content.
- **Smart version selection** — enumerates all chat versions and automatically selects the most recent completed version. Supports `--version <id>` to pin a specific version and `--list-versions` to inspect available versions.
- **Classifies files** — separates custom files from v0's default scaffold files (shadcn components, configs) and reports the breakdown in `manifest.json`
- **Detects placeholder content** — warns if downloaded files still contain `"GENERATING"` stubs and suggests trying an older version
- **Analyzes project context** — reads CLAUDE.md, components.json, globals.css, and existing components to understand conventions
- **Produces an adaptation brief** — inventories fetched files, checks shadcn component availability, and identifies theme alignment needs
- **Adapts to project conventions** — follows a four-pass process (inventory, structural integration, theme alignment, verification)

#### Install

```bash
npx skills add queso/ai-team-skills@v0-setup -g -y
```

#### Usage

In Claude Code, run:

```
/v0-setup <v0-url>
/v0-setup <v0-url> <custom-name>
/v0-setup <feature-folder-name>
```

The skill fetches the v0 design, analyzes it against your project, and walks through the adaptation process.

#### CLI flags

The underlying fetch script (`fetch-v0.mjs`) supports additional flags:

```
node fetch-v0.mjs <v0-url> [name] [--output-dir <path>] [--version <id>] [--list-versions]
```

| Flag | Description |
|------|-------------|
| `--output-dir <path>` | Base directory for `designs/<feature>/v0-source/`. Defaults to cwd. |
| `--version <id>` | Download a specific version instead of the auto-selected best version. |
| `--list-versions` | Print all available versions for the chat without downloading. |

#### Architecture

The fetch pipeline is composed of four modules in `v0-setup/scripts/`:

| Module | Purpose |
|--------|---------|
| `version-list.mjs` | Enumerates chat versions with pagination and slug/hashId fallback |
| `zip-download.mjs` | Downloads and extracts version zip archives with Zip Slip protection |
| `file-filter.mjs` | Classifies files as custom vs. default and validates content |
| `placeholder-detection.mjs` | Detects `"GENERATING"` and other placeholder content |

These are orchestrated by `runPipeline()` in `fetch-v0.mjs`, which accepts injected dependencies for testability.

### workflow-builder

Design, scaffold, and review multi-agent workflows for any domain. The patterns come from the A(i)-Team plugin's architecture (staged flow, fan-out, distinct-angle review passes, hook-enforced role boundaries) but the skill is domain-agnostic: video pipelines, social content, engineering, ops, triage. The skill:

- **Walks through design decisions** — stages, specialists per stage, fan-out, orchestration model, verification passes, enforcement, and guardrail skills, producing an 8-section design doc
- **Scaffolds a skeleton** from the design doc targeting Claude Code plugins, OpenCode project layouts, or both, with TODO markers pointing back to the relevant reference
- **Reviews a built workflow** for coverage gaps, known anti-patterns, and pattern fidelity, with an optional drift check against its design doc
- **Ships worked examples** for video, social content, and the A(i)-Team engineering pipeline

#### Install

```bash
npx skills add queso/ai-team-skills@workflow-builder -g -y
```

#### Usage

In Claude Code, run:

```
/workflow-builder design [workflow-name]
/workflow-builder scaffold <design-doc-path> [output-dir]
/workflow-builder review <plugin-root> [--against <design-doc>]
```

Design produces a doc you edit, scaffold turns it into a plugin skeleton, and review audits the result.

## Contributing

PRs welcome. Each skill lives in its own directory:

```
skill-name/
├── SKILL.md              # Skill definition (frontmatter + instructions)
├── references/           # Optional reference docs loaded as context
│   └── *.md
└── scripts/              # Optional hooks or helpers the skill documents
```

A skill directory is a shipping unit — installing the skill copies it verbatim
into the user's skills directory, so everything inside it reaches everyone who
installs it. Supporting material stays out:

```
evals/<skill-name>/       # Eval harnesses and fixtures
prd/                      # PRDs
tests/                    # Repo test suite
```

This matters more than it looks. The Skills CLI walks five directory levels and
registers every `SKILL.md` it finds by frontmatter `name:`, so a nested one is
offered to users as an installable skill wherever it sits — and if its name
collides with a real skill, it can be installed in place of it. Files under
`evals/` that must be named `SKILL.md` (promptdiff arms, for instance) carry no
frontmatter for that reason. `tests/repo-hygiene.test.ts` enforces both rules,
and `CLAUDE.md` has the full explanation.

### Adding a new skill

1. Create a directory with your skill name
2. Add a `SKILL.md` with `name` and `description` in the frontmatter
3. Add reference files if the skill needs domain-specific examples
4. Keep evals, fixtures, and PRDs outside the skill directory
5. Run `bun run check && bun test`
6. Submit a PR

## License

MIT
