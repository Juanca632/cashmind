# Research: Available money

## Formula

- **Decision**: available = income + money moved into Main (old moves only) − expenses (not paid from a pocket) − savings of the month.
- **Rationale**: one predictable rule; money not saved stays spendable (developer, 2026-11-28).
- **Alternatives**: keep the reservation `max(goal, saved)` (today; hides unsaved money); show both figures (more to read, ambiguous).

## Name

- **Decision**: "Available".
- **Rationale**: the figure is money the user still has free to spend or save, not an allowance. Chosen by the developer.

## Split screen

- **Decision**: delete the route, screen, `split-savings.ts` and `addSavings`.
- **Rationale**: without a reserved amount there is nothing to split; Save on a pocket or the entry form already records savings. Keeping unused code breaks "keep it simple".
- **Alternatives**: keep Split reachable from the Savings block (rejected by the developer: harder app).

## Pace line end

- **Decision**: `spendingPace(counted, summary.available + summary.spent, …)`, i.e. income + moves − savings.
- **Rationale**: the line ends at what the month can spend in total under the new rule; the goal alone no longer lowers it.

## Progress line wording

- **Decision**: current month: "<goal − saved> more to reach your goal" while below, "Goal reached" once met; past month: "Goal reached" or nothing; 0 %: "No goal".
- **Rationale**: information only, as the developer asked; no nudging in past months that can no longer change.
