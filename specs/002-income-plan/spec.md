# Feature Specification: Income Plan

**Feature Branch**: `002-income-plan` (baseline, no branch)

**Created**: 2026-11-07

**Status**: Implemented

**Input**: Migrated from the OpenSpec `income-plan` capability; simplified by `008-simple-plan`; updated by 017-entry-and-daily-budget, 024-currency, 026-pocket-spending, 030-split-savings, 031-pocket-moves-only, 032-whole-pesos, 034-available-money and 035-carry-over. History is in `docs/openspec-archive/`.

This is a baseline spec: it describes the current behavior of the app and is kept up to date when a later feature changes that behavior.

## Purpose

The plan is one number: the whole percentage of each month's recorded income the user wants to save. From it and the month's entries the app shows how far the month's savings are from the goal; what is available is Main's money not yet spent or saved, carried from month to month like a bank account.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Income comes from what is recorded

**Implements**: FR-001

**Acceptance Scenarios**:

1. *Month's income*: **When** the user records incomes of 2000,00 € and 500,00 € in a month, **Then** that month's income is 2500,00 €
2. *No income yet*: **When** a month has no income, **Then** home says "Add this month's income" and offers repeating the most recent earlier month's total

---

### User Story 2 - One percentage for every month

**Implements**: FR-002, FR-003

**Acceptance Scenarios**:

1. *Default*: **Given** no saved plan, **When** a month's income is 2000,00 €, **Then** its savings goal is 400,00 € (20 %)
2. *Any income*: **Given** a plan of 30 %, **When** a month's income is 800,00 €, **Then** its goal is 240,00 €
3. *Rounding*: **Given** a plan of 20 %, **When** the income is 1000,01 €, **Then** the goal is 200,00 €

---

### User Story 3 - Available

**Implements**: FR-004

**Acceptance Scenarios**:

1. *Normal month*: **Given** 20 % and an income of 2000,00 €, **When** 150,00 € are saved and 900,00 € spent, **Then** home shows savings 150 € of 400 € with the goal bar a little over a third full and "250,00 € more to reach your goal", spent 900,00 € and 950,00 € available
2. *Overspent*: **Given** 20 % and an income of 1000,00 €, **When** 100,00 € are saved and 1000,00 € spent, **Then** the month card turns red and shows -100,00 € available; it is green again once available is 0 or more
3. *Saved above the goal*: **Given** 20 % and an income of 2000,00 €, **When** 600,00 € are saved and 900,00 € spent, **Then** the block says "Goal reached" with a full bar and 500,00 € are available
4. *Not all saved*: **Given** a goal of 1325,00 €, **When** 1300,00 € are saved, **Then** the 25,00 € not saved stay in available (see 034)

---

### User Story 4 - Change the plan

**Implements**: FR-005, FR-006

**Acceptance Scenarios**:

1. *Preview in euros*: **Given** this month's income is 2000,00 €, **When** the user types 30 on My plan, **Then** it shows 600,00 € before saving
2. *Applies from now on*: **Given** 20 % saved in July and today in November, **When** the user saves 30 %, **Then** November onwards use 30 % and July to October keep 20 %
3. *Same month twice*: **When** the user saves twice in the same month, **Then** the latest value is used and no past month changes
4. *Invalid*: **When** the field is empty or not a whole number from 0 to 100, **Then** the plan cannot be saved
5. *Leaving with changes*: **Given** an unsaved percentage, **When** the user leaves, **Then** the app asks before discarding it

---

### User Story 5 - Errors, unreadable data and updates

**Implements**: FR-007, FR-008, FR-009

**Acceptance Scenarios**:

1. *Failed save*: **When** the plan cannot be saved, **Then** a message explains it and the screen stays open
2. *Unreadable plan*: **Given** a stored plan has the wrong format, **When** the user opens home or My plan, **Then** the screen says some data could not be read and no data is changed
3. *Update that cannot be applied*: **Given** the database cannot be updated, **When** the user opens the app, **Then** a message says the data is safe, instead of the app closing

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001** (Income comes from what is recorded): A month's income SHALL be the sum of its income entries (see 001). The plan SHALL NOT store an income.
- **FR-002** (One percentage): The plan SHALL be one whole percentage from 0 to 100. With no saved plan every month uses 20 %.
- **FR-003** (Savings goal): A month's goal SHALL be its percentage of that month's income, rounded down to the cent, or to the whole peso in Colombian peso (see 032).
- **FR-004** (Available): Home SHALL always show what is available = what earlier months carried in + income + money moved into Main from pockets − expenses − what was saved; the goal is never taken out (see 034). What a month carries in is the same sum over everything recorded before it, so a month that ended short carries its shortfall on; editing an earlier month changes every later one (see 035). When the selected month has income, home SHALL also show the income, what was saved against the goal and what was spent. Only moves into Main stored by earlier versions exist, as new ones can no longer be made (see 028, 031). It can be negative. Income and Spent are tiles; savings are one wide block under them, which filters home's list like the tiles (see 001 FR-009). With a goal above 0 it shows saved of goal and a bar filled to saved ÷ goal (full at most), and a line: "<goal − saved> more to reach your goal" in the current month while saved is below the goal, "Goal reached" once it reaches it, nothing in a past month below the goal; with a 0 % plan it says "No goal" and has no bar. The month card is red while available is below 0 and green otherwise (added by 012-polish). In the current month, while available is above 0, the card also says what can be spent per day: "≈ X / day · N days left" with N the days left including today and X = available ÷ N rounded down to the cent, or "Today: X" on the last day (added by 017). A month with no income still shows what is available, with the line "Add this month's income" in place of the daily budget, and offers adding income or repeating the most recent earlier month's total as one income with the note "Monthly income", dated today, or the month's last day in a past month. Below the tiles (titled "Overview"), a "Spending pace" chart SHALL show the month's expenses added up day by day against a straight pace line from the month's repeating expenses to what was carried in plus income plus money moved into Main minus what was saved, with a sentence comparing them in the current month (see 019); its title has a "See trends ›" link to the last six months side by side (see 020). Expenses paid from a pocket are left out of every one of these figures (see 026).
- **FR-005** (Plan screen): My plan SHALL show the percentage and, while typing, the goal in the selected currency for this month's income (or, with no income yet, ask for it), and SHALL save it. Leaving with unsaved changes SHALL ask before discarding them. It SHALL also list the income and expenses that repeat every month (savings never repeat, see 030), with the sum of the monthly expenses as "Fixed costs", and let the user add, change or stop a monthly entry (see 018). It is not offered from past months.
- **FR-006** (Plan history): Saving SHALL apply from the current month onwards; every past month keeps the percentage that applied to it. Saving again in the same month replaces that month's version.
- **FR-007** (Changes that cannot be saved): The system SHALL validate the percentage before storing it, and SHALL show a message and keep the screen open when the save is rejected or fails.
- **FR-008** (Unreadable data): The system SHALL check the format of the plan data it reads and, when it is wrong, SHALL say that some data could not be read instead of showing figures. It SHALL NOT change or delete the data.
- **FR-009** (App updates): The system SHALL update the on-device database when a new version needs it and show a message saying the data is safe if the update cannot be applied. Data SHALL stay only on the device.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Every acceptance scenario above holds in the app.
