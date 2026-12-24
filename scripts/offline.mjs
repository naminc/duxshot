import { createHash } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";

const assets = (await readdir("out/_next/static", { recursive: true })).sort();
const revision = createHash("sha256").update(assets.join("\n")).digest("hex").slice(0, 12);
const manifest = await readFile("public/manifest.webmanifest", "utf8");
const core = ["/", "/studio/", "/vi/studio/", "/templates/", "/vi/templates/", "/offline.html", "/manifest.webmanifest", ...JSON.parse(manifest).icons.map(({ src }) => src)];
const source = await readFile("scripts/sw.js", "utf8");
await writeFile("out/sw.js", `const REVISION = ${JSON.stringify(revision)};\nconst CORE = ${JSON.stringify(core)};\n${source}`);
