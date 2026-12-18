# Integrations

**Analysis Date:** 2026-12-18

## Browser platform

- Camera capture uses browser media APIs through `src/camera/capture.ts` and `src/camera/useMonitor.ts`.
- Video frames are processed locally; no application backend is present in the repository.
- Web Audio readiness cues are implemented in `src/audio/cues.ts`.
- Canvas overlays and preview rendering are coordinated by `src/rendering/coordinates.ts` and UI components.

## Local persistence

- IndexedDB is accessed through `src/storage/database.ts` using `idb`.
- Preferences, calibration, sessions, and saved shots remain scoped to the browser origin.
- `src/storage/export.ts` creates user-controlled exports; deletion is exposed from the settings UI.

## OCR

- Club scanning uses Tesseract.js in an OCR worker path.
- `scripts/ocr.mjs` copies/prepares the English model and WebAssembly assets for local/offline use.
- The OCR model is intentionally local and does not require a cloud OCR service.

## Companion mode

- `peerjs` supplies signaling through PeerJS Cloud by default.
- The companion feature exchanges data over WebRTC, with relay support described in `README.md`.
- `scripts/companion.mjs` tests two Chromium contexts and can target a local PeerServer/TURN fixture.

## Deployment and security boundaries

- The app is a static site and can be served by any HTTPS-capable static host.
- Camera access requires localhost or a secure origin.
- TLS keys/certificates are supplied through environment variables for local preview and are kept outside the project.
- No analytics, user account, database server, or application API client is present.
