<!-- GSD:project-start source:PROJECT.md -->

## Project

**OpenLaunch Monitor — Portrait DTL Expansion**

OpenLaunch Monitor is a browser-based, 60 fps golf launch monitor for camera-based practice. The existing product supports Side-On (Face-On) capture for open areas and home nets. This project extends it with a selectable Portrait Down-the-Line (DTL) capture mode for driving-range bays where lateral room is unavailable.

The DTL mode will prioritize full-flight observation, shot shape, and carry estimation by tracking outdoor flight for roughly 1–3+ seconds rather than relying on only a few early observations. Both modes share camera ingestion, timestamp handling, aerodynamics, persistence, history, and common results presentation while using mode-specific setup, calibration, tracking, solving, and confidence logic.

**Core Value:** Give golfers a practical phone-only launch-monitor workflow that adapts to the camera space they actually have, while being honest about uncertainty and preserving the existing Side-On experience.
<!-- GSD:project-end -->

<!-- GSD:stack-start source:codebase/STACK.md -->

## Technology Stack

## Runtime and language

- Browser-first progressive web application.
- TypeScript with strict compiler settings in `tsconfig.json`.
- React 19 rendered from `src/main.tsx`.
- Vite 7 provides development, production build, and preview servers.
- Node.js 22.12+ or 24 is documented in `README.md`.

## Dependencies

- `react` and `react-dom` provide the UI runtime.
- `tesseract.js` and `@tesseract.js-data/eng` provide local English OCR.
- `idb` wraps IndexedDB persistence.
- `peerjs` provides optional companion signaling and WebRTC data transport.
- `lucide-react` supplies UI icons.
- `vite-plugin-pwa`, Tailwind 4, and `@tailwindcss/vite` support the installable/offline presentation.

## Development and validation

- `npm run dev` starts Vite, after `scripts/ocr.mjs` prepares OCR assets.
- `npm run build` runs TypeScript, OCR preparation, and the Vite build.
- `npm test` runs Vitest.
- `npm run preview` serves `dist` for production-like checks.
- `scripts/smoke.mjs` and `scripts/companion.mjs` exercise Chromium flows.

## Configuration

- `vite.config.ts` is the central bundler configuration.
- `tsconfig.json` defines TypeScript project boundaries and compiler behavior.
- Environment files are ignored by `.gitignore`; private TLS material is explicitly excluded.
- OCR files are generated below `public/ocr/` and are ignored.

## Build output

- The application entry is `index.html` loading `/src/main.tsx`.
- Production assets are emitted to `dist/`.
- Static icons and the range illustration live in `public/`.

<!-- GSD:stack-end -->

<!-- GSD:conventions-start source:CONVENTIONS.md -->

## Conventions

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

<!-- GSD:conventions-end -->

<!-- GSD:architecture-start source:ARCHITECTURE.md -->

## Architecture

## Overall pattern

## Entry points

- `index.html` defines the document shell and root mount.
- `src/main.tsx` mounts the React tree and global CSS.
- `src/App.tsx` coordinates navigation, preferences, monitor lifecycle, history, and settings.
- `src/workers/vision.worker.ts` is the worker entry for frame processing.
- `scripts/smoke.mjs` and `scripts/companion.mjs` are external browser-test entry points.

## Processing flow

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

<!-- GSD:architecture-end -->

<!-- GSD:skills-start source:skills/ -->

## Project Skills

No project skills found. Add skills to any of: `.claude/skills/`, `.agents/skills/`, `.cursor/skills/`, `.github/skills/`, or `.codex/skills/` with a `SKILL.md` index file.
<!-- GSD:skills-end -->

<!-- GSD:workflow-start source:GSD defaults -->

## GSD Workflow Enforcement

Before using Edit, Write, or other file-changing tools, start work through a GSD command so planning artifacts and execution context stay in sync.

Use these entry points:
- `$gsd-fast` for a trivial task inline, with no subagents and no PLAN.md
- `$gsd-quick` for small fixes, doc updates, and ad-hoc tasks
- `$gsd-debug` for investigation and bug fixing
- `$gsd-execute-phase` for planned phase work

Do not make direct repo edits outside a GSD workflow unless the user explicitly asks to bypass it.
<!-- GSD:workflow-end -->

<!-- GSD:profile-start -->

## Developer Profile

> Profile not yet configured. Run `$gsd-profile-user` to generate your developer profile.
> This section is managed by `generate-claude-profile` -- do not edit manually.
<!-- GSD:profile-end -->
