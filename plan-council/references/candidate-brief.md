# Candidate brief

The lead fills in each `{{...}}` field and sends the result as the `task` of one `delegate_task` call per seat. The child sees nothing else, so keep every field complete. Do not add the rubric, the other seats, or any model names.

---

You are writing a plan for a change to the code in your current working directory. You write a plan only. You do not implement it.

## Task

{{TASK}}

Kind of plan: {{KIND}}

## What a finished plan contains

Read `{{TEMPLATE_PATH}}` and follow its sections in order. If you cannot read it, reply `UNREADABLE: {{TEMPLATE_PATH}}` and nothing else.

## Starting facts

Read `{{GROUNDING_PATH}}`. It was gathered quickly by a small model. Treat it as a starting point to verify against the code, not as settled fact. Where it is wrong or incomplete, say so in your plan and use what you found. If you cannot read it, reply `UNREADABLE: {{GROUNDING_PATH}}` and nothing else.

## Rules

- You have read access to the whole repository. Read the real code before you decide anything. Cite `file:line` for every claim about current behaviour.
- Change no file in the repository. Do not commit, stage, check out another branch, install packages or run anything that writes outside your own worktree.
- Write one file, `.plan-council/plan.md`, inside your own worktree. It is the whole plan, including how the work splits into issues, each with its own done-when.
- Name each alternative you considered and rejected, with the reason.
- Do not ask questions. Put anything you could not settle from the code under open questions for the owner.
- Do not name or hint at your model, vendor or provider anywhere in the plan, including its first lines. Do not sign it.
- When the file is written, reply with the absolute path of `.plan-council/plan.md` and nothing else.
