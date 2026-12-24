import { readFile, readdir, mkdir, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";

const { packages } = JSON.parse(await readFile("package-lock.json", "utf8"));
const seen = new Set();
const entries = [];
for (const [path, item] of Object.entries(packages)) {
  if (!path || item.dev) continue;
  const named = path.match(/node_modules\/(.+)$/)?.[1]?.split("/node_modules/").at(-1);
  if (!named || seen.has(`${named}@${item.version}`)) continue;
  seen.add(`${named}@${item.version}`);
  const licenses = [];
  let names;
  try { names = await readdir(path); }
  catch (error) { if (item.optional && error.code === "ENOENT") continue; throw error; }
  for (const name of names.filter((name) => /^(?:license|licence|copying|notice|ofl)(?:[.-].*)?$/i.test(name))) {
    const source = join(path, name);
    try { licenses.push(`--- ${basename(source)} ---\n${await readFile(source, "utf8")}`); }
    catch (error) { if (error.code !== "EISDIR") throw error; }
  }
  entries.push({ name: named, version: item.version, license: item.license ?? "See package notices", licenses });
}
entries.sort((a, b) => a.name.localeCompare(b.name));
await mkdir("public/licenses", { recursive: true });
await writeFile("public/licenses/third-party.txt", [
  "DuxShot third-party notices",
  "This inventory includes installed runtime and build-time dependencies in package-lock.json.",
  "Original example compositions, artwork, and application icon are supplied with DuxShot.",
  "",
  ...entries.map(({ name, version, license }) => `${name}@${version} — ${license}`),
  "",
  ...entries.filter(({ licenses }) => licenses.length).map(({ name, version, licenses }) => `=== ${name}@${version} ===\n${licenses.join("\n\n")}`),
].join("\n"));
