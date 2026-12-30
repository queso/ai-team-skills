# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Changed
- `address-pr-feedback` no longer stops when a reviewer repeats a declined point. On the second raise it proves its position with a test that passes against the current code, a code comment, or a posted manual check, and changes to Will Fix if the evidence fails; later raises get a one-line pointer to the evidence. Repeats are matched by substance, so a bot re-posting a point as a new comment counts. Replies inside threads the skill resolved are no longer dropped, including on a later run. The final summary adds a table of every decision made during the run and what it rests on
- `address-pr-feedback` handles existing feedback first and uses T3 Code PR events while checks or reviews are outstanding. Wakes resume the same ledger and verify the live PR before acting. The skill releases its watch on handback. With no required checks it waits for all checks. A missing approval is a wait with no time limit. Use `--once` for a single pass. `--create-issues` remains opt-in for deferred items.

### Added
- New `workflow-builder` skill: design, scaffold, and review multi-agent workflows for any domain, targeting Claude Code or OpenCode
- New `plan-council` skill: plans a change to an existing codebase by having models from different providers each write a full plan through T3 Code's `delegate_task`, have a panel of fresh judges, one per seat, rank and score all the plans with the authors hidden, and then having the lead build the final plan from the panel's base and fold in the best parts of the others. It resolves the kind (`architecture`, `feature-flow`, `ux-flow`), the seats, `full` or `quick` judging, `plan` or `issues` output and scouting from the user's ask, and runs with two seats or three. Seats a user wants to change live in `$XDG_CONFIG_HOME/plan-council/seats.md` or `~/.config/plan-council/seats.md`, outside the skill directory, which install overwrites. An objection in the judge round counts only when it is shown against the code. Includes `scripts/blind.mjs`, a dependency-free script that relabels plans in shuffled order and builds one packet that holds every plan, with tests in `tests/plan-council-blind.test.ts`. Phase wording is adapted from the MIT-licensed t3-pstack `arena` skill, with attribution in `NOTICE.md` (#16)
- `plan-council` has a `goal` output: one issue body with `Goal`, `Done when` and `Rules` in the format goal-flow reads, with every open question decided and listed under the Rules
- `plan-council` keeps the judging panel at an odd number: with an even seat count one extra full judge that wrote no plan joins, Gemini when available and otherwise Claude Opus 5.5
- New `handoff` skill: captures session working state to `.handoff/progress.md` so a bloated context can be cleared and resumed cheaply. Deliberately not `.claude/` — that path is guarded and writes to it are denied in sandboxed, headless, and CI contexts (verified: in one headless run with identical permissions, `.handoff/progress.md` was written and `.claude/progress.md` was blocked as a sensitive file), and it is Claude Code's configuration directory rather than a place for session state
- `handoff` writes a companion `.handoff/progress.checks.md` so information loss across a clear is measurable rather than assumed
- `evals/handoff/`, a manual three-stage promptdiff eval with two fixtures (short, and a long one built around a mid-session reversed decision): one agent writes a handoff from a synthetic session; a second answers fixed questions from that handoff alone; a third has to act on it (surface the open decision, avoid re-proposing a vetoed approach) while its ingest cost is measured. Not wired into CI — it spends real tokens
- `handoff/scripts/session-start.sh`, an optional `SessionStart` hook that reloads the progress file via `hookSpecificOutput.additionalContext` and warns via `systemMessage` instead of injecting when the file is stale (branch mismatch, older than `HANDOFF_MAX_AGE_DAYS`) or oversized (past `HANDOFF_MAX_BYTES`)
- `handoff/scripts/idle-timer.sh`, an opt-in `Stop` hook (`/handoff install --idle-timer`) that cancels and re-arms a detached timer at the end of every turn and, if the session is still idle after `HANDOFF_IDLE_MINUTES` (default 58), injects `/handoff` into the live pane so the progress file gets written before the ~60 minute prompt-cache TTL lapses and the next turn re-uploads the whole context at the write rate. It never triggers `/clear` — that stays the user's manual signal — and it salvages any text left typed in the input box to `.handoff/<lane>.draft.txt` before clearing the line to submit the command, since the alternative concatenates the injection with the typed text and silently produces no handoff. Requires `$TMUX_PANE` or `$HERDR_PANE_ID`; the tmux injection path is verified end to end against a live session, the herdr path is implemented by analogy and has not been confirmed against a real herdr pane. `handoff/scripts/install-hook.sh` gained the `--idle-timer` flag to register (or, with `--uninstall`, remove) just this hook without touching the `SessionStart` reload hook
- New `review-repo` skill: reports open pull requests and local branches that are unpushed, PR-less, or already merged, collecting the GitHub and local views in parallel subagents and cross-referencing them into one bucketed picture
- New `review-issues` skill: finds open issues with no review label and no attached pull request, then sizes each in its own subagent against fixed effort bands (XS-XL) to rank them easiest to hardest. Linked-PR detection uses the GraphQL timeline, since `gh issue list --json` exposes no field for it
- New zip download pipeline for v0-setup fetch script, bypassing the broken inline JSON API (#WI-144)
- Modular architecture: `version-list.mjs`, `zip-download.mjs`, `file-filter.mjs`, `placeholder-detection.mjs` (#WI-142, #WI-143, #WI-144, #WI-145)
- `--version <id>` flag to fetch a specific v0 chat version (#WI-146)
- `--list-versions` flag to list all available versions without downloading (#WI-146)
- Version enumeration with pagination support and automatic best-version selection (#WI-143)
- Placeholder content detection that warns when files contain "GENERATING" stubs (#WI-142)
- File classification separating custom files from v0 default scaffold files (#WI-145)
- Zip Slip path traversal protection during zip extraction (#WI-144)
- Path traversal protection for feature names and custom names (#WI-147)
- Dependency injection in `runPipeline()` for full testability (#WI-147)
- 222 tests across 10 test files covering all modules
- Two `repo hygiene` tests guarding skill discovery: no `SKILL.md` carrying a frontmatter `name:` outside a top-level skill directory, and no `evals/` nested inside a skill directory. The first mirrors the `skills` CLI walk (5 levels, skipping `node_modules`/`.git`/`dist`/`build`/`__pycache__`) rather than assuming a shape

### Fixed
- `handoff` keyed its progress file by repository (`.handoff/progress.md`), so two sessions sharing a repo (two panes, two worktrees) clobbered each other's file. It now writes `.handoff/<lane>.md` and `.handoff/<lane>.checks.md`, where `<lane>` resolves from `$HANDOFF_LANE`, then `$HERDR_PANE_ID`, then `$TMUX_PANE`, then falls back to the literal `progress` — a session with none of those set keeps writing `.handoff/progress.md`, unchanged from before. `$HANDOFF_LANE` is a manual override for naming a lane directly
- The `handoff` eval arms were installable as skills. `skills add` walks five directory levels and registers any `SKILL.md` it finds by frontmatter `name:`, so `arms/baseline` and `arms/neutral` were offered to users as `save-progress` and `neutral` — the baseline being the deliberately weaker prompt the eval exists to reject, and its description plausible enough to be model-selected. The arms now carry no frontmatter; promptdiff strips frontmatter before inlining, so the eval is unaffected
- The `proposed` arm was a symlink to `handoff/SKILL.md`, which made its directory a second discoverable skill named `handoff`. Registration is first-come and deduplicated by name, so that arm could win and be installed in place of the real one — a directory with no `scripts/`, and so no `SessionStart` hook. `run.sh` now copies the real skill in at run time and the path is gitignored, keeping the no-drift and path-symmetry properties with nothing left in the tree to discover
- Installing `handoff` no longer copies the eval harness into the user's skills directory. The eval was 140K of the 156K install — synthetic fixture sources, prompt arms, and scenarios landing in `~/.agents/skills/handoff/`. It now lives at `evals/handoff/`, outside any skill directory

### Changed
- `handoff` Step 4 now says to state the finding and attach the path as corroboration, rather than preferring a bare `file.ts:42` pointer over saying it. The eval showed the pointer-first phrasing produced 11 line references across 3 replicates that the resuming agent then dereferenced; the current phrasing produces 0 with recall unchanged at 18/18
- `extractChatId()` now returns `{ slug, hashId, featureName }` instead of a plain string, correctly parsing v0 URL slugs (#WI-141)
- Fetch pipeline uses zip download endpoint (`/versions/{id}/download`) instead of inline JSON file content (#WI-144)
- Output directory structure changed to `designs/<feature>/v0-source/` to separate v0 source from skill metadata (#WI-147)
- `main()` rewritten as `runPipeline(options, deps)` with dependency injection (#WI-147)
- Chat ID fallback: tries full slug first, falls back to hash ID on 404 (#WI-141)

### Removed
- Removed the 5-minute recheck loop from `address-pr-feedback`, along with its quiet-period exit. Outside T3 Code the skill does one pass and stops. Rerun it by hand when new feedback arrives
- `fetchChat()` and `fetchVersion()` functions replaced by the modular pipeline (#WI-147)
