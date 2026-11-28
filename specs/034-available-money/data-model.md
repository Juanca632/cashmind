# Data model: Available money

No stored data changes and no migration.

## MonthSummary (derived, in memory)

| Field | Before | After |
| --- | --- | --- |
| income | sum of income entries | same |
| saved | sum of savings entries | same |
| spent | sum of expenses not paid from a pocket | same |
| goal | percent of income, rounded down to the unit | same (used only for progress and Trends) |
| left → **available** | income + movedIn − spent − max(goal, saved) | income + movedIn − spent − saved |

Derived from `available`: daily budget (`dailyAllowance`), the pace line end (`available + spent`), the Main row figure in the spaces sheet, and the red/green month card.
