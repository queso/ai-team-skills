# Seats

A seat is one model that writes a plan and, in a full council, judges all the plans as one member of the panel. A seat maps onto the `target` of `delegate_task`.

## Format

One seat per line:

```
<providerInstanceId>/<modelId> <optionId>=<value> <optionId>=<value>
```

Split the line at its first `/`. The provider instance is everything before it, so a model id that contains its own `/` is written whole after it. The option pairs become the `options` object. Option ids differ per provider, so take them from `orchestrator_capabilities`, not from memory. In a user file, blank lines and lines that start with `#` are ignored.

## Defaults

```
claudeAgent/claude-fable-5-2 effort=high
codex/gpt-6.3-astra reasoningEffort=high
antigravity/gemini-4-neon thought_level=xhigh
```

## Resolving seats

Use the first source that applies:

1. **The ask.** "With fable and astra" replaces the defaults with those seats. "Add opus" appends one seat to the list that would otherwise apply. "Without gemini" removes one. Match a named model to an id and options from `orchestrator_capabilities`, using the default option values above when the ask names none. A name that matches nothing there is a dropped seat.
2. **The user file.** `$XDG_CONFIG_HOME/plan-council/seats.md`, or `~/.config/plan-council/seats.md` when that variable is unset. When it exists it replaces the defaults. The skill directory is overwritten on install, so user settings must never live in it.
3. **The defaults above.**

## Checks

- Call `orchestrator_capabilities` once, before the first `delegate_task`. Drop any seat whose provider instance or model is missing, or whose options it rejects. Report each drop with the reason.
- Never replace a dropped seat with another model unless the user asks.
- Fewer than two seats left: stop and say why.
- No two seats from the same model. Two seats from the same provider are allowed only when the user asks for them.
- A seat that fails at run time, for example from exhausted quota, drops out of that run in the same way.

## Seat names for the script

`scripts/blind.mjs` takes `seat=path` pairs. Use the model id as the seat name, with any character outside letters, digits, dot, underscore and hyphen replaced by `_`. Use the same name for the seat's judge.

## Odd panel

The panel always has an odd number of judges. With an even number of seats, or an even number of reviews after a judge fails, one extra judge joins. It writes no plan. It is a full judge: its ranking, scores and objections count like every other judge's.

Use the first that applies:

1. `antigravity/gemini-4-neon thought_level=xhigh`, when `orchestrator_capabilities` offers it and it holds no seat in this run.
2. `claudeAgent/claude-opus-5-5 effort=high`, when Gemini is unavailable or already holds a seat. This is allowed although another Claude model may hold a seat, because the user asked for it as a standing rule.
3. Neither available: the panel stays even. Report it.

A model the user names in the ask for this judge wins over this list. Never use a model that already holds a seat. Say in `synthesis.md` which model was added and, when it shares a provider with a seat, say that too: a judge may lean toward a plan from its own family even with the authors hidden.

## Two seats and three

The skill runs the same phases for any count of two or more. With two seats there are three judges: one per seat and the added judge. Each reads both plans, so first place cannot split evenly. With three seats there are three judges, each reading all three plans, and no added judge. A 1 to 1 to 1 split is then settled by the tie-breaks in Step 7: the higher total score, then fewer held objections, then the lead's choice among the tied plans, with the note saying the panel did not settle it. When a missing seat returns, add it to the user file or name it in the ask. No other change is needed.
