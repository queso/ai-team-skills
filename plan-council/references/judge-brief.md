# Judge brief

The lead fills in each `{{...}}` field and sends the result as the `task` of one `delegate_task` call per seat. The child sees nothing else, so keep every field complete. Do not add the rubric, the seat names, or the key.

---

You are reviewing plans for a change to the code in your current working directory. The authors are hidden. Do not try to guess who wrote which plan.

## Task the plans answer

{{TASK}}

Kind of plan: {{KIND}}. Read `{{TEMPLATE_PATH}}` for what a finished plan contains. If you cannot read it, reply `UNREADABLE: {{TEMPLATE_PATH}}` and nothing else.

## Plans to review

Read `{{PACKET_PATH}}`. It holds the plans under letter headings. If you cannot read it, reply `UNREADABLE: {{PACKET_PATH}}` and nothing else. Read only that file for the plans. Do not look for other plans or files outside the repository.

## What counts as an objection

An objection counts only when you show it against the current code in your worktree. Give one of:

- a `file:line` that contradicts a claim in the plan, with the line quoted, or
- a command you ran in your own worktree and the output it printed, with the output the plan needs.

An objection without that is dropped. Style, naming, ordering and risks that need a future change to matter do not count. Zero objections against a plan is a valid result.

## Rules

- Change no file in the repository. Do not commit, stage, check out another branch or install packages. Run only commands that read, and keep any scratch files inside `.plan-council/`.
- Write one file, `.plan-council/review.md`, inside your own worktree.
- Do not name or hint at your model, vendor or provider.

## Format of `.plan-council/review.md`

For each plan letter:

1. **Objections.** Each has a short title, what the plan claims, the evidence as described above, and why it breaks the plan.
2. **Worth taking.** Up to three parts of this plan another plan should adopt, and why each is sound against the code.
3. **Gaps.** Sections of the template that are missing or empty.

End with a ranking of the plans, best first, and one sentence for the reason.

When the file is written, reply with the absolute path of `.plan-council/review.md` and nothing else.
