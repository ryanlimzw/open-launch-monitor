# Architecture

**Analysis Date:** 2026-12-18

## Overall pattern

The system is a client-only React application with domain logic separated into feature folders. UI state and lifecycle orchestration are concentrated in `src/App.tsx`, while computational work is split between pure modules and workers.

## Entry points

- `index.html` defines the document shell and root mount.
- `src/main.tsx` mounts the React tree and global CSS.
- `src/App.tsx` coordinates navigation, preferences, monitor lifecycle, history, and settings.
- `src/workers/vision.worker.ts` is the worker entry for frame processing.
- `scripts/smoke.mjs` and `scripts/companion.mjs` are external browser-test entry points.

## Processing flow

1. Camera capture is started by `src/camera/useMonitor.ts`.
2. `src/camera/frameCycle.ts` schedules frames and timestamps them.
3. `src/workers/visionProcessor.ts` communicates with the vision worker.
4. `src/vision/ballTracker.ts` acquires and locally tracks the ball.
5. Candidate and trajectory modules produce observations for `src/tracking/graph.ts`.
6. `src/tracking/measurement.ts` derives launch and club metrics.
7. `src/physics/flight.ts` models the resulting flight.
8. `src/storage/database.ts` persists accepted shots and preferences.

## UI composition

- `src/components/` contains screen and interaction components.
- `src/components/Overlay.tsx` renders observations and correction affordances.
- `src/components/Results.tsx` and `src/components/FlightView.tsx` render estimates.
- Settings, companion, history, and capture views are selected by application state rather than a router dependency.

## Domain boundaries

- `src/vision/` handles image observations.
- `src/tracking/` handles temporal interpretation.
- `src/calibration/`, `src/rendering/`, and `src/units.ts` handle geometry and presentation transforms.
- `src/settings/` owns persisted preference behavior.
- `src/storage/` owns durable data and export concerns.
