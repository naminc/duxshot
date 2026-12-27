# DuxShot

[![Version](docs/badges/version.svg)](package.json)
[![Validate](https://github.com/naminc/duxshot/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/naminc/duxshot/actions/workflows/ci.yml)
[![Node.js ≥22](docs/badges/node.svg)](package.json)
[![TypeScript strict](docs/badges/typescript.svg)](tsconfig.json)
[![Website built with Next.js 16](docs/badges/website.svg)](https://shot.stackdux.com)

**Make every screenshot worth sharing.**

DuxShot is a local-first screenshot and composition studio by StackDux. Style screenshots and source code, add annotations or device frames, and export images for documentation, social posts, portfolios, and launches.

## Run locally

Requires Node.js 22 or newer and npm.

```sh
npm ci
npm run dev
```

Open `http://localhost:3000`. The landing page links to six modes in the shared Studio. English lives at `/` and Vietnamese at `/vi/`.

## Editing and export

- Pick, drop, or paste screenshot files. Use Layers to change selection, stacking, and visibility. The Inspector exposes the selected object and canvas settings.
- The catalog includes 24 editable templates, social presets, and original demonstration artwork. [Projects](http://localhost:3000/projects/) shows local compositions.
- Export PNG, JPEG, WebP, compatible SVG, a ZIP, or an editable `.duxshot` file. Clipboard image copying depends on browser support. Raster export uses the chosen output dimensions separately from canvas zoom.
- Use **Solid redaction** for sensitive content, and share the exported raster image. The project file retains original assets. Download project backups before clearing browser storage.

## Verify and build

```sh
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium firefox webkit
npm run test:e2e
```

`npm run build` produces the static site in `out/`. `npm run preview` serves it at `http://127.0.0.1:4173` with the production content security policy.
With the preview running, `node scripts/measure.mjs` measures cold-page LCP, initial layout shifts, resource transfer, and editor canvas availability.

- [Architecture](ARCHITECTURE.md)
- [Contributing](CONTRIBUTING.md)
- [Cloudflare Pages deployment](docs/DEPLOYMENT.md)
- [Browser matrix and limitations](docs/COMPATIBILITY.md)
- [Roadmap](docs/ROADMAP.md)
- [Third-party licenses](THIRD_PARTY_LICENSES.md)

Built by [naminc](https://naminc.dev).
