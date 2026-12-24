# DuxShot architecture

## Application and state

Next.js App Router builds the English and Vietnamese routes into static assets. Each locale has an explicit root layout, native document language, canonical metadata, and alternate URLs. next-intl provides scoped locale messages for the editor. All six mode routes load the same editor client bundle with mode-specific seed projects.

Zod validates the versioned composition document. Canvas dimensions, transforms, layer order, content, and asset references live in that document. Zustand and Immer hold the active composition and 36 undo snapshots with structural sharing. View transforms, selection, gestures, popovers, and filters are transient. Dexie stores projects, template copies, thumbnails, and autosaves. Updates use IndexedDB transactions and preserve newer timestamps. An imported project gets a fresh identifier.

## Canvas engine choice

Fabric.js provides interactive object classes, customizable controls, object serialization, and SVG export. Its object model suits applications that make Fabric’s document the primary model. DuxShot uses Konva for hit testing, node interaction, and selection handles. Its React integration maps interaction nodes directly to DuxShot layers and supports multi-node resizing and rotation. This lets the composition document remain independent from library serialization. [Fabric.js core concepts](https://fabricjs.github.io/docs/core-concepts/), [Konva Transformer documentation](https://konvajs.org/docs/react/Transformer.html)

The preview and raster export call the same Canvas 2D painter with separately sized surfaces. The preview uses a bounded backing buffer and a Konva overlay for handles, hit testing, snapping, and guides. The export renders directly to an offscreen canvas when available and uses a normal canvas fallback. The painter draws browser and device frames as original vector paths, then clips the screen content to the frame. The SVG serializer implements the compatible vector subset. A batch export renders jobs sequentially and sets a total memory budget for ZIP input.

## Assets and rendering

- The import worker validates dimensions before decode, rasterizes local image data, and releases the bitmap. The browser image element is the fallback. Self-contained SVGs use an allowlist of tags and attributes before rasterization. Project data URLs are checked against the actual raster signature and dimensions.
- Imported assets are referenced by ID. The project format serializes a snapshot with referenced images embedded. Import validates the schema, group graph, asset references, and image data. `deserialize` is the migration boundary for future versions.
- Shiki grammar and theme modules are loaded on demand. Fontsource supplies local fonts and script subsets. Export waits for fonts and code tokens. Background patterns and effects use seeded inputs.
- Blink, Gecko, and WebKit can encode different formats. DuxShot checks the resulting MIME type and returns a clear error for unsupported output. Pixel and dimension limits depend on the device.
- Preview, Studio, templates, project recovery, and image exports use same-origin application assets. Loading the app requests static scripts and fonts. Import, save, and export do not send image bytes to a server.

## Project format

`.duxshot` is JSON with a version number, canvas, background, layers, export preferences, and the associated raster assets. Layer groups are represented by validated parent IDs. All strings from a project are treated as content. URL labels are drawn as text, and image bytes are decoded using browser APIs.

## Service worker

The entry pages and install assets are precached. The service worker also caches visited pages and requested application resources. An update waits for the user to reload through the update notice. IndexedDB remains the source of project recovery. See the browser matrix for offline and export limits.
