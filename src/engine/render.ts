import { box, ribbonArtwork, sampleArtwork, write, type Paint } from "./artwork";
import { loadImage } from "./assets";
import type { Highlight } from "./highlight";
import type { Background, Layer, LayerStyle, Project } from "./model";

export type Resources = { images: Map<string, HTMLImageElement>; code: Map<string, Highlight> };
export type Canvas = HTMLCanvasElement | OffscreenCanvas;
export const noResources = (): Resources => ({ images: new Map(), code: new Map() });
const images = new Map<string, { data: string; promise: Promise<HTMLImageElement> }>();
const samples = new Map<string, Canvas>();

export function canvasOf(width: number, height: number): Canvas {
  if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(width, height);
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  return canvas;
}

export const fontName = (font: LayerStyle["font"]) =>
  ["Be Vietnam Pro", "Fira Code", "IBM Plex Mono"].includes(font) ? font : `${font} Variable`;

export async function prepare(project: Project): Promise<Resources> {
  const result = noResources();
  const codeLayers = project.layers.filter((layer) => layer.type === "code" && layer.visible);
  const matchingAssets = new Set([project.background.asset, ...project.layers.flatMap(({ style }) => [style.asset, style.favicon])]);
  const fonts = new Set(project.layers.filter(({ type }) => type === "code" || type === "text" || type === "annotation").map(({ style }) =>
    `${style.italic ? "italic " : ""}${style.weight} ${style.size}px "${fontName(style.font)}"`));
  const content = project.layers.map(({ style }) => style.text || style.title).join("").slice(0, 12_000);
  const highlightModule = codeLayers.length ? import("./highlight") : null;
  await Promise.all([
    ...[...fonts].map((font) => document.fonts.load(font, content)),
    document.fonts.ready,
    ...project.assets.filter((asset) => matchingAssets.has(asset.id)).map(async (asset) => {
      let cached = images.get(asset.id);
      if (cached?.data !== asset.data) {
        const promise = loadImage(asset.data);
        cached = { data: asset.data, promise };
        images.set(asset.id, cached);
        if (images.size > 16) images.delete(images.keys().next().value!);
        void promise.catch(() => { if (images.get(asset.id)?.promise === promise) images.delete(asset.id); });
      }
      result.images.set(asset.id, await cached.promise);
    }),
    ...codeLayers.map(async (layer) => {
      if (highlightModule) result.code.set(layer.id, await (await highlightModule).highlight(layer.style));
    }),
  ]);
  return result;
}

function seeded(seed: number) {
  let state = seed || 1;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function gradientEndpoints(w: number, h: number, degrees: number, centerX = 0.5, centerY = 0.5) {
  const angle = degrees * Math.PI / 180;
  const x = Math.sin(angle), y = -Math.cos(angle);
  const distance = (Math.abs(w * x) + Math.abs(h * y)) / 2;
  return [w * centerX - x * distance, h * centerY - y * distance, w * centerX + x * distance, h * centerY + y * distance] as const;
}

function backdropGradient(ctx: Paint, background: Background, w: number, h: number) {
  const gradient = background.kind === "radial"
    ? ctx.createRadialGradient(w * background.x, h * background.y, 0, w * background.x, h * background.y, Math.hypot(w, h) * 0.62)
    : ctx.createLinearGradient(...gradientEndpoints(w, h, background.angle, background.x, background.y));
  background.stops.toSorted((a, b) => a.position - b.position).forEach(({ color, position }) => gradient.addColorStop(position, color));
  return gradient;
}

function grain(ctx: Paint, w: number, h: number, seed: number, density = 4200) {
  const random = seeded(seed);
  for (let i = 0; i < density; i++) {
    ctx.fillStyle = i % 2 ? "#ffffff30" : "#150d3030";
    ctx.fillRect(random() * w, random() * h, 0.5 + random(), 0.5 + random());
  }
}

function pattern(ctx: Paint, background: Background, w: number, h: number) {
  const step = Math.max(18, Math.round(Math.min(w, h) / 25));
  const ink = background.stops[1].color;
  ctx.globalAlpha *= 0.42;
  ctx.strokeStyle = ink; ctx.fillStyle = ink;
  if (background.pattern === "noise") { grain(ctx, w, h, background.seed, 9000); return; }
  if (background.pattern === "diagonal") {
    ctx.beginPath();
    for (let x = -h; x < w; x += step) { ctx.moveTo(x, h); ctx.lineTo(x + h, 0); }
    ctx.stroke(); return;
  }
  if (background.pattern === "waves") { ribbonArtwork(ctx, w, h, ink); return; }
  ctx.beginPath();
  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      if (background.pattern === "dots") { ctx.moveTo(x + 1.5, y); ctx.arc(x, y, 1.5, 0, 2 * Math.PI); }
      if (background.pattern === "checkerboard" && (x / step + y / step) % 2 === 0) ctx.rect(x, y, step, step);
      if (background.pattern === "geometric") { ctx.moveTo(x, y + step); ctx.lineTo(x + step / 2, y); ctx.lineTo(x + step, y + step); }
    }
    if (background.pattern === "grid") { ctx.moveTo(0, y); ctx.lineTo(w, y); }
  }
  if (background.pattern === "grid") for (let x = 0; x < w; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
  if (["dots", "checkerboard"].includes(background.pattern)) ctx.fill(); else ctx.stroke();
}

function procedural(ctx: Paint, bg: Background, w: number, h: number) {
  const random = seeded(bg.seed);
  const palette = bg.stops.map((stop) => stop.color.slice(0, 7));
  if (["mesh", "aurora", "soft-light", "spotlight"].includes(bg.procedural)) {
    const count = bg.procedural === "spotlight" ? 1 : 5;
    for (let i = 0; i < count; i++) {
      const x = w * (count === 1 ? bg.x : random());
      const y = h * (count === 1 ? bg.y : random());
      const glow = ctx.createRadialGradient(x, y, 0, x, y, Math.max(w, h) * (0.28 + random() * 0.46));
      glow.addColorStop(0, palette[i % palette.length] + (bg.procedural === "soft-light" ? "70" : "f2"));
      glow.addColorStop(1, palette[i % palette.length] + "00");
      ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h);
    }
  }
  if (bg.procedural === "waves" || bg.procedural === "aurora") ribbonArtwork(ctx, w, h, "#f9efff8a");
  if (bg.procedural === "grain" || bg.procedural === "mesh") grain(ctx, w, h, bg.seed);
  if (bg.procedural === "geometric") {
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = palette[i % palette.length] + "75";
      ctx.beginPath();
      ctx.arc(w * random(), h * random(), Math.min(w, h) * (0.18 + random() * 0.24), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function fitImage(ctx: Paint, source: CanvasImageSource, sw: number, sh: number, w: number, h: number, fit: "cover" | "contain", x: number, y: number, zoom: number, perspective = 0) {
  const scale = (fit === "cover" ? Math.max : Math.min)(w / sw, h / sh) * zoom;
  const dw = sw * scale, dh = sh * scale;
  const dx = (w - dw) * x, dy = (h - dh) * y;
  if (!perspective) {
    ctx.drawImage(source, dx, dy, dw, dh); return;
  }
  // Horizontal strips follow the vanishing point, keeping the preview and export on the same raster path.
  const strips = 100;
  for (let i = 0; i < strips; i++) {
    const start = i / strips;
    const stretch = 1 - Math.abs(perspective) * (perspective > 0 ? 1 - start : start);
    ctx.drawImage(source, 0, sh * start, sw, Math.min(sh * (1 - start), sh / strips + 0.8),
      dx + dw * (1 - stretch) / 2, dy + dh * start, dw * stretch, dh / strips + 0.8);
  }
}

export function paintBackground(ctx: Paint, bg: Background, w: number, h: number, resources: Resources) {
  if (bg.kind === "transparent") return;
  ctx.save();
  if (bg.kind === "image") {
    const image = resources.images.get(bg.asset ?? "");
    if (image) {
      ctx.globalAlpha *= bg.opacity;
      ctx.filter = `blur(${bg.blur}px) brightness(${bg.brightness})`;
      fitImage(ctx, image, image.naturalWidth, image.naturalHeight, w, h, bg.fit, bg.x, bg.y, bg.scale);
    }
  } else {
    ctx.fillStyle = ["linear", "radial", "procedural"].includes(bg.kind) ? backdropGradient(ctx, bg, w, h) : bg.color;
    ctx.fillRect(0, 0, w, h);
    if (bg.kind === "pattern") pattern(ctx, bg, w, h);
    if (bg.kind === "procedural") procedural(ctx, bg, w, h);
  }
  ctx.restore();
}

function artwork(ctx: Paint, style: LayerStyle, w: number, h: number, resources: Resources) {
  const asset = resources.images.get(style.asset ?? "");
  if (asset) {
    fitImage(ctx, asset, asset.naturalWidth, asset.naturalHeight, w, h, style.fit, style.cropX, style.cropY, style.cropZoom, style.perspective);
    return;
  }
  if (!style.perspective) { sampleArtwork(ctx, style.sample, w, h); return; }
  const key = style.sample;
  let source = samples.get(key);
  if (!source) {
    source = canvasOf(key === "mobile" ? 340 : 860, key === "mobile" ? 640 : 514);
    sampleArtwork(source.getContext("2d") as Paint, key, source.width, source.height);
    samples.set(key, source);
  }
  fitImage(ctx, source, source.width, source.height, w, h, "cover", style.cropX, style.cropY, style.cropZoom, style.perspective);
}

function shadow(ctx: Paint, style: LayerStyle, w: number, h: number, color: string) {
  ctx.save();
  const matrix = ctx.getTransform();
  const scale = Math.hypot(matrix.a, matrix.b);
  ctx.shadowBlur = style.shadow * scale;
  ctx.shadowOffsetY = style.shadow * 0.48 * scale;
  ctx.shadowColor = style.shadowColor;
  box(ctx, 0, 0, w, h, style.radius, color);
  ctx.restore();
}

function strokeBox(ctx: Paint, style: LayerStyle, w: number, h: number) {
  if (!style.strokeWidth) return;
  const inset = style.strokeWidth / 2;
  if (w <= inset * 2 || h <= inset * 2) return;
  box(ctx, inset, inset, w - inset * 2, h - inset * 2, style.radius);
  ctx.strokeStyle = style.stroke; ctx.lineWidth = style.strokeWidth; ctx.stroke();
}

function screenshot(ctx: Paint, style: LayerStyle, w: number, h: number, resources: Resources) {
  if (style.shadow && style.asset && resources.images.has(style.asset)) {
    const matrix = ctx.getTransform();
    const scale = Math.min(Math.max(0.1, Math.hypot(matrix.a, matrix.b)), Math.sqrt(12_000_000 / (w * h)));
    const mask = canvasOf(Math.max(1, Math.round(w * scale)), Math.max(1, Math.round(h * scale)));
    const clip = mask.getContext("2d") as Paint;
    clip.scale(mask.width / w, mask.height / h);
    box(clip, 0, 0, w, h, style.radius); clip.clip();
    artwork(clip, style, w, h, resources);
    ctx.save();
    const px = Math.hypot(matrix.a, matrix.b);
    ctx.shadowBlur = style.shadow * px;
    ctx.shadowOffsetY = style.shadow * 0.48 * px;
    ctx.shadowColor = style.shadowColor;
    ctx.drawImage(mask, 0, 0, w, h);
    ctx.restore();
    strokeBox(ctx, style, w, h);
    return;
  }
  if (style.shadow) shadow(ctx, style, w, h, "#171323");
  ctx.save(); box(ctx, 0, 0, w, h, style.radius); ctx.clip();
  artwork(ctx, style, w, h, resources);
  ctx.restore(); strokeBox(ctx, style, w, h);
}

function controls(ctx: Paint, x: number, y: number, spacing = 14) {
  ["#fd7b7a", "#f6c56b", "#78d69c"].forEach((color, i) => {
    ctx.beginPath(); ctx.arc(x + i * spacing, y, spacing * 0.27, 0, Math.PI * 2);
    ctx.fillStyle = color; ctx.fill();
  });
}

function browser(ctx: Paint, style: LayerStyle, w: number, h: number, resources: Resources) {
  if (style.frame === "frameless" || !style.toolbar) { screenshot(ctx, style, w, h, resources); return; }
  const chrome = Math.min(h * 0.48, style.chrome);
  shadow(ctx, style, w, h, style.fill);
  ctx.save();
  box(ctx, 0, 0, w, h, style.radius); ctx.clip();
  ctx.translate(0, chrome);
  artwork(ctx, style, w, h - chrome, resources);
  ctx.translate(0, -chrome);
  if (style.controls) {
    if (style.frame === "windows") write(ctx, "–   □   ×", w - Math.min(107, w / 2), chrome * 0.62, chrome * 0.34, style.color);
    else controls(ctx, chrome * 0.52, chrome / 2, Math.min(15, chrome * 0.31));
  }
  const address = ["chromium", "safari", "minimal"].includes(style.frame);
  const left = style.frame === "safari" ? w * 0.28 : w * 0.21;
  if (address && w > 120) {
    box(ctx, left, chrome * 0.22, w - left * 2, chrome * 0.56, style.frame === "chromium" ? 5 : chrome * 0.28, style.color.slice(0, 7) + "14");
    const favicon = resources.images.get(style.favicon ?? "");
    if (favicon) ctx.drawImage(favicon, left + 9, chrome * 0.34, chrome * 0.32, chrome * 0.32);
    ctx.save(); ctx.textAlign = "center";
    write(ctx, style.url || style.title, w / 2, chrome * 0.58, Math.min(15, chrome * 0.34), style.color);
    ctx.restore();
    if (style.title) write(ctx, style.title, w * 0.81, chrome * 0.59, Math.min(12, chrome * 0.27), style.color);
  }
  if (!address) {
    ctx.save(); ctx.textAlign = "center";
    write(ctx, style.title || style.url, w / 2, chrome * 0.62, Math.min(16, chrome * 0.38), style.color, 650);
    ctx.restore();
  }
  ctx.restore(); strokeBox(ctx, style, w, h);
}

function device(ctx: Paint, style: LayerStyle, w: number, h: number, resources: Resources) {
  if (!["phone", "tablet", "laptop", "desktop"].includes(style.frame)) { browser(ctx, style, w, h, resources); return; }
  const border = Math.max(3, Math.min(w, h) * (style.frame === "phone" ? 0.042 : 0.028));
  const baseHeight = style.frame === "laptop" ? h * 0.075 : style.frame === "desktop" ? h * 0.16 : 0;
  const edge = style.frame === "laptop" ? w * 0.06 : 0;
  ctx.save();
  ctx.translate(edge, 0);
  const bodyW = w - edge * 2, bodyH = h - baseHeight;
  shadow(ctx, style, bodyW, bodyH, style.fill);
  ctx.save(); ctx.translate(border, border);
  const sw = bodyW - border * 2, sh = bodyH - border * 2;
  if (sw > 0 && sh > 0) {
    box(ctx, 0, 0, sw, sh, Math.max(2, style.radius - border)); ctx.clip();
    artwork(ctx, style, sw, sh, resources);
    if (style.frame === "phone") {
      if (w < h) box(ctx, sw * 0.35, border * 0.43, sw * 0.30, border * 0.65, border, style.fill);
      else box(ctx, border * 0.43, sh * 0.35, border * 0.65, sh * 0.30, border, style.fill);
    }
  }
  ctx.restore(); ctx.translate(-edge, 0);
  if (style.frame === "laptop") {
    box(ctx, 0, h - baseHeight, w, baseHeight, baseHeight / 2, style.fill);
    box(ctx, w * 0.43, h - baseHeight, w * 0.14, baseHeight * 0.4, 4, style.color);
  }
  if (style.frame === "desktop") {
    box(ctx, w * 0.43, h - baseHeight, w * 0.14, baseHeight, 5, style.fill);
    box(ctx, w * 0.30, h - baseHeight * 0.21, w * 0.40, baseHeight * 0.21, 7, style.fill);
  }
  ctx.restore();
}

function font(style: LayerStyle, size = style.size, weight = style.weight) {
  return `${style.italic ? "italic " : ""}${weight} ${size}px "${fontName(style.font)}", sans-serif`;
}

export function wrapText(ctx: Paint, text: string, width: number, spacing: number) {
  const measure = (str: string) => ctx.measureText(str).width + Math.max(0, [...str].length - 1) * spacing;
  return text.split("\n").flatMap((paragraph) => {
    const lines: string[] = [];
    let line = "";
    for (const token of paragraph.trimEnd().split(/(\s+)/)) {
      if (line && measure(line + token) > width) { lines.push(line.trimEnd()); line = ""; }
      if (!line && /^\s+$/.test(token)) continue;
      for (const character of token) {
        if (line && measure(line + character) > width) { lines.push(line.trimEnd()); line = ""; }
        line += character;
      }
    }
    return [...lines, line.trimEnd()];
  });
}

function paintText(ctx: Paint, style: LayerStyle, w: number, h: number) {
  box(ctx, 0, 0, w, h, style.radius, style.fill);
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip();
  ctx.font = font(style); ctx.fillStyle = style.color; ctx.textBaseline = "top";
  const scale = Math.hypot(ctx.getTransform().a, ctx.getTransform().b);
  ctx.shadowBlur = style.shadow * scale; ctx.shadowColor = style.shadowColor;
  ctx.shadowOffsetY = style.shadow * 0.42 * scale;
  const rows = style.wrap ? wrapText(ctx, style.text, w, style.spacing) : style.text.split("\n");
  rows.forEach((row, index) => {
    const y = index * style.size * style.lineHeight;
    if (y >= h) return;
    const length = ctx.measureText(row).width + Math.max(0, [...row].length - 1) * style.spacing;
    let x = style.align === "center" ? (w - length) / 2 : style.align === "right" ? w - length : 0;
    if (!style.spacing) { ctx.fillText(row, x, y); return; }
    for (const character of row) { ctx.fillText(character, x, y); x += ctx.measureText(character).width + style.spacing; }
  });
  ctx.restore();
}

function codeBlock(ctx: Paint, layer: Layer, resources: Resources) {
  const { style, width: w, height: h } = layer;
  const highlighted = resources.code.get(layer.id);
  const dark = !style.theme.endsWith("light");
  const bg = highlighted?.bg || (dark ? "#151422" : "#ffffff");
  const fg = highlighted?.fg || (dark ? "#e9e3f8" : "#28223b");
  if (!style.transparent) shadow(ctx, style, w, h, bg);
  ctx.save(); box(ctx, 0, 0, w, h, style.radius); ctx.clip();
  const pad = Math.min(w / 3, h / 3, style.padding);
  const header = style.controls || style.title || style.filename ? Math.max(30, style.size * 2.5) : 0;
  if (header) {
    if (style.controls) controls(ctx, pad + 2, pad + style.size * 0.3, Math.min(16, style.size * 0.62));
    ctx.save(); ctx.textAlign = "center";
    write(ctx, style.title || style.filename, w / 2, pad + style.size * 0.61, style.size * 0.68, fg);
    ctx.restore();
  }
  const rows = highlighted?.lines ?? style.text.split("\n").map((content) => [{ content, color: fg }]);
  const marked = new Set<number>();
  for (const chunk of style.highlight.split(",")) {
    const [from, to] = chunk.trim().split("-").map(Number);
    if (Number.isInteger(from) && from > 0) for (let index = from; index <= Math.min(rows.length, to || from); index++) marked.add(index);
  }
  const gap = style.size * style.lineHeight;
  const gutter = style.numbers ? style.size * (String(rows.length).length * 0.65 + 1.1) : 0;
  ctx.textBaseline = "top";
  rows.forEach((tokens, index) => {
    const y = pad + header + index * gap;
    if (y > h) return;
    if (marked.has(index + 1)) { ctx.fillStyle = "#9473ff39"; ctx.fillRect(0, y - 2, w, gap); }
    ctx.font = font(style);
    if (style.numbers) { ctx.fillStyle = dark ? "#a8a5ba" : "#665e75"; ctx.fillText(String(index + 1), pad, y); }
    let x = pad + gutter;
    for (const token of tokens) {
      if (x >= w) break;
      ctx.fillStyle = token.color || fg;
      ctx.fillText(token.content, x, y);
      x += ctx.measureText(token.content).width;
    }
  });
  ctx.restore(); strokeBox(ctx, style, w, h);
}

function shape(ctx: Paint, layer: Layer, ellipse = false) {
  const { style, width: w, height: h } = layer;
  const inset = Math.min(w / 2, h / 2, style.strokeWidth / 2);
  ctx.beginPath();
  if (ellipse || style.shape === "ellipse") ctx.ellipse(w / 2, h / 2, w / 2 - inset, h / 2 - inset, 0, 0, Math.PI * 2);
  else if (style.shape === "triangle") { ctx.moveTo(w / 2, inset); ctx.lineTo(w - inset, h - inset); ctx.lineTo(inset, h - inset); ctx.closePath(); }
  else box(ctx, inset, inset, w - inset * 2, h - inset * 2, style.radius);
  const scale = Math.hypot(ctx.getTransform().a, ctx.getTransform().b);
  ctx.shadowBlur = style.shadow * scale; ctx.shadowColor = style.shadowColor; ctx.shadowOffsetY = style.shadow * 0.42 * scale;
  ctx.fillStyle = style.fill; ctx.fill();
  ctx.shadowColor = "transparent";
  if (style.strokeWidth) { ctx.strokeStyle = style.stroke; ctx.lineWidth = style.strokeWidth; ctx.stroke(); }
}

function effect(ctx: Paint, layer: Layer) {
  const { width: w, height: h, style } = layer;
  const matrix = ctx.getTransform();
  const scale = Math.max(0.1, Math.min(Math.hypot(matrix.a, matrix.b), 3, 2200 / Math.max(w, h)));
  const sw = Math.max(1, Math.ceil(w * scale)), sh = Math.max(1, Math.ceil(h * scale));
  const source = canvasOf(sw, sh);
  const copy = source.getContext("2d") as Paint;
  const inverse = matrix.inverse();
  copy.setTransform(scale, 0, 0, scale, 0, 0);
  copy.transform(inverse.a, inverse.b, inverse.c, inverse.d, inverse.e, inverse.f);
  copy.drawImage(ctx.canvas, 0, 0);
  ctx.save();
  box(ctx, 0, 0, w, h, style.annotation === "magnify" ? Math.min(w, h) / 2 : style.radius); ctx.clip();
  if (style.annotation === "pixelate") {
    const tiny = canvasOf(Math.max(1, Math.round(w / 14)), Math.max(1, Math.round(h / 14)));
    (tiny.getContext("2d") as Paint).drawImage(source, 0, 0, tiny.width, tiny.height);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(tiny, 0, 0, w, h);
  } else if (style.annotation === "magnify") {
    ctx.drawImage(source, sw * 0.25, sh * 0.25, sw * 0.5, sh * 0.5, 0, 0, w, h);
  } else {
    ctx.filter = `blur(${Math.max(4, style.strokeWidth) * scale}px)`;
    ctx.drawImage(source, -4, -4, w + 8, h + 8);
  }
  ctx.restore();
  if (style.annotation === "magnify") shape(ctx, { ...layer, style: { ...style, fill: "#00000000" } }, true);
}

function annotation(ctx: Paint, layer: Layer) {
  const { style, width: w, height: h } = layer;
  const tool = style.annotation;
  if (["blur", "pixelate", "magnify"].includes(tool)) { effect(ctx, layer); return; }
  if (tool === "redact") {
    ctx.globalAlpha = 1; ctx.fillStyle = style.fill.slice(0, 7); ctx.fillRect(0, 0, w, h); return;
  }
  if (tool === "marker" || tool === "label" || tool === "callout") {
    if (tool !== "label") {
      shape(ctx, layer, tool === "marker");
      if (tool === "callout") {
        ctx.beginPath(); ctx.moveTo(w * 0.2, h * 0.86); ctx.lineTo(w * 0.27, h); ctx.lineTo(w * 0.37, h * 0.86);
        ctx.fillStyle = style.fill; ctx.fill();
      }
    }
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = font(style, Math.min(style.size, h * 0.66));
    ctx.fillStyle = style.color; ctx.fillText(style.text || (tool === "marker" ? "1" : "Label"), w / 2, h / 2, w * 0.88);
    return;
  }
  if (!["line", "arrow", "pen"].includes(tool)) { shape(ctx, layer, tool === "circle"); return; }
  const raw = style.points.length > 1 ? style.points : [[0, style.reverse ? 1 : 0], [1, style.reverse ? 0 : 1]];
  const points = raw.map(([x, y]) => [x * w, y * h] as const);
  ctx.beginPath(); ctx.moveTo(...points[0]);
  points.slice(1).forEach((point) => ctx.lineTo(...point));
  ctx.strokeStyle = style.stroke; ctx.lineWidth = Math.max(1, style.strokeWidth); ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.stroke();
  if (tool !== "arrow" || style.arrowhead === "none") return;
  function head([x, y]: readonly [number, number], [fromX, fromY]: readonly [number, number]) {
    const angle = Math.atan2(y - fromY, x - fromX);
    const size = Math.max(12, style.strokeWidth * 3);
    ctx.beginPath(); ctx.moveTo(x - size * Math.cos(angle - 0.45), y - size * Math.sin(angle - 0.45));
    ctx.lineTo(x, y); ctx.lineTo(x - size * Math.cos(angle + 0.45), y - size * Math.sin(angle + 0.45)); ctx.stroke();
  }
  head(points.at(-1)!, points.at(-2)!);
  if (style.arrowhead === "both") head(points[0], points[1]);
}

export function applyTransform(ctx: Paint, layer: Layer) {
  ctx.translate(layer.x, layer.y);
  ctx.rotate(layer.rotation * Math.PI / 180);
  ctx.transform(1, layer.skewY, layer.skewX, 1, 0, 0);
  ctx.scale(layer.scaleX, layer.scaleY);
}

export function paintProject(ctx: Paint, project: Project, resources: Resources) {
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, project.width, project.height); ctx.clip();
  paintBackground(ctx, project.background, project.width, project.height, resources);
  const children = new Map<string | undefined, Layer[]>();
  for (const layer of project.layers) {
    const siblings = children.get(layer.parent);
    if (siblings) siblings.push(layer); else children.set(layer.parent, [layer]);
  }
  function draw(parent?: string) {
    for (const layer of children.get(parent) ?? []) {
      if (!layer.visible) continue;
      const { width, height, style } = layer;
      ctx.save(); applyTransform(ctx, layer); ctx.globalAlpha *= layer.opacity;
      switch (layer.type) {
        case "group": draw(layer.id); break;
        case "image": case "screenshot": screenshot(ctx, style, width, height, resources); break;
        case "browser": browser(ctx, style, width, height, resources); break;
        case "device": device(ctx, style, width, height, resources); break;
        case "code": codeBlock(ctx, layer, resources); break;
        case "text": paintText(ctx, style, width, height); break;
        case "shape": case "background": shape(ctx, layer); break;
        case "annotation": annotation(ctx, layer); break;
      }
      ctx.restore();
    }
  }
  draw();
  ctx.restore();
}
