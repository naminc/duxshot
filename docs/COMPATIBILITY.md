# Browser compatibility and limits

| Environment | Coverage |
| --- | --- |
| Playwright Chromium on Windows | Desktop workflows, visual regression, offline reopening, and network inspection |
| Playwright Firefox on Windows | Desktop editing, recovery, and raster export |
| Playwright WebKit on Windows | Desktop editing, recovery, and raster export |
| Playwright WebKit iPhone viewport | Responsive layout and mobile controls |
| Physical iPhone, iPad, Android, macOS Safari, and lower-memory devices | Separate device testing remains open |

Browser automation uses representative Playwright browsers and simulated mobile viewport settings. Use a current browser with Canvas 2D, IndexedDB, and the Web Crypto API available on a secure origin.

- PNG, JPEG, WebP, and GIF import are supported. Animated input is flattened. SVG import accepts self-contained shapes and basic gradients, then rasterizes them.
- PNG and JPEG are the most portable exports. WebP and clipboard image export depend on browser encoder and permission support.
- A single image is limited to 24 MB and 24 megapixels. Raster exports have an 8,192-pixel side limit and a 24-megapixel default budget, with a 16-megapixel budget on devices identified as lower memory. Browser limits can be lower.
- A project can contain up to 72 megapixels of decoded image assets across its layers.
- Custom export dimensions preserve the canvas aspect ratio and leave transparent margins on compatible formats or white margins on JPEG.
- SVG export covers solid, linear, radial, or transparent backgrounds with vector shapes. Images, code, typography, effects, and redactions use raster export.
- Browser mockups require an imported screenshot. The URL control styles the frame.
- Offline editing depends on which routes, font subsets, languages, themes, and artwork have previously loaded. Service worker installation and browser storage retention depend on browser settings.
- The perspective control tapers raster screen content. Device shells use affine transforms, so their exterior geometry stays consistent during editing.

## Local performance measurements

The production static preview was measured in Playwright Chromium on Windows. Each value is the median of three fresh browser contexts. The server was local and sent uncompressed files, and the service worker was disabled for these cold-start measurements. The mobile profile used a Pixel 7 viewport and 4× CPU throttling. These results describe the local test setup. Field measurements and physical mobile device measurements remain open.

| Metric | Desktop | Simulated mobile |
| --- | ---: | ---: |
| Landing largest contentful paint | 176 ms | 684 ms |
| Initial layout shift sum | 0.00058 | 0 |
| Landing resource transfer | 1,008 KiB | 1,008 KiB |
| Editor canvas visible | 471 ms | 2,240 ms |

Run `node scripts/measure.mjs` with the static preview running to reproduce this measurement.
