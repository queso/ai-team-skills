# Plan template: architecture

A finished plan contains these sections, in this order. Name real files, functions and types in the existing code, each with a `file:line`.

1. **Goal and constraints.** What the change achieves and what it must not break.
2. **Current shape.** The boundaries and owners today, as found in the code.
3. **Boundaries and ownership.** Which module or component owns each responsibility after the change, and which calls cross a boundary.
4. **Data shapes.** The new or changed types, schemas and message formats, with field names. Say which are persisted.
5. **What changes and what stays.** A list of files and symbols to change, and a list that stays as it is, with the reason each stays.
6. **Migration order.** The steps in the order they ship, so the system works after each one. Say how each step is undone.
7. **Risks.** What can go wrong, how it would show, and how the plan limits it.
8. **Split into issues.** Each issue has a title, the files it touches, what depends on it, and its own done-when, a check someone can run or observe.
9. **Alternatives considered and rejected.** For each, the reason, tied to something in the code or the constraints.
10. **Open questions for the owner.** Decisions the plan cannot make from the code alone.
