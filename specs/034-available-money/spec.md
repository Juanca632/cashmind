# Feature Specification: Available money

**Feature Branch**: `feat/034-available-money`

**Created**: 2026-11-28

**Status**: Implemented. Later changed: the Savings block filters home's list like the income and spent tiles (001 FR-009), so it is tappable again.

**Input**: User description: "Replace the savings reservation with one rule. The main home figure is renamed from 'Left to spend' to 'Available' and is Income − Spent − Saved (money actually put into pockets this month); the savings goal is no longer subtracted. The goal stays only as progress in the Savings block. Remove the 'X to split' card and the Split screen entirely (saving is done with the normal Save action). Daily budget and pace are computed from Available."

## Why

Today the goal is taken out of left to spend before it is saved, so money the user chose not to save (for example 25 € after saving a round 1300 €) cannot be spent, and the "to split" card pushes one way of saving. With this change the month's money is the user's until they put it in a pocket; the goal only tells them how far they are.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Available is the money not yet spent or saved (Priority: P1)

**Independent Test**: With a 20 % plan, record 2000,00 € of income this month and open home; then save and spend.

**Acceptance Scenarios**:

1. *Nothing saved*: **Given** a 20 % plan and 2000,00 € of income with no savings or expenses, **Then** the hero card is titled "Available" and shows 2000,00 € (the 400,00 € goal is not taken out)
2. *Round saving*: **Given** a 1325,00 € goal, **When** the user saves 1300,00 € and spends 500,00 € of a 6625,00 € income, **Then** Available is 4825,00 €; the 25,00 € not saved can be spent
3. *Saved above the goal*: **Given** 2000,00 € income and a 400,00 € goal, **When** 600,00 € are saved and 900,00 € spent, **Then** Available is 500,00 €
4. *Negative*: **Given** 1000,00 € income, **When** 300,00 € are saved and 900,00 € spent, **Then** Available is -200,00 € and the card is red; it is green again once Available is 0 or more
5. *Old moves into Main*: **Given** a stored move of 50,00 € into Main this month (from an earlier version), **Then** it still adds 50,00 € to Available
6. *Pocket expenses*: an expense paid from a pocket still changes no month figure, Available included

---

### User Story 2 - The goal is shown as progress only (Priority: P1)

**Independent Test**: With a 1325,00 € goal this month, save in steps and look at the Savings block.

**Acceptance Scenarios**:

1. *Below the goal*: **Given** 1300,00 € saved of a 1325,00 € goal, **Then** the Savings block shows "Savings" and "1300 € of 1325 €", a bar almost full, and a soft line "25,00 € more to reach your goal" (tapping it filters home's list, see 001 FR-009)
2. *Reached*: **Given** saved is 1325,00 € or more, **Then** the bar is full and the line says "Goal reached"
3. *No goal*: **Given** a 0 % plan, **Then** the block shows what was saved and "No goal", without a bar or line
4. *Past month*: in a past month the block shows saved of goal and the bar, and "Goal reached" or nothing (no "more to reach" line)
5. *No split*: the "X to split" strip, the "✓ In N pockets" text and the Split screen no longer exist; savings are recorded with Save (in a pocket or from the entry form) as today

---

### User Story 3 - Daily budget and pace follow Available (Priority: P2)

**Acceptance Scenarios**:

1. *Daily budget*: **Given** the current month with 10 days left (today included) and 1000,00 € Available, **Then** the card says "≈ 100,00 € / day · 10 days left"; on the last day "Today: X"; nothing while Available is 0 or less
2. *Pace line*: the Spending pace line ends at income + stored moves into Main − what was saved this month, so saving more lowers it and the goal alone does not

---

### Edge Cases

- **Saving changes Available at once**: recording, editing or deleting a saving changes Available by the same amount; changing the plan percentage changes only the goal and the progress, never Available.
- **Income changes later**: Available and the "more to reach" line follow the new income at once.
- **Colombian peso**: Available, the line and the daily budget use whole pesos as today (032).
- **Trends**: "Goal reached in X of the last N months" keeps comparing saved with each month's goal.
- **Accessibility**: the hero reads "Available: <amount>", like the other hero figures; the progress line reads as text.
- **Fixed costs above the end**: when the month's repeating expenses are more than income + moves − savings, the pace line stays flat at the fixed costs, as before (019).

## Requirements *(mandatory)*

- **FR-001** (Available): When the selected month has income, home's hero card SHALL be titled "Available" and show income + money moved into Main from pockets − expenses − the month's savings. It can be negative; the card is red below 0 and green otherwise. The goal SHALL NOT be subtracted.
- **FR-002** (Goal progress): The Savings block SHALL show saved of goal with a bar filled to saved ÷ goal (full at most) and, in the current month, "<goal − saved> more to reach your goal" while saved is below the goal, or "Goal reached" once it reaches it (past months: "Goal reached" or no line). With a 0 % plan it shows what was saved and "No goal". Tapping it filters home's list like the tiles (001 FR-009).
- **FR-003** (No split): The "to split" strip, "✓ In N pockets" and the Split screen SHALL be removed.
- **FR-004** (Daily budget and pace): The daily budget SHALL be Available ÷ days left (today included), rounded down to the cent or whole peso, shown only while Available is above 0. The Spending pace line SHALL end at income + moves into Main − the month's savings.
- **FR-005** (Baseline specs): `specs/002-income-plan` (Purpose, User Story 3, FR-004, and "left to spend" wording) and `specs/001-expenses` FR-011 and FR-013 (no split) MUST be updated, and the README's "Left to spend" and "Daily budget" lines. `specs/030-split-savings` is marked as superseded by 034 for its Savings block strip and Split screen (its removal of repeating savings stays).

## Success Criteria *(mandatory)*

- **SC-001**: Available always equals income + moves into Main − expenses − savings for the month, to the cent, whatever the goal.
- **SC-002**: Money the user chooses not to save is always shown as Available; no figure hides it.
- **SC-003**: The user can see how far they are from the goal on home without any tap.

## Assumptions

- No database change and no migration; stored entries, pockets, moves and plans stay as they are.
- Repeating savings stay removed (030); saving is done only with Save.
- The Savings block keeps its current look (tint, bar) minus the strip; it uses the existing shared components.

## Out of Scope

- Category budgets.
- Any change to pockets, moves or the entry form.
- Reminders or prompts to save.
- Renaming anything outside home's hero card and the specs/README text that describe it.
