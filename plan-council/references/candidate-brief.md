# Candidate brief

The lead fills in each `{{...}}` field and sends the result as the `task` of one `delegate_task` call per seat. The child sees nothing else, so keep every field complete. Do not add the rubric, the other seats, or any model names.

Two fields have fixed wordings.

`{{LIVE_SITE_RULE}}`, from the Live site setting:

- `off`: "Do not make requests to any deployed site."
- `read-only`: "You may load pages of the deployed site with GET requests only, with third-party requests blocked. Submit no form and write nothing. Say in the plan which claims come from this."

`{{WORKSPACE_RULES}}`, from the run mode:

- Worktree: "Your working directory is your own worktree. Change no file in the repository. Do not commit, stage, check out another branch, install packages or run anything that writes outside your own worktree. Write one file, `.plan-council/plan.md`, inside your own worktree."
- Shared checkout: "The checkout is shared with others. Create no file in the repository at all. Keep scratch files in `{{RUN_DIR}}/cand-{{N}}/`. Write the plan to `{{RUN_DIR}}/cand-{{N}}/plan.md`. Under `{{RUN_DIR}}`, read only `grounding.md` and your own folder, and do not list the directory. Do not commit, stage, check out another branch or install packages."

---

You are writing a plan for a change to the code in your current working directory. You write a plan only. You do not implement it.

## Task

{{TASK}}

Kind of plan: {{KIND}}

## What a finished plan contains

Follow these sections in order.

{{TEMPLATE}}

## Starting facts

Read `{{GROUNDING_PATH}}`. It was gathered quickly by a small model. Treat it as a starting point to verify against the code, not as settled fact. Where it is wrong or incomplete, say so in your plan and use what you found. If you cannot read it, reply `UNREADABLE: {{GROUNDING_PATH}}` and nothing else.

## Rules

- You have read access to the whole repository. Read the real code before you decide anything. Cite `file:line` for every claim about current behaviour.
- Use only the repository, its GitHub issues and pull requests, and the grounding file. Do not read agent memory, notes or other projects outside the repository.
- {{LIVE_SITE_RULE}}
- {{WORKSPACE_RULES}}
- The plan is the whole plan, including how the work splits into issues, each with its own done-when.
- Name each alternative you considered and rejected, with the reason.
- Do not ask questions. Put anything you could not settle from the code under open questions for the owner.
- Do not name or hint at your model, vendor or provider anywhere in the plan, including its first lines. Do not sign it.
- Do not mention the path of your plan file, your folder or your scratch files anywhere in the plan.
- When the file is written, reply with the absolute path of the plan file and nothing else.
