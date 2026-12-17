# Seats

A seat is one model that writes a plan and, in a full council, judges the other plans. A seat maps onto the `target` of `delegate_task`.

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

## Two seats and three

The skill runs the same phases for any count of two or more. With two seats each judge reads one plan, and the lead is the only reader of both plans besides the authors. Each judge gives a soundness verdict on one plan, not a ranking, so there is no judge ranking to compare against. The synthesis note says so. With three, each judge reads two. When a missing seat returns, add it to the user file or name it in the ask. No other change is needed.
