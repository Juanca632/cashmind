# Implementation Plan: Carry over

**Branch**: `feat/035-carry-over` | **Date**: 2026-11-28 | **Spec**: [spec.md](./spec.md)

## Summary

A new repository read `getEntriesBefore(db, month)` (entries dated before the month's 1st) and hook `useEntriesBefore(month, refresh)` feed a pure rule `carriedInto(entriesBefore, moves, month)` in `src/features/home/month-summary.ts`, which reuses `countsInMonth` so pocket expenses are left out in one place. `monthFigures` takes the carried amount and adds it to `available` (`MonthSummary.carried` is exposed). Home and the spaces sheet load the entries before the month; home's hero always shows Available, with "Add this month's income" as its line and the pills while the month has no income. No storage change.

## Technical Context

TypeScript, Expo SDK 58, expo-sqlite (unchanged, no migration), Jest + RNTL, Android.

## Constitution Check

| Principle | Result |
| --- | --- |
| II. Simple | Pass. One sum over stored entries; no new table, cache or library. |
| IV. Money | Pass. Integer cents. |
| Baseline specs | 002 (Purpose, FR-004) and README updated. |
| Migrations | None. |

## Files

- `src/features/entries/repository.ts`, `src/features/entries/hooks/use-entries-before.ts` (new)
- `src/features/home/month-summary.ts`: `carriedInto`, `monthFigures(…, carriedCents)`, `MonthSummary.carried`
- `src/features/home/screens/home-screen.tsx`, `src/features/home/components/space-selector.tsx`
- `specs/002-income-plan/spec.md`, `README.md`

## Research

- **Sum in SQL vs in a rule**: a rule over loaded entries keeps the "what counts" logic (`countsInMonth`, moves into Main) in one place and is unit-testable; the data is small. Chosen.
- **Store a balance per month**: rejected; it would need a migration and could drift from the entries.
