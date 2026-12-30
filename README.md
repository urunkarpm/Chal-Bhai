# Chal Bhai

A local-first Android walking companion. No account, backend, or AI service.

## Implementation status

- React + TypeScript + Vite web shell.
- OpenUI React UI `0.20.8` integrated for the app's buttons, form inputs, dashboard card, and dark theme provider; existing local-first navigation and screen state remain in React (no chat backend or AI service is introduced).
- Phase 2 UI source: onboarding, home dashboard, alarm list/editor, walk session, result, and settings screens with responsive dark styling. OpenUI controls are used consistently for actions and form inputs; the home progress panel uses OpenUI Card and a branded OpenUI dark ThemeProvider.
- Phase 3 local persistence source: daily goal, alarms, selected tone URI, session history, snooze preference, onboarding state, and a date-keyed daily aggregate map are stored in browser local storage on the device.
- Phase 3 progress logic: local-calendar date keys, replacement (not additive) daily aggregates, goal progress, and consecutive-day streak calculation are implemented in a pure domain module. Unit tests cover local date boundaries, duplicate-source-safe replacement semantics, missing/invalid totals, goal completion, and streak continuity.
- Capacitor 9 app identity: `Chal Bhai` / `com.chalbhai.steps`.
- Android 16 (API 36) minimum; compile SDK 36.1 with min SDK 36 and target SDK 36 (Android 16+ devices).
- Kotlin alarm bridge source with exact-alarm permission checks and `setAlarmClock()` scheduling.
- User-selectable alarm tone via the Android ringtone picker.
- Foreground playback service, full-screen ringing activity, dismiss, and 15-minute snooze source.
- Local alarm registry with restoration after reboot, app replacement, clock/time-zone changes, and exact-alarm permission grant; snoozes use the same registry.
- Selected ringtone URI is stored locally by the native plugin and reused when a schedule omits a tone URI.
- Terrain intelligence source: route elevation is fetched from Open-Meteo's elevation API using up to 60 sampled GPS coordinates; the Walk screen shows an approximate elevation profile, current sampled altitude, smoothed ascent/descent, and high/low points. Terrain requests are made during an active walk only; 90 m DEM resolution means short slopes and stairs may not be represented.
- Mapcn walk map source: mapcn Map/MapMarker/MapRoute/MapControls components with five selectable OpenFreeMap styles (Dark, Liberty, Bright, Positron, Fiord), layered neon-glow route rendering, local MapLibre worker, and Capacitor/browser geolocation permission flow; GPS is only watched during an active unpaused walk.
- Phase 4 Health Connect source: read-only `READ_STEPS` permission, availability/permission checks, explicit permission request, and local-day `StepsRecord.COUNT_TOTAL` aggregation are implemented in `HealthConnectPlugin.kt`. Aggregation has no `DataOrigin` filter so Health Connect can deduplicate and include eligible on-device and connected-device steps. No raw step records are summed.
- Health Connect dependency is pinned to stable `androidx.health.connect:connect-client:1.1.0`; the generated app module also pins AndroidX Core/Core-KTX to `1.17.0` because Core `1.19.x` requires compile SDK 37, while the app targets Android 16 (API 36) and compiles against API 36.1.
- Known gaps: “Chal” on the native ringing screen does not yet launch the walk session; the current alarm UI schedules only the next occurrence rather than maintaining recurring schedules; the configured snooze duration is not yet passed to native Android; alarm playback timeout and OEM-specific behavior remain unverified.
- Walk UI has a live GPS map and in-memory route trace, but the session step counter still has no live sensor input. Phase 4 Health Connect totals are only refreshed when the app opens or the user taps Refresh; no background refresh is implemented. If Health Connect is unavailable or permission is denied, the app currently has no all-day fallback sensor source. Goal progress and streaks are now wired to stored daily totals but remain zero until a source provides data.
- Android platform generation/integration, compilation, and physical-device alarm verification are **pending**. Do not treat source presence as a working alarm.

## Requirements

- Node.js 24+
- Android Studio 2026.1.4 or newer
- Android SDK Platform 36 and Build Tools 36
- A physical Android 16+ phone for alarm validation

## Setup

```bash
npm install
npm run build
```

The Android platform and native bridge integration are generated reproducibly:

```bash
npx cap add android
node scripts/setup-android.mjs
npx cap sync android
npx cap open android
```

The setup script copies the Kotlin plugins, merges their manifest declarations, applies min, compile, and target SDK 36, adds the Health Connect SDK and coroutine dependencies, and pins AndroidX Core across all Android subprojects to the API-36.1-compatible 1.18.0 line. It is safe to run again after regenerating the Android platform.

The `.github/workflows/android-build.yml` workflow performs this integration on a clean runner, runs unit tests, and attempts a debug APK build. The web build workflow also validates OpenUI package installation, TypeScript, and Vite bundling. A successful CI build still does not replace the required physical-phone alarm and Health Connect tests.

## Phase progress

| Phase | Source status | Verification |
| --- | --- | --- |
| 1. Project setup + alarm plugin | Scaffold and native alarm source committed; integration gaps listed above | Not built or device-tested |
| 2. Theme + screens | Onboarding, home, alarms, walk, result, settings source committed | Not built or UI-tested |
| 3. Local storage + goal + streak | Local persistence plus daily-total/progress/streak domain logic and unit tests committed; daily totals are not yet populated by a real sensor or Health Connect source | 14 unit tests are defined; latest CI verification pending |
| 4. Health Connect steps | Read-only permission flow, availability checks, and local-day aggregate query source committed; no fallback sensor or background refresh yet | Not built, permission-flow tested, or device-tested |
| 5. Live step sensor + foreground service | Not started | Not tested |
| 6. Walk map | Mapcn map, GPS marker, and in-memory route trace implemented; route persistence and offline tiles are not implemented | Build verification pending; no physical-device GPS test |
| 7. Accessibility, tests, release | Initial keyboard and screen-reader improvements committed (skip link, focus visibility, progress semantics, named weekday controls, current-tab state, reduced-motion and forced-colors support); full audit/release hardening remains | Unit tests and CI builds pending; manual assistive-technology audit not done |

## Health data and privacy

- Chal Bhai requests read-only access to the Health Connect Steps data type. It does not write health records.
- Daily step totals are requested as an aggregate for the device's current local calendar day. Health Connect's aggregate API handles overlapping source records; the app must not sum raw records from phone, watch, or ring sources.
- Health Connect permission can be revoked by the user at any time. The app checks the grant before each read and must handle denial/unavailability without blocking walking or alarms.
- Step totals and app settings are stored locally in app storage. No account or app backend is used.
- Health Connect on-device step tracking is available on Android 14+ with SDK Extension 20+ after an app receives `READ_STEPS`; Android 16+ devices still need a compatible Health Connect provider/extension. See the official [step tracking guide](https://developer.android.com/health-and-fitness/health-connect/features/steps).

## Alarm behavior planned

- Use `AlarmManager.setAlarmClock()` for user-created clock alarms.
- Check exact-alarm access before scheduling and guide the user to system settings when needed.
- Persist alarms and the selected ringtone locally; restore alarms after reboot, app update, and wall-clock/time-zone changes.
- Never claim delivery is guaranteed after the user force-stops the app. Reopen the app to restore scheduling.
- Request notification permission on Android 13+ and use a full-screen alarm experience only where permitted by Android and Google Play policy.

## Version log

| Component | Selected version | Notes |
| --- | --- | --- |
| Capacitor | 9.x | Current major; Android build currently targets API 36. |
| OpenUI React UI | 0.20.8 | MIT; UI primitives and theme provider. |
| OpenUI React Lang | 1.4.3 | MIT; OpenUI UI runtime peer. |
| OpenUI React Headless | 0.20.8 | MIT; OpenUI UI peer dependency. |
| mapcn | Registry source | MIT; MapLibre map components copied into the app. |
| MapLibre GL JS | 6.x | Map rendering engine used by mapcn. |
| Capacitor Geolocation | 9.0.1 | Location is requested only for active walks. |
| Tailwind CSS | 4.x | Required styling utilities for mapcn source. |
| Android min SDK | 36 | Product requirement: Android 16+. |
| Android target SDK | 36 | Android 16 baseline for current build configuration. |
| Node.js | 24+ | Capacitor 9 requirement. |

## Verification log

Latest GitHub Actions run: all 7 earlier Vitest tests passed; 7 new elevation tests are now included and await CI verification, the web production build passed, and Capacitor Android generation/native integration/sync passed. Android Kotlin compilation also passed, but `:app:checkDebugAarMetadata` failed because transitive AndroidX Core 1.18.0 requires compile SDK 37 while this app compiles against API 36. The setup script first pinned Core in the app module only; CI showed that Capacitor's library module also needs the constraint. A later build showed that Core 1.17.0 lacks the `PictureInPictureProvider` API required by Capacitor 9. The current setup uses Core/Core-KTX 1.19.1 across all subprojects and compiles against API 37 while retaining min/target API 36. The latest CI run must verify this dependency alignment and the new accessibility/elevation changes. No APK is available yet. No emulator, Health Connect permission/data test, UI test, or physical-device alarm test has been performed. Record exact device, OS build, permission state, and result here after testing.


## Walk map

During an active walk, the elevation panel samples the recorded route and queries the Open-Meteo Elevation API. It displays an approximate terrain profile, estimated elevation at the latest sampled point, cumulative ascent/descent (ignoring small 3 m fluctuations), and high/low points. The request includes up to 60 route coordinates and is refreshed as the route grows. Elevation data is approximate at 90 m terrain resolution; it is not a barometric measurement and should not be used for safety-critical navigation. The API requires an internet connection.


The Walk tab uses the mapcn MapLibre component source with five user-selectable OpenFreeMap basemaps (Dark, Liberty, Bright, Positron, Fiord), chosen in Settings and saved locally. The walked path is rendered as a layered green glow with a bright centre line. Android requests location permission when a walk starts. On the web, starting a walk invokes browser geolocation, which prompts for permission; the site must be served over HTTPS or localhost. Location is watched only during an active unpaused walk; pausing the walk stops the GPS watch, and leaving the Walk tab clears it. GPS samples with accuracy worse than 60 metres are ignored, and route points are simplified to avoid recording tiny GPS jitter. The route is currently displayed in-memory during the active walk; it is not yet saved with session history.

OpenFreeMap permits commercial use and requires map attribution, which MapLibre displays on the map. Map tiles require an internet connection; step tracking should remain independent of map availability.

Mapcn installation reference: https://www.mapcn.dev/docs/installation
OpenFreeMap usage and attribution: https://openfreemap.org/quick_start/


## Accessibility work completed

The app now includes a keyboard skip link, visible focus indicators, forced-colors focus styling, reduced-motion handling, semantic daily-goal progress, descriptive labels for repeat-day controls, and current-page state on the bottom navigation. This is an initial accessibility pass, not a substitute for manual TalkBack, keyboard-only, large-text, contrast, and real-device testing.


## Live walking speed graph

The Walk screen includes a compact GPS-derived speed chart with current pace, session average, and peak speed. It samples reliable location fixes, smooths short-term variation, ignores low-quality or implausible jumps, and keeps a rolling chart history in memory for the active walk. Speed is an estimate from GPS movement, not a calibrated running sensor; it may be unavailable indoors or when location accuracy is poor. Pausing a walk also pauses GPS speed sampling.
