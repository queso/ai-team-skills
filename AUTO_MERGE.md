# Auto-merge rules: ai-team-skills

An automated merge check reads this file from the base branch of a pull request. The check runs in
shadow mode: it reports whether it would merge a pull request or hand it to a maintainer, and it
merges nothing. A maintainer still merges every pull request.

A merge to main runs CI and nothing else. There is no release step, so main is what people install:
`npx skills add queso/ai-team-skills@<name>` copies that skill's whole directory to the user. The
skills are instructions and scripts that an agent then follows on the user's machine. For that
reason every file in a skill directory needs a maintainer, whatever its size.

## What "would merge" requires

- The `check` job concluded `success` on the head commit. It runs `biome check` and `bun test`. The
  tests cover the skill scripts, skill frontmatter and cross-references, the README install
  commands, and stray `SKILL.md` files. They cannot judge whether a skill's instructions are good.
- At most 200 changed lines and 8 files.
- Every file is in `allow_paths` and none is in `deny_paths`. Only test files, the README, the
  changelog and the eval readmes are allowed. The check also always denies `.github/**`,
  `CLAUDE*.md`, `AGENTS*.md` and `.claude/**`.
- No dependency change, no test deleted, skipped or loosened, no assertion line edited, and a
  `Refs #n` to an issue labelled `agent`.

A new skill directory is outside `allow_paths`, so it goes to a maintainer without a change here.

```yaml
max_changed_lines: 200  # keeps a verdict to a change that is quick to read
max_changed_files: 8  # one focused change
required_checks:
  - "check"  # biome check and bun test, on every pull request to main
allow_paths:
  - "tests/*.test.ts"  # the test suite, which is not installed with a skill
  - "README.md"  # skill list and install commands, compared with the directories by a test
  - "CHANGELOG.md"  # change history
  - "evals/*/README.md"  # how to run an eval, not installed with a skill
deny_paths:
  - "**/SKILL.md"  # the instructions an installed skill gives to an agent
  - "**/references/**"  # context a skill loads
  - "**/scripts/**"  # hooks and helpers that run on users' machines
  - "**/agent-*.md"  # eval agent prompts
  - "tests/helpers.ts"  # finds the skills: a wrong edit makes the structure tests check nothing
  - "tests/repo-hygiene.test.ts"  # keeps stray skills and eval files out of installs
  - "ateam.config.json"  # agent workflow config
  - "biome.json"  # lint rules the required check enforces
  - "**/.env*"  # secrets
  - "**/CLAUDE*.md"  # agent instructions at any depth
  - "**/AGENTS*.md"  # agent instructions at any depth
  - "**/.claude/**"  # agent config at any depth
  - "AUTO_MERGE.md"  # a pull request must not loosen the rules it is judged by
deny_kinds:
  - new_or_bumped_dependency  # any package.json or lockfile change
  - test_deleted_skipped_or_loosened  # deleted test, added skip or only, or fewer assertion lines
  - expected_value_edited  # a removed or edited assertion line in a test file
  - route_action_added_or_changed  # this repo has no routes, so the default pattern applies
  - missing_issue_reference  # the body must say Refs #n to an issue labelled agent
```
