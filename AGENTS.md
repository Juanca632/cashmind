# cashmind

Personal budgeting app for Android. The user records what they earn, save and spend each month, sets one savings percentage as the plan, and sees how much money is available.

## Project rules

- **Privacy first:** all financial data stays on the device; the one exception is Android's encrypted auto backup to the user's Google account (`android.allowBackup`). No bank credentials, no open banking, no backend unless explicitly decided.
- **Keep it simple:** build only what the current change needs. No speculative abstractions, layers or libraries "for later".
- **Android first.** iOS is out of scope for now.
- **Money:** amounts are in the one currency chosen in Settings (EUR by default, or USD or COP); changing it never converts stored amounts. Never use floating point for money; store integer hundredths (cents).
- **Language:** all code, comments, docs, specs and commit messages in English.
- **Planning:** work takes one of two paths. Project principles are in `.specify/memory/constitution.md`.
  - **Feature** (something new, or a change to how money is counted): planned with GitHub Spec Kit (`.specify/`, `specs/`) using `/speckit-specify`, `/speckit-plan` and `/speckit-tasks`, then `/speckit-implement` and `/speckit-converge`. Keep specs short and state what is out of scope; break work into small tasks that can each be verified on the phone or with a test.
  - **Small change** (a tweak to existing behavior or UI, wording, a fix; if it fits in a couple of lines of a baseline spec, it is small): no Spec Kit. On its own branch (`fix/<name>` or `feat/<name>`), edit the affected baseline spec directly, implement, have the `test-writer` cover only the changed scenarios, and have the `code-reviewer` review the diff against that baseline spec.
- **Branches:** only `main` and `develop` are long-lived. Each piece of work gets its own branch made from an up-to-date `develop` (for example `feat/018-<name>`), which is merged into `develop` and then deleted, locally and on GitHub. Releases go through a pull request from `develop` to `main`, merged with a merge commit (not squash) so every commit reaches the release tagging; after it merges, `develop` is brought level with `main` again.
- **Current behavior:** `specs/001-expenses`, `specs/002-income-plan` and `specs/003-month-browsing` are baseline specs. A feature that changes that behavior must update the affected baseline spec in the same change.
- **Architecture:** code lives in `src/features/<feature>` (rules, repository, service, hooks, components, screens), `src/db` and `src/shared`. All writes go through a feature's service. Screens read through hooks, repositories check the format of what they read, and features do not import each other (only `home` combines them). `npx expo lint` enforces these boundaries.
- **Styles:** spacing, sizes, radii, opacities, icon sizes and border widths come only from the tokens in `src/shared/theme/theme.ts` (`Layout`, `Size`, `Radius`, `Opacity`, `IconSize`, `BORDER_WIDTH`), text from `ThemedText` types, and controls from the shared components in `src/shared/ui` (`Button`, `Pill`, `Card`, `LinkButton`, `ScreenScroll`, `MessageScreen`). Never put a plain number, a sum of spacing values or a raw `Spacing` value in a screen or component; add a token instead. `npx expo lint` enforces this.
- **Testing:** three levels are required. Unit tests for rules and calculations; integration tests that render the real routes with the real services and repositories on the test database and follow whole journeys across screens; E2E runs of the main journeys on the real app (Android emulator) before any release or APK. E2E is a small smoke suite of two scripted Maestro flows in `.maestro/` (see its README) that covers only what Jest cannot see (real database across a restart, native date picker, keyboard over buttons, back button); each flow checks several of these to avoid repeated launches. It runs on the emulator with `scripts/e2e.sh`, each flow from cleared app data, on the release candidate: the production APK built from `develop` after the version bump. An upgrade check from the previous release APK (`.maestro/upgrade/`) runs only when `src/db/migrations.ts` changed since the last release, and the look and dark-mode check covers only the screens changed since the last release (all main screens when `src/shared/theme` or `src/shared/ui` changed). Only if it passes is `develop` merged into `main`, and that same tested APK is the one uploaded to the release; it is never rebuilt. Every test, unit tests and Maestro flows included, is written by the `test-writer` subagent from the specs, independently of the implementation; the main agent never writes tests. A feature that changes a main journey updates or adds its flow in the same change. E2E runs are done by the `e2e-tester` subagent, which runs the Maestro flows and then checks by eye only what a script cannot judge (look, dark mode, wrapped text).
- **Code health:** after a large change or before a release, the `quality-auditor` subagent audits the whole repository (unused code, deprecated APIs, outdated names, docs drift). The `code-reviewer` still reviews every feature before commit.
- **Database changes:** every change is a new step in `src/db/migrations.ts`, with its structure added to `src/test-support/released-schemas.ts` and a test that upgrades sample data. A released step is never edited, and a migration must never delete user data to recover from a failure. From v1.0.0 no migration deletes user data; before v1.0.0 a step may drop the data of a removed feature when its spec says so and the developer approved it.
- **History:** the OpenSpec specs and archived changes are kept read-only in `docs/openspec-archive/`.

This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npm run demo                # same, with six months of invented data in a separate database
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
