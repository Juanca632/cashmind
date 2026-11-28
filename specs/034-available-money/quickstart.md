# Quickstart: Available money

## Checks

```bash
npx expo lint
npx tsc --noEmit
npx jest --maxWorkers=2
```

## On the phone (dev server: `npx expo start`)

1. Settings in EUR, plan 20 %. Add 2000,00 € income this month → hero "Available 2000,00 €"; Savings block "0 € of 400 €", "400,00 € more to reach your goal", not tappable, no Split strip.
2. Save 300,00 € into a pocket → Available 1700,00 €; line "100,00 € more to reach your goal".
3. Save 100,00 € more → "Goal reached", full bar; Available 1600,00 €.
4. Spend 50,00 € → Available 1550,00 €; daily budget = 1550,00 € ÷ days left.
5. Change the plan to 30 % → Available unchanged; line "200,00 € more to reach your goal".
6. Open the spaces sheet → the Main row shows the same Available figure.
7. Previous month → saved of goal and bar; no "more to reach" line.

## E2E

Maestro flows 01, 03 and 04 assert the hero figure; they run on the release candidate as usual (`.maestro/README.md`).
