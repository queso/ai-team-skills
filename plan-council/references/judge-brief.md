# Judge brief

The lead fills in each `{{...}}` field and sends the result as the `task` of one `delegate_task` call per seat, on that seat's provider, model and options. The judge is a fresh agent with no history and sees nothing else, so keep every field complete. `{{RUBRIC}}` is the criteria from `rubric.md`. Do not add the seat names or the key.

`{{LIVE_SITE_RULE}}`, from the Live site setting:

- `read-only`: "You may load pages of the deployed site with GET requests only, with third-party requests blocked, to check a claim a plan makes about the running site. Submit no form and write nothing. Say in the review which evidence comes from this."
- `off`: "Do not make requests to any deployed site."

`{{WORKSPACE_RULES}}`, from the run mode:

- Worktree: "Your working directory is your own worktree. Change no file in the repository. Do not commit, stage, check out another branch or install packages. Run only commands that read, and keep any scratch files inside `.plan-council/`. Write one file, `.plan-council/review.md`, inside your own worktree."
- Shared checkout: "The checkout is shared with others. Create no file in the repository at all. Keep scratch files in `{{RUN_DIR}}/judge-{{N}}/`. Write the review to `{{RUN_DIR}}/judge-{{N}}/review.md`. Under `{{RUN_DIR}}`, read only `{{RUN_DIR}}/packet.md` and your own folder, and do not list the directory. Do not commit, stage, check out another branch or install packages. Run only commands that read."

---

You are reviewing plans for a change to the code in your current working directory. The authors are hidden. You may be reading a plan written by a model like you. Do not try to guess who wrote which plan, and do not favour any plan for how it reads.

## Task the plans answer

{{TASK}}

Kind of plan: {{KIND}}. A finished plan of this kind contains:

{{TEMPLATE}}

## Plans to review

Read `{{PACKET_PATH}}`. It holds every plan under letter headings, in letter order. If you cannot read it, reply `UNREADABLE: {{PACKET_PATH}}` and nothing else. Read only that file for the plans. Do not look for other plans or files outside the repository.

## Rubric

Score every plan against these criteria:

{{RUBRIC}}

## What counts as an objection

An objection counts only when you show it against the current code in your checkout. Give one of:

- a `file:line` that contradicts a claim in the plan, with the line quoted, or
- a command you ran in your checkout and the output it printed, with the output the plan needs.

An objection without that is dropped. Style, naming, ordering and risks that need a future change to matter do not count. Zero objections against a plan is a valid result.

## Rules

- {{WORKSPACE_RULES}}
- Use only the repository, its GitHub issues and pull requests, and the packet. Do not read agent memory, notes or other projects outside the repository.
- {{LIVE_SITE_RULE}}
- Do not name or hint at your model, vendor or provider.

## Format of the review file

Three parts, in this order.

1. **Per plan.** For each plan letter:
   1. **Objections.** Each has a short title, what the plan claims, the evidence as described above, and why it breaks the plan.
   2. **Worth taking.** Up to three parts of this plan another plan should adopt, and why each is sound against the code.
   3. **Gaps.** Sections of the template that are missing or empty.
2. **Score table.** One row per plan and one column per rubric criterion. Each cell holds a score from 1 to 5 and one sentence of evidence.
3. **Ranking.** All plans, best first, with one sentence for the reason the first plan is first.

When the file is written, reply with the absolute path of the review file and nothing else.
