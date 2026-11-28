# Maestro smoke flows

A slim smoke suite (two flows, about 3 minutes) run with [Maestro](https://maestro.mobile.dev) on the **release APK** (the same production build that is published). Jest covers behavior and every acceptance scenario; these flows only check what Jest cannot see on a real device: the real database across restarts, the Android calendar, the keyboard and the back button, and the confirm dialogs.

## The flows

- `01-core-journey.yaml`: first income; a monthly expense with a note, submitted with the keyboard still open; two pockets with a saving each; edit an amount and delete an entry through the dialog (cancel once, confirm once); a Move between the two pockets, tapped with the keyboard open; then an app restart (stopApp + launchApp without clearing) and a check of Available, the Activity row, the pocket balances in the spaces sheet (closed with the hardware back) and the monthly expense under "Every month" in My plan. Plan, months, categories and recurring rules are covered by Jest on the real SQL, not here.
- `02-entry-form-native.yaml`: the native date picker (pick, cancel), the back button asking "Discard changes?" (Keep editing / Discard) and a long grouped amount. The e2e-tester runs it with dark mode on (`adb shell cmd uimode night yes`, and `night no` afterwards).

Both flows take screenshots (`takeScreenshot`) of home, the entry form with the keyboard, the Move screen and My plan (flow 01) and of the form, calendar, dialog and long amount in dark mode (flow 02), for the e2e-tester to judge by eye.


## When to run

Before each release, on the release candidate: after the version is bumped on `develop`, build the production APK from `develop` and run these flows on it. If they pass, merge `develop` into `main` and upload that same APK to the release the CD creates; never rebuild it. If a flow fails, fix it on `develop`, build a new APK and run the flows again.

## Prerequisites

- An Android emulator running (never a real phone: every flow clears the app's data).
- No other build of the app installed. Uninstall it first, on the emulator only: `adb uninstall com.juancrestrepo.cashmind`.
- Install the release APK: `adb install <path-to-apk>`.
- Maestro on the PATH (`$HOME/.maestro/bin`).

## Run

```bash
MAESTRO_OPTS=-Xmx512m maestro test .maestro/
```

One flow: `MAESTRO_OPTS=-Xmx512m maestro test .maestro/01-core-journey.yaml`.

## Upgrade check (by hand, only when the database changed)

Run it only when `src/db/migrations.ts` changed since the last release; it is not part of the normal run (`config.yaml` only picks top-level files).

1. Install the previous release APK on the emulator and run `maestro test .maestro/upgrade/seed.yaml` (income, an expense, two pockets with a saving each and a move between them).
2. Install the release candidate over it: `adb install -r <rc.apk>` (the data stays).
3. Run `maestro test .maestro/upgrade/verify.yaml`: the same data and figures must be there.

## Notes

- Every flow starts from empty data (`subflows/launch-clean.yaml` clears the app state), except `upgrade/verify.yaml`, which must keep it. The restart in flow 01 does not clear it, on purpose.
- Flows use the emulator's real date and no hard-coded dates.
- Flows assume the emulator has no screen lock, so the app lock (023) never shows. The lock itself is checked by hand with a PIN (`specs/023-settings-app-lock/quickstart.md`); clear the PIN afterwards.
- Amounts use a no-break space before "€" and a narrow no-break space as thousands separator, so the flows match them with `.`.
- `subflows/` holds shared steps (launch-clean, add-first-income, add-entry, save-to-new-pocket, show-main, replace-text).
