# Stack

**Analysis Date:** 2026-12-18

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
