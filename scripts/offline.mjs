import { createHash } from "node:crypto";
import { readFile, readdir, writeFile, copyFile } from "node:fs/promises";
import { join } from "node:path";

// Next.js on Windows emits segment payloads in nested folders while the
// client router requests dot-separated filenames. Publish those filenames too.
async function normalizeSegments(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const path = join(directory, entry.name);
    if (entry.name.startsWith("__next.")) {
      for (const file of await readdir(path, { recursive: true })) {
        if (file.endsWith(".txt")) {
          await copyFile(join(path, file), join(directory, entry.name + "." + file.split(/[\\/]/).join(".")));
        }
      }
    } else if (entry.name !== "_next") await normalizeSegments(path);
  }
}
await normalizeSegments("out");

const assets = (await readdir("out/_next/static", { recursive: true })).sort();
const revision = createHash("sha256").update(assets.join("\n")).digest("hex").slice(0, 12);
const manifest = await readFile("public/manifest.webmanifest", "utf8");
const core = ["/", "/studio/", "/vi/studio/", "/templates/", "/vi/templates/", "/offline.html", "/manifest.webmanifest", ...JSON.parse(manifest).icons.map(({ src }) => src)];
const source = await readFile("scripts/sw.js", "utf8");
await writeFile("out/sw.js", `const REVISION = ${JSON.stringify(revision)};\nconst CORE = ${JSON.stringify(core)};\n${source}`);
