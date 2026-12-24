# Plan template: ux-flow

Written flow only. Do not produce mockups, wireframes or images. Name real components, routes and files in the existing code, each with a `file:line`.

1. **Goal and constraints.** What the person is trying to do and what must not change for existing users.
2. **Current flow.** The screens and steps that exist today for this task, as found in the code.
3. **Screens and states.** Every screen, and for each its states: empty, loading, loaded, partial, and failed. Say what is shown in each.
4. **Entry and exit points.** Where the person arrives from, where each action leads, and how they go back or leave.
5. **Errors.** For each failure, what the person sees, what they can do next, and whether their input is kept.
6. **Reuse.** The existing components, patterns, copy and styles each screen uses, and anything new that is justified.
7. **Where each screen lands in the code.** The files to change or add, and the data each screen needs.
8. **Split into issues.** Each issue has a title, the files it touches, what depends on it, and its own done-when, a behaviour someone can observe on screen.
9. **Alternatives considered and rejected.** For each, the reason, tied to something in the code or the constraints.
10. **Open questions for the owner.** Decisions the plan cannot make from the code alone.
