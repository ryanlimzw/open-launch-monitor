# Conventions

**Analysis Date:** 2026-12-18

## TypeScript and React

- TypeScript is used throughout application code; shared shapes are defined in `src/types.ts`.
- Components are functional React components and hooks encapsulate stateful browser behavior.
- UI event handlers are kept near the controls they update.
- Props are passed explicitly and feature components are composed in `src/App.tsx`.

## Domain code

- Pure geometry and physics functions are preferred for calibration and measurement.
- Units are normalized internally; `src/units.ts` handles display conversion.
- Frame and media timestamps are treated as meaningful inputs rather than assuming a fixed FPS.
- Detection results carry diagnostics/status data for the developer UI.

## State and persistence

- Browser state is kept in React hooks during a session.
- Durable preferences and shot data are written through `src/storage/database.ts`.
- Preference defaults and validation live in `src/settings/preferences.ts`.
- Changes that may race are queued/coalesced by the preferences hook.

## Errors and safety

- Browser and storage failures are caught at interaction boundaries and surfaced as UI errors.
- Capture actions require explicit user interaction and the README emphasizes physical placement safety.
- Estimates are labeled as simulations/heuristics and are withheld when calibration or evidence is insufficient.

## Formatting and maintenance

- Prettier is a development dependency.
- Generated and private files are excluded in `.gitignore`.
- Comments and README material document assumptions, thresholds, and limitations alongside implementation.
