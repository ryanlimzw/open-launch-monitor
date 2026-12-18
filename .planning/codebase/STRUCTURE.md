# Structure

**Analysis Date:** 2026-12-18

## Repository layout

- `src/` contains application and domain TypeScript.
- `src/components/` contains React presentation and interaction components.
- `src/camera/` contains media stream and frame scheduling logic.
- `src/vision/` contains detection, candidate generation, readiness, and synthetic inputs.
- `src/tracking/` contains address, club, ball motion, and measurement graphs.
- `src/calibration/` contains mount and projection math.
- `src/physics/` contains flight simulation and constants.
- `src/storage/` contains IndexedDB access and export formatting.
- `src/settings/` contains preference defaults and hooks.
- `src/workers/` contains worker entry points and processing adapters.
- `src/tests/` contains Vitest unit and component tests.
- `scripts/` contains OCR preparation and browser smoke/companion checks.
- `public/` contains icons, illustrations, and generated OCR assets.

## Naming and organization

- Most modules use lower-camel or lower-kebab semantic filenames, e.g. `ballTracker.ts` and `frameCycle.ts`.
- React components use PascalCase filenames.
- Tests use the module or behavior name followed by `.test.ts` or `.test.tsx`.
- Pure calculations are generally kept in small modules and consumed by hooks/components.

## Important files

- `package.json` defines scripts and dependencies.
- `README.md` documents setup, safety, limitations, and device testing.
- `ENGINEERING.md` documents algorithms and engineering decisions.
- `src/types.ts` centralizes shared domain types.
- `src/index.css` contains global visual styling and layout primitives.
