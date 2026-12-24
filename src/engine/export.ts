import { zipSync } from "fflate";
import type { Paint } from "./artwork";
import { safeName } from "./assets";
import { MAX_SIDE, type ExportConfig, type Layer, type ProcessingProgress, type Project } from "./model";
import { canvasOf, gradientEndpoints, paintProject, prepare } from "./render";
import { matrixOf } from "./transforms";

export function exportSize(project: Pick<Project, "width" | "height">, config: ExportConfig, pixelBudget = 24_000_000) {
  const width = config.width ?? (config.height ? Math.round(config.height * project.width / project.height) : Math.round(project.width * config.scale));
  const height = config.height ?? (config.width ? Math.round(config.width * project.height / project.width) : Math.round(project.height * config.scale));
  if (width < 1 || height < 1 || width > MAX_SIDE || height > MAX_SIDE || width * height > pixelBudget) {
    throw new Error("That export exceeds this device’s canvas budget. Try smaller dimensions.");
  }
  return { width, height };
}

const mime = { png: "image/png", jpeg: "image/jpeg", webp: "image/webp", svg: "image/svg+xml" };

function vectorLayer(layer: Layer, project: Project): string {
  if (!layer.visible) return "";
  const { style, width: w, height: h } = layer;
  const matrix = matrixOf(layer).join(" ");
  const attributes = `transform="matrix(${matrix})" opacity="${layer.opacity}"`;
  if (layer.type === "group") return `<g ${attributes}>${project.layers.filter(({ parent }) => parent === layer.id).map((child) => vectorLayer(child, project)).join("")}</g>`;
  if (layer.type !== "shape" && layer.type !== "background") throw new Error("SVG export supports solid or gradient backgrounds and vector shape layers.");
  if (style.shadow) throw new Error("Remove shape shadows to export SVG.");
  const inset = Math.min(w / 2, h / 2, style.strokeWidth / 2);
  const paint = `fill="${style.fill}" stroke="${style.stroke}" stroke-width="${style.strokeWidth}"`;
  if (style.shape === "ellipse") return `<ellipse ${attributes} ${paint} cx="${w / 2}" cy="${h / 2}" rx="${w / 2 - inset}" ry="${h / 2 - inset}"/>`;
  if (style.shape === "triangle") return `<path ${attributes} ${paint} d="M${w / 2} ${inset} L${w - inset} ${h - inset} L${inset} ${h - inset} Z"/>`;
  return `<rect ${attributes} ${paint} x="${inset}" y="${inset}" width="${w - inset * 2}" height="${h - inset * 2}" rx="${style.radius}"/>`;
}

export function svgComposition(project: Project, width = project.width, height = project.height) {
  const { background, width: w, height: h } = project;
  const { kind, stops, color, angle, x, y } = background;
  if (!["transparent", "solid", "linear", "radial"].includes(kind)) throw new Error("This background requires raster export.");
  let base = "";
  if (kind === "solid") base = `<rect width="${w}" height="${h}" fill="${color}"/>`;
  if (kind === "linear" || kind === "radial") {
    const [x1, y1, x2, y2] = gradientEndpoints(w, h, angle, x, y);
    const gradient = kind === "linear"
      ? `linearGradient id="bg" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"`
      : `radialGradient id="bg" gradientUnits="userSpaceOnUse" cx="${w * x}" cy="${h * y}" r="${Math.hypot(w, h) * 0.62}"`;
    const stopsMarkup = [...stops].sort((a, b) => a.position - b.position).map((stop) => `<stop offset="${stop.position}" stop-color="${stop.color}"/>`).join("");
    base = `<defs><${gradient}>${stopsMarkup}</${kind === "linear" ? "linearGradient" : "radialGradient"}></defs><rect width="${w}" height="${h}" fill="url(#bg)"/>`;
  }
  const content = project.layers.filter(({ parent }) => !parent).map((layer) => vectorLayer(layer, project)).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${w} ${h}">${base}${content}</svg>`;
}

function budget() {
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  return (memory && memory <= 2) || /iP(?:hone|ad|od)/.test(navigator.userAgent) ? 16_000_000 : 24_000_000;
}

export async function renderExport(project: Project, config: ExportConfig, signal?: AbortSignal) {
  signal?.throwIfAborted();
  const { width, height } = exportSize(project, config, budget());
  if (config.format === "svg") return new Blob([svgComposition(project, width, height)], { type: mime.svg });
  const resources = await prepare(project);
  signal?.throwIfAborted();
  const canvas = canvasOf(width, height);
  const context = canvas.getContext("2d") as Paint | null;
  if (!context) throw new Error("Could not allocate the export canvas.");
  if (config.format === "jpeg") { context.fillStyle = "#ffffff"; context.fillRect(0, 0, width, height); }
  const scale = Math.min(width / project.width, height / project.height);
  context.translate((width - project.width * scale) / 2, (height - project.height * scale) / 2);
  context.scale(scale, scale);
  paintProject(context, project, resources);
  signal?.throwIfAborted();
  try {
    const blob = "convertToBlob" in canvas
      ? await canvas.convertToBlob({ type: mime[config.format], quality: config.quality })
      : await new Promise<Blob>((resolve, reject) => canvas.toBlob(
        (value) => value ? resolve(value) : reject(new Error("Image encoding failed.")), mime[config.format], config.quality));
    signal?.throwIfAborted();
    if (blob.type !== mime[config.format]) throw new Error("This browser cannot encode that image format.");
    return blob;
  } finally { canvas.width = 1; canvas.height = 1; }
}

export function filename(project: Project, config: ExportConfig) {
  return `${safeName(config.filename || project.name)}.${config.format === "jpeg" ? "jpg" : config.format}`;
}

export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url; link.download = name;
  document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function batchExport(jobs: { project: Project; config: ExportConfig }[], progress: (value: ProcessingProgress) => void, signal: AbortSignal) {
  const entries: Record<string, Uint8Array> = Object.create(null);
  let bytes = 0;
  progress({ completed: 0, total: jobs.length });
  for (const { project, config } of jobs) {
    signal.throwIfAborted();
    const blob = await renderExport(project, config, signal);
    bytes += blob.size;
    if (bytes > 100_000_000) throw new Error("The ZIP exceeds this session’s memory budget.");
    const name = filename(project, config);
    const dot = name.lastIndexOf(".");
    let unique = name;
    for (let i = 2; Object.hasOwn(entries, unique); i++) unique = `${name.slice(0, dot)}-${i}${name.slice(dot)}`;
    entries[unique] = new Uint8Array(await blob.arrayBuffer());
    progress({ completed: Object.keys(entries).length, total: jobs.length });
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  signal.throwIfAborted();
  return new Blob([zipSync(entries, { level: 0 }).slice().buffer], { type: "application/zip" });
}
