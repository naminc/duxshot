"use client";

import { useState, type ReactNode } from "react";
import { useStore } from "zustand";
import {
  AlignCenter, AlignEndHorizontal, AlignLeft, AlignRight, AlignStartHorizontal, BetweenHorizontalEnd, BetweenVerticalEnd,
  ChevronDown, ImagePlus, Layers2, Plus, Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { background, codeThemes, fontFamilies, frames, languages, annotationTools, type Background, type Layer, type LayerStyle } from "@/engine/model";
import { canvasPresets } from "@/engine/templates";
import type { Alignment, EditorStore } from "@/stores/editor";
import type { Locale } from "@/i18n/site";

export const backgroundPresets = [
  ["Lavender", "#e2d5ff", "#9567e9"], ["Peach", "#fff1d5", "#ef9aa5"], ["Mint", "#e1f9e5", "#75bda7"],
  ["Sky", "#dfecff", "#8198ec"], ["Midnight", "#434165", "#20172f"], ["Rose", "#fbdbe8", "#c66aaf"],
  ["Amber", "#fff0b9", "#e5a467"], ["Slate", "#f3eff4", "#b4aabc"],
] as const;

const tr = (locale: Locale, en: string, vi: string) => locale === "vi" ? vi : en;

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="field"><span>{label}</span>{children}</label>;
}

export function Numeric({ label, value, min = -65536, max = 65536, step = 1, set }: {
  label: string; value: number; min?: number; max?: number; step?: number; set: (value: number) => void;
}) {
  function commit(input: HTMLInputElement) {
    const number = input.valueAsNumber;
    if (!Number.isFinite(number)) { input.value = String(value); return; }
    const next = Math.max(min, Math.min(max, number));
    input.value = String(next);
    if (next !== value) set(next);
  }
  return <Field label={label}><input key={value} type="number" min={min} max={max} step={step} defaultValue={Number(value.toFixed(3))}
    onBlur={(event) => commit(event.currentTarget)} onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }} /></Field>;
}

function Choice<T extends string>({ label, value, values, set }: {
  label: string; value: T; values: readonly T[]; set: (value: T) => void;
}) {
  return <Field label={label}><select value={value} onChange={(event) => set(event.target.value as T)}>{values.map((item) => <option key={item} value={item}>{item.replaceAll("-", " ")}</option>)}</select></Field>;
}

function Toggle({ label, checked, set }: { label: string; checked: boolean; set: (next: boolean) => void }) {
  return <label className="check-field"><span>{label}</span><input type="checkbox" checked={checked} onChange={(event) => set(event.target.checked)} /></label>;
}

function TextField({ label, value, set, max = 160 }: { label: string; value: string; set: (next: string) => void; max?: number }) {
  return <Field label={label}><input value={value} maxLength={max} onChange={(event) => set(event.target.value)} /></Field>;
}

export function parseColor(value: string) {
  const text = value.trim().toLowerCase();
  if (/^#[0-9a-f]{6}([0-9a-f]{2})?$/.test(text)) return text;
  if (/^#[0-9a-f]{3}$/.test(text)) return "#" + [...text.slice(1)].map((letter) => letter.repeat(2)).join("");
  const rgb = /^rgb\(\s*(\d+)\s*[, ]\s*(\d+)\s*[, ]\s*(\d+)\s*\)$/.exec(text);
  const hex = (channels: number[]) => "#" + channels.map((channel) => Math.round(channel).toString(16).padStart(2, "0")).join("");
  if (rgb) {
    const channels = rgb.slice(1).map(Number);
    if (channels.every((entry) => entry >= 0 && entry <= 255)) return hex(channels);
  }
  const hsl = /^hsl\(\s*([\d.]+)\s*[, ]\s*([\d.]+)%\s*[, ]\s*([\d.]+)%\s*\)$/.exec(text);
  if (hsl) {
    const [hue, saturation, lightness] = hsl.slice(1).map(Number);
    if (![hue, saturation, lightness].every(Number.isFinite) || saturation > 100 || lightness > 100) return null;
    const light = lightness / 100;
    const amplitude = saturation / 100 * Math.min(light, 1 - light);
    return hex([0, 8, 4].map((n) => {
      const k = (n + hue / 30) % 12;
      return 255 * (light - amplitude * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
    }));
  }
  return null;
}

function Color({ label, value, set }: { label: string; value: string; set: (color: string) => void }) {
  const [error, setError] = useState(false);
  return <div className="field"><span>{label}</span><div className="color-field">
    <input type="color" aria-label={`${label} picker`} value={value.slice(0, 7)} onChange={(event) => set(event.target.value)} />
    <input key={value} aria-label={label} defaultValue={value.toUpperCase()} aria-invalid={error}
      onInput={() => { if (error) setError(false); }}
      onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }}
      onBlur={(event) => {
        const color = parseColor(event.target.value);
        setError(!color);
        if (color && color !== value) set(color);
      }} />
  </div>{error && <span className="field-error">#RRGGBB · rgb(0, 0, 0) · hsl(0, 0%, 0%)</span>}</div>;
}

function Fold({ title, children, open = false }: { title: string; children: ReactNode; open?: boolean }) {
  return <details className="inspector-section" open={open || undefined}>
    <summary>{title}<ChevronDown size={15} /></summary><div className="inspector-fields">{children}</div>
  </details>;
}

function CanvasFields({ store, locale, importBackground, current }: {
  store: EditorStore; locale: Locale; importBackground: () => void; current: boolean;
}) {
  const project = useStore(store, (state) => state.project);
  const [recent, setRecent] = useState<string[]>([]);
  const [favorites, setFavorites] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try { return (JSON.parse(localStorage.getItem("duxshot-colors") ?? "[]") as string[]).filter((value) => typeof value === "string" && !!parseColor(value)); } catch { return []; }
  });
  const bg = project.background;
  const change = <K extends keyof Background>(key: K, value: Background[K]) =>
    store.getState().transact((draft) => { draft.background[key] = value; });
  const setColor = (value: string) => {
    setRecent((all) => [value, ...all.filter((color) => color !== value)].slice(0, 8));
    change("color", value);
  };
  const kinds: [Background["kind"], string, string][] = [
    ["linear", "Gradient", "Chuyển màu"], ["solid", "Solid", "Màu"], ["pattern", "Pattern", "Họa tiết"],
    ["procedural", "Effects", "Hiệu ứng"], ["image", "Image", "Ảnh"], ["transparent", "Clear", "Trong suốt"],
  ];
  return <>
    <Fold title={tr(locale, "Canvas", "Khung vẽ")} open>
      <div className="field-pair">
        <Numeric label={tr(locale, "Width", "Rộng")} value={project.width} min={1} max={8192} set={(value) => store.getState().transact((draft) => { draft.width = Math.round(value); })} />
        <Numeric label={tr(locale, "Height", "Cao")} value={project.height} min={1} max={8192} set={(value) => store.getState().transact((draft) => { draft.height = Math.round(value); })} />
      </div>
      <Field label={tr(locale, "Size preset", "Mẫu kích thước")}><select value="" onChange={(event) => {
        const preset = canvasPresets[Number(event.target.value)];
        if (!preset || event.target.value === "") return;
        store.getState().transact((draft) => { draft.width = preset[1]; draft.height = preset[2]; });
      }}><option value="">{tr(locale, "Choose a preset", "Chọn kích thước")}</option>{canvasPresets.map(([label, width, height], index) => <option key={label} value={index}>{label} · {width} × {height}</option>)}</select></Field>
    </Fold>
    <Fold title={tr(locale, "Background", "Hình nền")} open={current}>
      <div className="segmented background-tabs" role="group" aria-label={tr(locale, "Background type", "Loại nền")}>
        {kinds.map(([kind, en, vi]) => <button type="button" key={kind} aria-pressed={bg.kind === kind || kind === "linear" && bg.kind === "radial"}
          onClick={() => change("kind", kind)}>{tr(locale, en, vi)}</button>)}
      </div>
      {bg.kind === "solid" && <>
        <Color label={tr(locale, "Color", "Màu")} value={bg.color} set={setColor} />
        <div className="swatch-grid">{[...new Set([...favorites, ...recent])].map((color) => <button className="swatch" aria-label={color} key={color} style={{ background: color }} onClick={() => setColor(color)} />)}</div>
        <Button size="small" onClick={() => {
          const next = [bg.color, ...favorites.filter((item) => item !== bg.color)].slice(0, 16);
          setFavorites(next); try { localStorage.setItem("duxshot-colors", JSON.stringify(next)); } catch { /* The preset remains available in this session. */ }
        }}><Plus size={14} />{tr(locale, "Save color preset", "Lưu mẫu màu")}</Button>
      </>}
      {["linear", "radial", "procedural"].includes(bg.kind) && <>
        <div className="swatch-grid">{backgroundPresets.map(([name, a, b]) =>
          <button className="swatch" title={name} aria-label={name} key={name} style={{ background: `linear-gradient(135deg,${a},${b})` }} onClick={() =>
            store.getState().transact((draft) => { draft.background.stops = background(a, b).stops; })} />)}</div>
        {bg.kind !== "procedural"
          ? <Choice label={tr(locale, "Gradient type", "Loại chuyển màu")} value={bg.kind as "linear" | "radial"} values={["linear", "radial"]} set={(value) => change("kind", value)} />
          : <Choice label={tr(locale, "Effect", "Hiệu ứng")} value={bg.procedural} values={["mesh", "aurora", "soft-light", "waves", "grain", "spotlight", "geometric"]} set={(value) => change("procedural", value)} />}
        <div className="field-pair"><Numeric label={tr(locale, "Angle", "Góc")} value={bg.angle} min={-360} max={360} set={(value) => change("angle", value)} />
          {bg.kind === "procedural" && <Numeric label={tr(locale, "Seed", "Hạt giống")} min={0} max={2147483647} value={bg.seed} set={(value) => change("seed", Math.round(value))} />}</div>
        <div className="field-pair">
          <Numeric label="X (%)" value={bg.x * 100} min={0} max={100} set={(value) => change("x", value / 100)} />
          <Numeric label="Y (%)" value={bg.y * 100} min={0} max={100} set={(value) => change("y", value / 100)} />
        </div>
        {bg.stops.map((stop, index) => <div className="gradient-stop" key={index}>
          <Color label={`${tr(locale, "Stop", "Điểm")} ${index + 1}`} value={stop.color} set={(value) =>
            store.getState().transact((draft) => { draft.background.stops[index].color = value; })} />
          <Numeric label="%" value={stop.position * 100} min={0} max={100} set={(value) =>
            store.getState().transact((draft) => { draft.background.stops[index].position = value / 100; })} />
          {bg.stops.length > 2 && <Button variant="icon" size="small" aria-label={tr(locale, "Remove stop", "Xóa điểm")} onClick={() =>
            change("stops", bg.stops.filter((_, item) => item !== index))}><Trash2 size={13} /></Button>}
        </div>)}
        {bg.stops.length < 12 && <Button size="small" onClick={() => change("stops", [...bg.stops, { color: "#ffffff", position: 0.5 }])}><Plus size={14} />{tr(locale, "Add stop", "Thêm điểm màu")}</Button>}
      </>}
      {bg.kind === "pattern" && <>
        <Choice label={tr(locale, "Pattern", "Họa tiết")} value={bg.pattern} values={["grid", "dots", "noise", "diagonal", "checkerboard", "waves", "geometric"]} set={(value) => change("pattern", value)} />
        <Color label={tr(locale, "Base", "Màu nền")} value={bg.color} set={setColor} />
        <Color label={tr(locale, "Pattern color", "Màu họa tiết")} value={bg.stops[1].color} set={(color) => store.getState().transact((draft) => { draft.background.stops[1].color = color; })} />
      </>}
      {bg.kind === "image" && <>
        <Button size="small" onClick={importBackground}><ImagePlus size={14} />{tr(locale, "Choose background image", "Chọn ảnh nền")}</Button>
        <Choice label={tr(locale, "Fit", "Khớp ảnh")} value={bg.fit} values={["cover", "contain"]} set={(value) => change("fit", value)} />
        <div className="field-pair"><Numeric label="X (%)" value={bg.x * 100} min={0} max={100} set={(value) => change("x", value / 100)} /><Numeric label="Y (%)" value={bg.y * 100} min={0} max={100} set={(value) => change("y", value / 100)} /></div>
        <div className="field-pair">
          <Numeric label={tr(locale, "Blur", "Làm mờ")} value={bg.blur} min={0} max={100} set={(value) => change("blur", value)} />
          <Numeric label={tr(locale, "Opacity (%)", "Độ đục (%)")} value={bg.opacity * 100} min={0} max={100} set={(value) => change("opacity", value / 100)} />
          <Numeric label={tr(locale, "Brightness (%)", "Độ sáng (%)")} value={bg.brightness * 100} min={10} max={300} set={(value) => change("brightness", value / 100)} />
          <Numeric label={tr(locale, "Scale (%)", "Tỷ lệ (%)")} value={bg.scale * 100} min={10} max={500} set={(value) => change("scale", value / 100)} />
        </div>
      </>}
    </Fold>
  </>;
}

function LayerFields({ layer, store, locale, chooseAsset }: {
  layer: Layer; store: EditorStore; locale: Locale; chooseAsset: (target: "replace" | "favicon") => void;
}) {
  const style = layer.style;
  const edit = <K extends keyof Layer>(key: K, value: Layer[K]) => store.getState().transact((draft) => {
    const current = draft.layers.find(({ id }) => id === layer.id);
    if (current) current[key] = value;
  });
  const change = <K extends keyof LayerStyle>(key: K, value: LayerStyle[K]) =>
    store.getState().transact((draft) => { const current = draft.layers.find(({ id }) => id === layer.id); if (current) current.style[key] = value; });
  const isImage = ["image", "screenshot", "device", "browser"].includes(layer.type);
  const isWindow = layer.type === "browser" || layer.type === "device";
  const text = ["text", "code", "annotation"].includes(layer.type);
  return <>
    <Fold title={tr(locale, "Transform", "Biến đổi")} open>
      <TextField label={tr(locale, "Layer name", "Tên lớp")} value={layer.name} max={120} set={(value) => edit("name", value)} />
      <div className="field-pair">
        <Numeric label="X" value={layer.x} set={(value) => edit("x", value)} /><Numeric label="Y" value={layer.y} set={(value) => edit("y", value)} />
        <Numeric label={tr(locale, "Width", "Rộng")} value={layer.width} min={1} max={8192} set={(value) => edit("width", Math.round(value))} />
        <Numeric label={tr(locale, "Height", "Cao")} value={layer.height} min={1} max={8192} set={(value) => edit("height", Math.round(value))} />
        <Numeric label={tr(locale, "Rotation", "Xoay")} value={layer.rotation} min={-360} max={360} set={(value) => edit("rotation", value)} />
        <Numeric label={tr(locale, "Opacity (%)", "Độ đục (%)")} value={layer.opacity * 100} min={0} max={100} set={(value) => edit("opacity", value / 100)} />
        <Numeric label={tr(locale, "Scale X (%)", "Tỷ lệ X (%)")} value={layer.scaleX * 100} min={1} max={3200} set={(value) => edit("scaleX", value / 100)} />
        <Numeric label={tr(locale, "Scale Y (%)", "Tỷ lệ Y (%)")} value={layer.scaleY * 100} min={1} max={3200} set={(value) => edit("scaleY", value / 100)} />
        <Numeric label={tr(locale, "Skew X", "Nghiêng X")} value={layer.skewX} step={0.05} min={-1.5} max={1.5} set={(value) => edit("skewX", value)} />
        <Numeric label={tr(locale, "Skew Y", "Nghiêng Y")} value={layer.skewY} step={0.05} min={-1.5} max={1.5} set={(value) => edit("skewY", value)} />
      </div>
    </Fold>
    {isImage && <Fold title={tr(locale, isWindow ? "Frame & image" : "Image", isWindow ? "Khung và ảnh" : "Ảnh")} open>
      <Button size="small" onClick={() => chooseAsset("replace")}><ImagePlus size={14} />{tr(locale, "Replace image", "Thay ảnh")}</Button>
      <Choice label={tr(locale, "Fit", "Khớp ảnh")} value={style.fit} values={["cover", "contain"]} set={(value) => change("fit", value)} />
      {isWindow && <>
        <Choice label={tr(locale, "Frame", "Khung")} value={style.frame} values={layer.type === "device" ? frames.slice(0, 4) : frames.slice(4)} set={(value) => change("frame", value)} />
        <Color label={tr(locale, "Frame color", "Màu khung")} value={style.fill} set={(value) => change("fill", value)} />
        {layer.type === "device" && <Button size="small" onClick={() => store.getState().transact((draft) => {
          const item = draft.layers.find(({ id }) => id === layer.id);
          if (item) [item.width, item.height] = [item.height, item.width];
        })}>{tr(locale, "Switch orientation", "Đổi hướng")}</Button>}
        {layer.type === "browser" && <>
          <TextField label="URL" value={style.url} max={300} set={(value) => change("url", value)} />
          <TextField label={tr(locale, "Window title", "Tiêu đề cửa sổ")} value={style.title} set={(value) => change("title", value)} />
          <Button size="small" onClick={() => chooseAsset("favicon")}>{tr(locale, "Set favicon", "Đặt favicon")}</Button>
          <div className="field-pair">
            <Numeric label={tr(locale, "Toolbar height", "Chiều cao thanh")} min={12} max={250} value={style.chrome} set={(value) => change("chrome", value)} />
            <Color label={tr(locale, "Chrome text", "Màu chữ")} value={style.color} set={(value) => change("color", value)} />
          </div>
          <Toggle label={tr(locale, "Toolbar", "Thanh công cụ")} checked={style.toolbar} set={(value) => change("toolbar", value)} />
          <Toggle label={tr(locale, "Window controls", "Nút điều khiển")} checked={style.controls} set={(value) => change("controls", value)} />
        </>}
      </>}
      <div className="field-pair">
        <Numeric label={tr(locale, "Crop X (%)", "Cắt X (%)")} min={0} max={100} value={style.cropX * 100} set={(value) => change("cropX", value / 100)} />
        <Numeric label={tr(locale, "Crop Y (%)", "Cắt Y (%)")} min={0} max={100} value={style.cropY * 100} set={(value) => change("cropY", value / 100)} />
        <Numeric label={tr(locale, "Crop zoom (%)", "Thu phóng (%)")} min={100} max={600} value={style.cropZoom * 100} set={(value) => change("cropZoom", value / 100)} />
        <Numeric label={tr(locale, "Perspective (%)", "Phối cảnh (%)")} min={-65} max={65} value={style.perspective * 100} set={(value) => change("perspective", value / 100)} />
      </div>
    </Fold>}
    {text && <Fold title={tr(locale, layer.type === "code" ? "Code" : "Text & typography", layer.type === "code" ? "Mã nguồn" : "Kiểu chữ")} open={layer.type === "code" || layer.type === "text"}>
      <Field label={tr(locale, layer.type === "code" ? "Source code" : "Text", layer.type === "code" ? "Mã nguồn" : "Nội dung")}>
        <textarea className={layer.type === "code" ? "code-input" : ""} rows={layer.type === "code" ? 8 : 3} value={style.text}
          maxLength={24_000} spellCheck={false} onChange={(event) => change("text", event.target.value)} />
      </Field>
      {layer.type === "code" && <>
        <Choice label={tr(locale, "Language", "Ngôn ngữ")} values={languages} value={style.language} set={(value) => change("language", value)} />
        <Choice label={tr(locale, "Syntax theme", "Màu cú pháp")} values={codeThemes} value={style.theme} set={(value) => change("theme", value)} />
        <TextField label={tr(locale, "Filename", "Tên tệp")} value={style.filename} set={(value) => change("filename", value)} />
        <TextField label={tr(locale, "Window title", "Tiêu đề cửa sổ")} value={style.title} set={(value) => change("title", value)} />
        <TextField label={tr(locale, "Highlight lines (1,3–5)", "Tô dòng (1,3–5)")} value={style.highlight} max={300} set={(value) => change("highlight", value.replaceAll("–", "-"))} />
        <div className="field-pair">
          <Numeric label={tr(locale, "Padding", "Khoảng đệm")} min={0} max={500} value={style.padding} set={(value) => change("padding", value)} />
          <Numeric label={tr(locale, "Tab size", "Kích thước tab")} min={1} max={12} value={style.tab} set={(value) => change("tab", Math.round(value))} />
        </div>
        <Toggle label={tr(locale, "Line numbers", "Số dòng")} checked={style.numbers} set={(value) => change("numbers", value)} />
        <Toggle label={tr(locale, "Window controls", "Nút điều khiển")} checked={style.controls} set={(value) => change("controls", value)} />
        <Toggle label={tr(locale, "Transparent code panel", "Khung mã trong suốt")} checked={style.transparent} set={(value) => change("transparent", value)} />
      </>}
      <Choice label={tr(locale, "Font family", "Phông chữ")} value={style.font} values={fontFamilies} set={(value) => change("font", value)} />
      <div className="field-pair">
        <Numeric label={tr(locale, "Size", "Cỡ chữ")} min={6} max={480} value={style.size} set={(value) => change("size", value)} />
        <Numeric label={tr(locale, "Weight", "Độ đậm")} min={100} max={900} step={100} value={style.weight} set={(value) => change("weight", value)} />
        <Numeric label={tr(locale, "Line height", "Độ cao dòng")} min={0.8} max={3} step={0.05} value={style.lineHeight} set={(value) => change("lineHeight", value)} />
        {layer.type !== "code" && <Numeric label={tr(locale, "Letter spacing", "Khoảng cách chữ")} min={-10} max={50} step={0.1} value={style.spacing} set={(value) => change("spacing", value)} />}
      </div>
      <Toggle label={tr(locale, "Italic", "In nghiêng")} checked={style.italic} set={(value) => change("italic", value)} />
      {layer.type === "text" && <>
        <Choice label={tr(locale, "Alignment", "Căn lề")} value={style.align} values={["left", "center", "right"]} set={(value) => change("align", value)} />
        <Toggle label={tr(locale, "Wrap text", "Xuống dòng")} checked={style.wrap} set={(value) => change("wrap", value)} />
      </>}
      {layer.type !== "code" && <Color label={tr(locale, "Text color", "Màu chữ")} value={style.color} set={(value) => change("color", value)} />}
    </Fold>}
    {layer.type !== "group" && <Fold title={tr(locale, "Appearance", "Hiển thị")} open={layer.type !== "code"}>
      {layer.type === "annotation" && <>
        <Choice label={tr(locale, "Tool", "Công cụ")} value={style.annotation} values={annotationTools} set={(value) => change("annotation", value)} />
        {style.annotation === "arrow" && <Choice label={tr(locale, "Arrowheads", "Đầu mũi tên")} value={style.arrowhead} values={["end", "both", "none"]} set={(value) => change("arrowhead", value)} />}
        {["blur", "pixelate"].includes(style.annotation) && <p className="panel-note">{tr(locale, "Decorative effect. Use Solid redaction for confidential information.", "Hiệu ứng trang trí. Dùng che phủ đặc để bảo vệ thông tin mật.")}</p>}
        {style.annotation === "redact" && <p className="panel-note">{tr(locale, "Export a raster image for sharing. The editable project still contains the original image.", "Xuất ảnh raster để chia sẻ. Dự án chỉnh sửa vẫn chứa ảnh gốc.")}</p>}
      </>}
      {layer.type === "shape" && <Choice label={tr(locale, "Shape", "Hình dạng")} value={style.shape} values={["rectangle", "ellipse", "triangle"]} set={(value) => change("shape", value)} />}
      {["shape", "text", "annotation", "background"].includes(layer.type) && <Color label={tr(locale, "Fill", "Tô màu")} value={style.fill} set={(value) => change("fill", value)} />}
      <div className="field-pair">
        <Numeric label={tr(locale, "Corner radius", "Bo góc")} min={0} max={1024} value={style.radius} set={(value) => change("radius", value)} />
        <Numeric label={tr(locale, "Shadow", "Bóng")} min={0} max={180} value={style.shadow} set={(value) => change("shadow", value)} />
        <Numeric label={tr(locale, "Border width", "Độ rộng viền")} min={0} max={100} value={style.strokeWidth} set={(value) => change("strokeWidth", value)} />
        <Color label={tr(locale, "Border color", "Màu viền")} value={style.stroke} set={(value) => change("stroke", value)} />
      </div>
      {style.shadow > 0 && <Color label={tr(locale, "Shadow color", "Màu bóng")} value={style.shadowColor} set={(value) => change("shadowColor", value)} />}
    </Fold>}
  </>;
}

const alignments = [
  ["left", AlignLeft, "Left", "Trái"], ["center", AlignCenter, "Center", "Giữa"], ["right", AlignRight, "Right", "Phải"],
  ["top", AlignStartHorizontal, "Top", "Trên"], ["middle", AlignCenter, "Middle", "Trung tâm"], ["bottom", AlignEndHorizontal, "Bottom", "Dưới"],
  ["distribute-x", BetweenHorizontalEnd, "Distribute horizontally", "Phân bố ngang"],
  ["distribute-y", BetweenVerticalEnd, "Distribute vertically", "Phân bố dọc"],
] as const;

export function Inspector({ store, locale, importBackground, chooseAsset }: {
  store: EditorStore; locale: Locale; importBackground: () => void; chooseAsset: (target: "replace" | "favicon") => void;
}) {
  const project = useStore(store, (state) => state.project);
  const selection = useStore(store, (state) => state.selection);
  const selected = selection.length === 1 ? project.layers.find(({ id }) => id === selection[0]) : undefined;
  return <>
    <div className="panel-title"><Layers2 size={16} /><strong>{tr(locale, "Inspector", "Thuộc tính")}</strong>
      {!!selection.length && <Button size="small" variant="ghost" onClick={() => store.getState().select([])}>{tr(locale, "Canvas", "Khung vẽ")}</Button>}</div>
    {!!selection.length && <Fold title={tr(locale, "Align & distribute", "Căn chỉnh và phân bố")} open={selection.length > 1}>
      <div className="align-controls">{alignments.map(([key, Icon, name, vi]) => <Button key={key} variant="icon" size="small" title={tr(locale, name, vi)}
        aria-label={tr(locale, name, vi)} disabled={key.startsWith("distribute") && selection.length < 3}
        onClick={() => store.getState().align(key as Alignment)}><Icon size={15} /></Button>)}</div>
    </Fold>}
    {selected && <LayerFields key={selected.id} layer={selected} store={store} locale={locale} chooseAsset={chooseAsset} />}
    <CanvasFields store={store} locale={locale} importBackground={importBackground} current={!selected} />
  </>;
}
