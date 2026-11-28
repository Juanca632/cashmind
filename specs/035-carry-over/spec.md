# Feature Specification: Carry over

**Feature Branch**: `feat/035-carry-over`

**Created**: 2026-11-28

**Status**: Implemented

**Input**: User description: "When a month ends with money left in Available, it should stay in Available, like a bank account, so money adds up over the months. The savings goal is worked out only from the new month's income, never from what was left over."

## Why

Main works like the user's current account and pockets like savings accounts: pockets already keep their balance from month to month, Main does not. Today each month starts from zero, so money not spent or saved disappears from view.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - What is left carries into the next month (Priority: P1)

**Independent Test**: Record November with 2000,00 € income, 1500,00 € spent and 200,00 € saved, then open December.

**Acceptance Scenarios**:

1. *Carry*: **Given** November ends with 300,00 € available, **When** December has 2100,00 € income, 400,00 € spent and nothing saved, **Then** December shows 2000,00 € available (300 + 2100 − 400)
2. *Goal from new income only*: **Given** a 20 % plan and the same December, **Then** December's goal is 420,00 € (20 % of 2100,00 €), not counting the 300,00 € carried
3. *Negative carries too*: **Given** November ends with -100,00 €, **When** December has 1000,00 € income and nothing else, **Then** December shows 900,00 € available
4. *Over many months*: **Given** September ends with 50,00 €, October with 20,00 € of its own (income − spent − saved) and November with -10,00 € of its own, **Then** December starts with 60,00 € before its own entries
5. *Past months*: **Given** the user opens October, **Then** it shows October's Available as it stood at its end: what came in from September plus October's own figures
6. *Correcting the past*: **When** the user edits or deletes an entry of an earlier month, **Then** every later month's Available changes by the same amount
7. *Pocket expenses and old moves*: expenses paid from a pocket never count (026); money moved into Main by older versions counts in its month and so carries on like the rest

---

### User Story 2 - A month without income yet (Priority: P1)

**Independent Test**: With 300,00 € left from November and nothing recorded in December, open December.

**Acceptance Scenarios**:

1. *Shown at once*: **Then** the hero shows "Available" 300,00 € with the line "Add this month's income" and the "Add income" pill (and "Repeat <last income>" when there is one)
2. *Nothing ever recorded*: **Given** a new phone, **Then** the hero shows "Available" 0,00 € with the same line and pill
3. *Negative*: **Given** -100,00 € carried and no income yet, **Then** the hero shows -100,00 € and the card is red
4. *Overview*: the Overview tiles, Savings block and Spending pace stay hidden until the month has income, as today

---

### User Story 3 - Daily budget and pace include what was carried (Priority: P2)

**Acceptance Scenarios**:

1. *Daily budget*: **Given** 300,00 € carried, 2100,00 € income and 400,00 € spent with 10 days left, **Then** the card says "≈ 200,00 € / day · 10 days left"
2. *Pace line*: the Spending pace line ends at carried + income + moves into Main − savings
3. *Spaces sheet*: the Main row shows the current month's Available, carried amount included

---

### Edge Cases

- **Where it starts**: the first month with any entry starts from 0; months with nothing recorded pass their balance on unchanged.
- **Future-dated entries**: entries can only be dated up to today, so a month never includes entries after it.
- **Changing the plan or currency**: never changes what is carried (the goal is never taken out; amounts are not converted).
- **Trends**: unchanged; they compare each month's own income, spending and savings.
- **Drift**: forgotten expenses now add up over the months. A way to adjust Main to the bank's balance is out of scope.

## Requirements *(mandatory)*

- **FR-001** (Carried amount): A month's carried amount SHALL be the sum, over every entry dated before the month, of income minus expenses not paid from a pocket minus savings, plus every move into Main dated before the month. It can be negative.
- **FR-002** (Available): A month's Available SHALL be its carried amount + income + moves into Main − expenses not paid from a pocket − savings. The goal SHALL stay the plan's percentage of the month's own income only.
- **FR-003** (No income yet): A month without income SHALL still show "Available" with its amount, the line "Add this month's income" in place of the daily budget, and the Add income / Repeat pills; the card is red below 0.
- **FR-004** (Daily budget, pace, spaces): The daily budget and the pace line end SHALL use Available as defined in FR-002, and the spaces sheet's Main row SHALL show it.
- **FR-005** (Baseline specs): `specs/002-income-plan` (Purpose, FR-004) and the README SHALL be updated.

## Success Criteria *(mandatory)*

- **SC-001**: For any history, a month's Available equals all income + moves into Main − counted expenses − savings recorded up to the end of that month, to the cent.
- **SC-002**: The goal never changes because of money carried from earlier months.

## Assumptions

- No database change and no migration: the carried amount is worked out from stored entries and moves.
- A personal history (a few thousand entries) is small enough to add up when home opens.

## Out of Scope

- Adjusting Main's balance to match the bank.
- Carrying anything into pockets (they already keep their balance).
- Showing the carried amount as its own line or tile.
