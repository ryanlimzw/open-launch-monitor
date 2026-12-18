# Testing

**Analysis Date:** 2026-12-18

## Test framework

- Vitest 3 is invoked with `npm test`.
- React behavior is exercised with `react-test-renderer` and browser-oriented helpers.
- `fake-indexeddb` supports persistence tests without a real browser database.
- Playwright Core powers the Chromium smoke script in `scripts/smoke.mjs`.

## Test coverage areas

- Pure domain behavior: `src/tests/address.test.ts`, `ballTracker.test.ts`, `readiness.test.ts`, and `pipeline.test.ts`.
- Camera lifecycle and frame behavior: `camera.test.ts`, `frame-capture.test.ts`, `continuous.test.ts`, and `monitor-lifecycle.test.tsx`.
- UI flows: `continuous-ui.test.tsx`, `guidance-audio.test.tsx`, `preferences.test.ts`, and `search-region-ui.test.tsx`.
- Storage and data handling are covered indirectly through preferences and elevated-mode tests.

## Browser checks

- `scripts/smoke.mjs` builds/serves the app and checks demo tracking, offline reload, correction, save, export, and deletion.
- `scripts/companion.mjs` exercises host/viewer pairing with synthetic camera input.
- Device-only concerns such as camera permission, actual audio, and physical calibration still require manual testing.

## Test data and seams

- `src/vision/synthetic.ts` provides deterministic synthetic media for tests and demos.
- Worker boundaries are isolated through processing adapters so pure logic remains testable.
- IndexedDB is replaced with `fake-indexeddb` in test environments.

## Known limitations

- There is no evidence of a coverage threshold or CI workflow in the repository listing.
- Real mobile camera performance, browser permissions, PWA installation, and physical safety cannot be fully validated by unit tests.
- Accuracy claims require on-device validation; automated tests primarily verify behavior and math invariants.
