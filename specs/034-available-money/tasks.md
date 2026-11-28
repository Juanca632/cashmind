# Tasks: Available money

## Phase 1: Foundational

- [X] T001 Rename `MonthSummary.left` to `available` = income + movedIn − spent − saved (no `Math.max(goal, saved)`), and update its doc comments, in src/features/home/month-summary.ts

## Phase 2: User Story 1 - Available (P1)

- [X] T002 [US1] Hero titled "Available" reading `summary.available` (card red below 0), daily budget from `summary.available`, doc comments, in src/features/home/screens/home-screen.tsx
- [X] T003 [P] [US1] Main row of the spaces sheet reads `summary.available` in src/features/home/components/space-selector.tsx

## Phase 3: User Story 2 - Goal as progress (P1)

- [X] T004 [US2] `SavingsCard` takes `savedCents`, `goalCents`, `isCurrentMonth`: never a button; line "<goal − saved> more to reach your goal" (current month, below goal), "Goal reached" (saved ≥ goal), "No goal" (0 %), nothing in a past month below the goal, in src/features/home/components/savings-card.tsx
- [X] T005 [US2] Pass the new props from home and drop `toSplit`/`savedByPocket` in src/features/home/screens/home-screen.tsx
- [X] T006 [US2] Delete src/features/home/split-savings.ts, src/features/home/screens/split-screen.tsx, src/app/split.tsx and the `split` Stack.Screen in src/app/_layout.tsx
- [X] T007 [US2] Delete `addSavings`, `SavingShare` and their messages; reword `SAVINGS_NEVER_REPEAT` without "split", in src/features/entries/service.ts
- [X] T008 [P] [US2] Reword "split from home" comments in src/features/entries/screens/entry-screen.tsx, src/features/entries/screens/recurring-screen.tsx, src/features/entries/repository.ts

## Phase 4: User Story 3 - Daily budget and pace (P2)

- [X] T009 [US3] Pace line ends at `summary.available + summary.spent` (income + moves − savings) and its doc comment in src/features/home/screens/home-screen.tsx and src/features/home/month-summary.ts

## Phase 5: Docs and tests

- [X] T010 [P] Update baseline specs/002-income-plan/spec.md (Purpose, US3, FR-004, FR-005) and specs/001-expenses/spec.md (FR-011, FR-013); add a "Superseded by 034" note to specs/030-split-savings/spec.md
- [X] T011 [P] Update README.md "Left to spend" and "Daily budget" lines
- [X] T012 Tests by the `test-writer` subagent for 034-available-money: unit, integration (remove Split tests, "Available" instead of "Left to spend") and Maestro flows 01, 03, 04
- [X] T013 lint, tsc, jest (`--maxWorkers=2`); `code-reviewer`; fix BLOCKER/MAJOR

## Dependencies

T001 → T002–T009. T006/T007 after T005. T012 after T001–T011. T013 last. MVP: T001–T008.
