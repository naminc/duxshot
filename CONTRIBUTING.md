# Contributing to DuxShot

Use Node.js 22 or newer. Install the lockfile with `npm ci` and start the site with `npm run dev`.

- Keep composition state in the versioned project schema and transient state in the editor UI.
- Share painter logic between preview and export. If a change adds a layer property, add it to the schema, renderer, inspector, and serialization coverage. Add a migration when changing stored data shapes.
- Add English and Vietnamese copy for new controls. Check keyboard focus, reduced motion, and touch-sized controls when editing interface components.
- Use original or appropriately licensed visual assets. Regenerate the license inventory after dependency or font changes with `node scripts/licenses.mjs`.
- Regenerate published composition previews with `node scripts/artwork.mjs` while the development server is running. Set `DUXSHOT_ARTWORK_ORIGIN` for a different port. Preview generation routes are available in development.
- Run linting, type checks, unit tests, the production build, and Playwright against the exported files before submitting a change.
