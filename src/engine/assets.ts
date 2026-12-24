import { imageInfo } from "./image-signature";
import { MAX_ASSET_PIXELS, MAX_PROJECT_BYTES, MAX_SIDE, newId, type ImageAsset, type Project } from "./model";

const maxFileBytes = 24_000_000;
export function safeName(name: string) {
  return name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, "-").trim().replace(/^\.+|[. ]+$/g, "").slice(0, 120) || "duxshot";
}

function sanitizeSvg(source: string) {
  if (source.length > 1_000_000 || /<!DOCTYPE|<!ENTITY/i.test(source)) throw new Error("Unsupported SVG document.");
  const document = new DOMParser().parseFromString(source, "image/svg+xml");
  const root = document.documentElement;
  const tags = new Set(["svg", "g", "path", "rect", "circle", "ellipse", "line", "polyline", "polygon", "title", "desc", "defs", "linearGradient", "radialGradient", "stop", "clipPath"]);
  const attrs = new Set("xmlns width height viewBox preserveAspectRatio id fill fill-rule fill-opacity stroke stroke-width stroke-linecap stroke-linejoin stroke-opacity stroke-dasharray opacity d x y x1 x2 y1 y2 cx cy r rx ry points transform gradientTransform gradientUnits offset stop-color stop-opacity clip-path".split(" "));
  if (root.localName !== "svg" || root.namespaceURI !== "http://www.w3.org/2000/svg") throw new Error("This SVG is invalid.");
  for (const element of [root, ...root.querySelectorAll("*")]) {
    if (!tags.has(element.localName) || element.namespaceURI !== root.namespaceURI) throw new Error("Only self-contained SVG shapes are supported.");
    for (const attribute of [...element.attributes]) {
      if (!attrs.has(attribute.name) || (/url\s*\(/i.test(attribute.value) && !/^url\(#[\w-]+\)$/.test(attribute.value))) {
        throw new Error("Unsupported SVG attribute.");
      }
    }
  }
  const view = (root.getAttribute("viewBox") ?? "").trim().split(/[ ,]+/).map(Number);
  const width = Math.round(Number(root.getAttribute("width")?.replace(/px$/, "")) || view[2] || 1024);
  const height = Math.round(Number(root.getAttribute("height")?.replace(/px$/, "")) || view[3] || 1024);
  if (width < 1 || height < 1 || width > MAX_SIDE || height > MAX_SIDE || width * height > MAX_ASSET_PIXELS) throw new Error("This SVG is too large.");
  root.setAttribute("width", String(width));
  root.setAttribute("height", String(height));
  return new Blob([new XMLSerializer().serializeToString(root)], { type: "image/svg+xml" });
}

export function toDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read the image."));
    reader.readAsDataURL(blob);
  });
}

function rasterizeInWorker(blob: Blob): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("../workers/image.worker.ts", import.meta.url));
    const timer = setTimeout(() => finish(undefined, "Image processing timed out."), 20_000);
    function finish(result?: Blob, message?: string) {
      clearTimeout(timer); worker.terminate();
      if (result) resolve(result); else reject(new Error(message ?? "Could not decode the image."));
    }
    worker.onmessage = (event: MessageEvent<{ blob?: Blob; error?: string }>) => finish(event.data.blob, event.data.error);
    worker.onerror = () => finish(undefined, "Image worker unavailable.");
    worker.postMessage(blob);
  });
}

export async function loadImage(source: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = source;
  await image.decode();
  return image;
}

async function rasterize(blob: Blob) {
  if (typeof OffscreenCanvas !== "undefined" && typeof Worker !== "undefined" && blob.type !== "image/svg+xml") {
    try { return await rasterizeInWorker(blob); } catch { /* Decode with the browser image element. */ }
  }
  const url = URL.createObjectURL(blob);
  try {
    const image = await loadImage(url);
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas is unavailable.");
    ctx.drawImage(image, 0, 0);
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((result) => result ? resolve(result) : reject(new Error("The image could not be rasterized.")));
    });
  } finally { URL.revokeObjectURL(url); }
}

export async function importImage(file: File): Promise<ImageAsset> {
  if (file.size > maxFileBytes) throw new Error("The image file exceeds 24 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const svg = file.name.toLowerCase().endsWith(".svg") || file.type === "image/svg+xml";
  const info = svg ? null : imageInfo(bytes);
  const original = svg ? sanitizeSvg(new TextDecoder().decode(bytes)) : new Blob([bytes], { type: `image/${info!.type}` });
  const raster = await rasterize(original);
  if (raster.size > maxFileBytes) throw new Error("The decoded image exceeds the local asset budget.");
  const result = imageInfo(new Uint8Array(await raster.arrayBuffer()));
  return { id: newId(), name: safeName(file.name || "Pasted screenshot"), width: result.width, height: result.height, data: await toDataUrl(raster) };
}

export async function validateProjectImages(project: Project) {
  let length = 0;
  for (const asset of project.assets) {
    length += asset.data.length;
    if (length > MAX_PROJECT_BYTES - 1_000_000) throw new Error("Project images exceed the local asset budget.");
    const [prefix, encoded] = asset.data.split(",", 2);
    const bytes = Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0));
    const info = imageInfo(bytes);
    if (prefix.toLowerCase() !== `data:image/${info.type};base64` || info.width !== asset.width || info.height !== asset.height) {
      throw new Error("An embedded image has invalid dimensions or format.");
    }
    await loadImage(asset.data);
  }
}
