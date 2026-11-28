# Implementation Plan: Available money

**Branch**: `feat/034-available-money` | **Date**: 2026-11-28 | **Spec**: [spec.md](./spec.md)

## Summary

One rule change in `src/features/home/month-summary.ts`: `MonthSummary.left` becomes `available = income + movedIn − spent − saved` (no `Math.max(goal, saved)`). Home's hero is titled "Available"; the daily budget, the pace line and the Main row of the spaces sheet all read `available`, so they follow without extra logic. `SavingsCard` loses the Split strip and becomes a plain, non-tappable block with a progress line. The Split route, screen, `split-savings.ts` and `addSavings` are deleted. No storage change.

## Technical Context

**Language/Version**: TypeScript, React Native (Expo SDK 58, Expo Router)
**Primary Dependencies**: none new
**Storage**: expo-sqlite, unchanged (no migration)
**Testing**: Jest + React Native Testing Library (unit + integration on the test database), Maestro smoke flows
**Target Platform**: Android
**Project Type**: mobile app
**Scale/Scope**: one calculation, one component, one screen removed

## Constitution Check

| Principle | Result |
| --- | --- |
| I. Privacy | Pass. Nothing leaves the device. |
| II. Simple | Pass. One subtraction instead of a reservation; a screen and a helper module removed. |
| III. Android | Pass. |
| IV. Money | Pass. Integer cents; the formula only drops `Math.max`. |
| V. English | Pass. |
| Baseline specs | 002 (Purpose, US3, FR-004, FR-005 wording) and 001 (FR-011, FR-013) updated in this change; README too. |
| Migrations | None. |

Re-check after design: pass, no new layer or library.

## Project Structure

```text
specs/034-available-money/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md
└── tasks.md (next step)

src/features/home/month-summary.ts          # available = income + movedIn − spent − saved
src/features/home/screens/home-screen.tsx   # hero "Available"; pace end = summary.available; no Split props
src/features/home/components/savings-card.tsx   # progress line, never a button
src/features/home/components/space-selector.tsx # reads summary.available
src/features/home/split-savings.ts          # deleted
src/features/home/screens/split-screen.tsx  # deleted
src/app/split.tsx, Stack.Screen "split"     # deleted
src/features/entries/service.ts             # addSavings + SavingShare deleted; "never repeat" message no longer mentions split
src/features/entries/screens/entry-screen.tsx, recurring-screen.tsx, repository.ts  # comments that say "split from home"
README.md, specs/001-expenses, specs/002-income-plan, specs/030-split-savings (superseded note)
```

Tests (by `test-writer`, from the spec): update month-summary, daily-allowance, spending-pace unit tests; remove split-savings and split-service tests; update integration tests that expect "Left to spend" or the Split block (`src/__tests__/split-savings-test.tsx` and others using `expectLeftToSpend` / `savingsBlock`); update Maestro flows 01, 03, 04 (and keep the 01/03/05/06 scroll edits).

## Complexity Tracking

None.
