# Plan template: feature-flow

A finished plan contains these sections, in this order. Name real files, functions and types in the existing code, each with a `file:line`.

1. **Goal and constraints.** What the feature does and what it must not break.
2. **Current behaviour.** What the code does today for this flow, as found in the code.
3. **States and steps.** Every state the flow can be in and every step between states, including what triggers each step and what it reads and writes.
4. **Edge cases and failure paths.** Empty input, repeated actions, concurrent actions, partial failure, timeouts and permission failures. For each, the state the flow ends in and what the caller sees.
5. **Where each step lands in the code.** For every step, the file and function to change or add, and the existing code it reuses.
6. **Test plan.** For each step and each failure path, the test that proves it, where the test lives, and what existing tests need changing.
7. **Split into issues.** Each issue has a title, the files it touches, what depends on it, and its own done-when, a check someone can run or observe.
8. **Alternatives considered and rejected.** For each, the reason, tied to something in the code or the constraints.
9. **Open questions for the owner.** Decisions the plan cannot make from the code alone.
