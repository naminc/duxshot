import { z } from "zod";
import { modes, type Mode } from "@/config/modes";

export { modes, type Mode };
z.config({ jitless: true });

export const MAX_SIDE = 8192;
export const MAX_ASSET_PIXELS = 24_000_000;
export const MAX_DOCUMENT_PIXELS = 72_000_000;
export const MAX_PROJECT_BYTES = 80_000_000;
export const MAX_LAYERS = 150;

const color = z.string().regex(/^#[\da-f]{6}([\da-f]{2})?$/i);
const coordinate = z.number().min(-65_536).max(65_536);
const dimension = z.number().int().min(1).max(MAX_SIDE);
const unit = z.number().min(0).max(1);
const id = z.string().regex(/^[\w-]{1,80}$/).refine((value) => !["__proto__", "constructor", "prototype"].includes(value));
const sample = z.enum(["dashboard", "mobile", "editor", "report", "none"]);
const asset = z.object({
  id, name: z.string().max(200), width: dimension, height: dimension,
  data: z.string().max(34_000_000).regex(/^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/]+={0,2}$/i),
});
const backdrop = z.object({
  kind: z.enum(["solid", "linear", "radial", "pattern", "image", "procedural", "transparent"]),
  color, stops: z.array(z.object({ color, position: unit })).min(2).max(12), angle: z.number().min(-360).max(360),
  x: unit, y: unit, pattern: z.enum(["grid", "dots", "noise", "diagonal", "checkerboard", "waves", "geometric"]),
  procedural: z.enum(["aurora", "mesh", "soft-light", "waves", "grain", "spotlight", "geometric"]),
  seed: z.number().int().min(0).max(2_147_483_647), asset: id.optional(),
  fit: z.enum(["cover", "contain"]), blur: z.number().min(0).max(100),
  brightness: z.number().min(0.1).max(3), opacity: unit, scale: z.number().min(0.1).max(5),
});
export const fontFamilies = ["Geist", "Inter", "Space Grotesk", "Plus Jakarta Sans", "Be Vietnam Pro", "Geist Mono", "JetBrains Mono", "Fira Code", "IBM Plex Mono"] as const;
export const languages = ["auto", "javascript", "typescript", "python", "php", "java", "c", "cpp", "csharp", "go", "rust", "swift", "kotlin", "html", "css", "sql", "json", "yaml", "bash", "markdown", "text"] as const;
export const codeThemes = ["github-dark", "github-light", "dracula", "one-dark-pro", "vitesse-light", "nord"] as const;
export const frames = ["phone", "tablet", "laptop", "desktop", "minimal", "chromium", "safari", "macos", "windows", "frameless"] as const;
export const annotationTools = ["arrow", "line", "rectangle", "circle", "highlight", "label", "marker", "callout", "pen", "blur", "pixelate", "redact", "magnify"] as const;
const layer = z.object({
  id, name: z.string().max(120), type: z.enum(["image", "screenshot", "text", "shape", "code", "device", "browser", "background", "annotation", "group"]),
  parent: id.optional(), x: coordinate, y: coordinate, width: dimension, height: dimension,
  rotation: z.number().min(-360).max(360), scaleX: z.number().min(0.01).max(32), scaleY: z.number().min(0.01).max(32),
  skewX: z.number().min(-1.5).max(1.5), skewY: z.number().min(-1.5).max(1.5),
  visible: z.boolean(), locked: z.boolean(), opacity: unit,
  style: z.object({
    color, fill: color, stroke: color, strokeWidth: z.number().min(0).max(100), radius: z.number().min(0).max(1024),
    shadow: z.number().min(0).max(180), shadowColor: color, asset: id.optional(), sample,
    cropX: unit, cropY: unit, cropZoom: z.number().min(1).max(6), fit: z.enum(["cover", "contain"]),
    perspective: z.number().min(-0.65).max(0.65),
    shape: z.enum(["rectangle", "ellipse", "triangle"]),
    text: z.string().max(24_000), font: z.enum(fontFamilies), size: z.number().min(6).max(480),
    weight: z.number().min(100).max(900), italic: z.boolean(), lineHeight: z.number().min(0.8).max(3),
    spacing: z.number().min(-10).max(50), align: z.enum(["left", "center", "right"]), wrap: z.boolean(),
    language: z.enum(languages), theme: z.enum(codeThemes), filename: z.string().max(160), title: z.string().max(160),
    controls: z.boolean(), toolbar: z.boolean(), numbers: z.boolean(), highlight: z.string().max(300),
    padding: z.number().min(0).max(500), tab: z.number().int().min(1).max(12), transparent: z.boolean(),
    frame: z.enum(frames), url: z.string().max(300), favicon: id.optional(), chrome: z.number().min(12).max(250),
    annotation: z.enum(annotationTools), arrowhead: z.enum(["end", "both", "none"]),
    points: z.array(z.tuple([unit, unit])).max(2000), reverse: z.boolean(),
  }),
});
export const formats = ["png", "jpeg", "webp", "svg"] as const;
export const exportSchema = z.object({
  format: z.enum(formats), scale: z.number().min(1).max(4), quality: z.number().min(0.1).max(1),
  width: dimension.optional(), height: dimension.optional(), filename: z.string().max(180),
});
const baseProject = z.object({
  version: z.literal(1), id, name: z.string().trim().min(1).max(120), mode: z.enum(modes),
  width: dimension, height: dimension, background: backdrop,
  assets: z.array(asset).max(100), layers: z.array(layer).max(MAX_LAYERS), export: exportSchema,
  updated: z.number().int().nonnegative(),
});
export const projectSchema = baseProject.superRefine((project, context) => {
  const layers = new Map(project.layers.map((item) => [item.id, item]));
  const assets = new Set(project.assets.map((item) => item.id));
  function invalid(message: string) {
    context.addIssue({ code: "custom", message });
  }
  if (assets.size !== project.assets.length || layers.size !== project.layers.length) invalid("Duplicate identifiers.");
  if (project.background.asset && !assets.has(project.background.asset)) invalid("Missing background image.");
  if (project.assets.reduce((sum, entry) => sum + entry.width * entry.height, 0) > MAX_DOCUMENT_PIXELS) invalid("The project exceeds its image pixel budget.");
  for (const entry of project.assets) {
    if (entry.width * entry.height > MAX_ASSET_PIXELS) invalid("An image exceeds the pixel budget.");
  }
  for (const item of project.layers) {
    if ([item.style.asset, item.style.favicon].some((key) => key && !assets.has(key))) invalid("A layer references a missing image.");
    const seen = new Set([item.id]);
    let parent = item.parent;
    while (parent) {
      const group = layers.get(parent);
      if (group?.type !== "group" || seen.has(parent) || seen.size > 12) {
        invalid("Invalid group hierarchy.");
        break;
      }
      seen.add(parent);
      parent = group.parent;
    }
  }
});

export type Project = z.infer<typeof baseProject>;
export type ImageAsset = z.infer<typeof asset>;
export type Background = z.infer<typeof backdrop>;
export type Layer = z.infer<typeof layer>;
export type LayerStyle = Layer["style"];
export type Transform = Pick<Layer, "x" | "y" | "width" | "height" | "rotation" | "scaleX" | "scaleY" | "skewX" | "skewY">;
export type ExportConfig = z.infer<typeof exportSchema>;
export type EditorSelection = string[];
export type ProcessingProgress = { completed: number; total: number };
export type HistoryEntry = Project;

export const newId = () => globalThis.crypto.randomUUID();
export function background(a = "#c9bcff", b = "#9873ee", kind: Background["kind"] = "linear"): Background {
  return {
    kind, color: a, stops: [{ color: a, position: 0 }, { color: b, position: 1 }], angle: 135, x: 0.5, y: 0.5,
    pattern: "grid", procedural: "mesh", seed: 23, fit: "cover", blur: 0, brightness: 1, opacity: 1, scale: 1,
  };
}

export function makeLayer(type: Layer["type"], options: Partial<Omit<Layer, "style">> & { style?: Partial<LayerStyle> } = {}): Layer {
  const { style, ...props } = options;
  return {
    id: newId(), name: type[0].toUpperCase() + type.slice(1), type, x: 64, y: 64, width: 420, height: 240,
    rotation: 0, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, visible: true, locked: false, opacity: 1, ...props,
    style: {
      color: "#171522", fill: "#ffffff", stroke: "#7548eb", strokeWidth: 0, radius: 22, shadow: 0, shadowColor: "#180f3d65",
      sample: "none", cropX: 0.5, cropY: 0.5, cropZoom: 1, fit: "cover", perspective: 0, shape: "rectangle",
      text: "", font: "Geist", size: 38, weight: 600, italic: false, lineHeight: 1.35, spacing: 0, align: "left", wrap: true,
      language: "auto", theme: "github-dark", filename: "index.ts", title: "", controls: true, toolbar: true,
      numbers: true, highlight: "", padding: 44, tab: 2, transparent: false, frame: "minimal", url: "orbit.example",
      chrome: 50, annotation: "rectangle", arrowhead: "end", points: [], reverse: false, ...style,
    },
  };
}

export function emptyProject(mode: Mode = "studio", name = "Untitled composition"): Project {
  return {
    version: 1, id: newId(), name, mode, width: 1280, height: 800, background: background(),
    assets: [], layers: [], export: { format: "png", scale: 1, quality: 0.92, filename: "" }, updated: Date.now(),
  };
}

export function serialize(project: Project) {
  return JSON.stringify(projectSchema.parse(project));
}

// Dispatch old versions here before validating the current schema.
export function deserialize(raw: string): Project {
  if (raw.length > MAX_PROJECT_BYTES) throw new Error("This project is too large.");
  const data: unknown = JSON.parse(raw);
  if (!data || typeof data !== "object" || !("version" in data) || data.version !== 1) {
    throw new Error("This DuxShot project version is unsupported.");
  }
  const result = projectSchema.safeParse(data);
  if (!result.success) throw new Error("This project contains invalid composition data.");
  return result.data;
}
