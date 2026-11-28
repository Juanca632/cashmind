# Tasks: Carry over

- [X] T001 `getEntriesBefore(db, month)` in src/features/entries/repository.ts and `useEntriesBefore(month, refresh)` in src/features/entries/hooks/use-entries-before.ts
- [X] T002 [US1] `carriedInto(entries, moves, month)`, `MonthSummary.carried`, `monthFigures(…, carriedCents)` adding it to `available` in src/features/home/month-summary.ts
- [X] T003 [US1] [US2] Home loads the entries before the month; hero always shows Available (red below 0), with "Add this month's income" and the pills while there is no income, in src/features/home/screens/home-screen.tsx
- [X] T004 [US3] Pace line end uses the new Available (home) and the spaces sheet's Main row includes the carry in src/features/home/components/space-selector.tsx
- [X] T005 [P] Update specs/002-income-plan/spec.md (Purpose, FR-004) and README.md
- [X] T006 Tests by the `test-writer` subagent for 035-carry-over (unit, integration, Maestro flows that assert Available or "Add this month's income")
- [X] T007 lint, tsc, jest (`--maxWorkers=2`); `code-reviewer`; fix BLOCKER/MAJOR
