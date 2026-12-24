"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Dialog } from "radix-ui";
import { Clipboard, Download, FolderDown, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { batchExport, download, exportSize, filename, renderExport } from "@/engine/export";
import { safeName } from "@/engine/assets";
import { formats, type ExportConfig, type ProcessingProgress, type Project } from "@/engine/model";
import { projectFile } from "@/engine/persistence";
import { Field } from "./inspector";
import type { Locale } from "@/i18n/site";

export function Modal({ open, onOpen, title, description, children }: { open: boolean; onOpen: (value: boolean) => void; title: string; description: string; children: ReactNode }) {
  return <Dialog.Root open={open} onOpenChange={onOpen}>
    <Dialog.Portal><Dialog.Overlay className="dialog-overlay" /><Dialog.Content className="dialog-content">
      <div className="dialog-head"><Dialog.Title>{title}</Dialog.Title><Dialog.Close asChild><Button variant="icon" size="small" aria-label="Close"><X size={17} /></Button></Dialog.Close></div>
      <Dialog.Description>{description}</Dialog.Description>
      {children}
    </Dialog.Content></Dialog.Portal>
  </Dialog.Root>;
}

const shortcuts = [
  ["Undo / redo", "Hoàn tác / Làm lại", "Ctrl/Cmd + Z / ⇧ + Z"], ["Copy / paste", "Sao chép / Dán", "Ctrl/Cmd + C / V"],
  ["Duplicate", "Nhân bản", "Ctrl/Cmd + D"], ["Select all", "Chọn tất cả", "Ctrl/Cmd + A"],
  ["Delete", "Xóa", "Delete / Backspace"], ["Group / ungroup", "Nhóm / Tách nhóm", "Ctrl/Cmd + G / ⇧ + G"],
  ["Zoom in / out", "Phóng to / Thu nhỏ", "+ / −"], ["Fit / actual size", "Vừa cửa sổ / Kích thước thật", "0 / 1"],
  ["Deselect", "Bỏ chọn", "Esc"], ["Nudge", "Di chuyển", "↑ ↓ ← →"], ["Nudge 10 px", "Di chuyển 10 px", "⇧ + ↑ ↓ ← →"],
  ["Pan canvas", "Kéo khung vẽ", "Space"],
] as const;

export function ShortcutDialog({ open, onOpen, locale }: { open: boolean; onOpen: (value: boolean) => void; locale: Locale }) {
  return <Modal open={open} onOpen={onOpen} title={locale === "vi" ? "Phím tắt" : "Keyboard shortcuts"}
    description={locale === "vi" ? "Sử dụng phím tắt khi đang chỉnh sửa bố cục." : "Use these shortcuts while editing a composition."}>
    <dl className="shortcut-list">{shortcuts.map(([en, vi, keys]) => <div key={en}><dt>{locale === "vi" ? vi : en}</dt><dd><kbd>{keys}</kbd></dd></div>)}</dl>
  </Modal>;
}

export function ExportDialog({ open, onOpen, project, locale, apply }: {
  open: boolean; onOpen: (value: boolean) => void; project: Project; locale: Locale; apply: (config: ExportConfig) => void;
}) {
  const vi = locale === "vi";
  const [options, setOptions] = useState(project.export);
  const [batch, setBatch] = useState<ExportConfig["format"][]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState("");
  const [estimate, setEstimate] = useState<number | null>(null);
  const [progress, setProgress] = useState<ProcessingProgress | null>(null);
  const controller = useRef<AbortController | null>(null);
  const config = options;
  const custom = config.width !== undefined || config.height !== undefined;
  let size: { width: number; height: number } | undefined;
  let invalid = "";
  try { size = exportSize(project, config); } catch (issue) { invalid = issue instanceof Error ? issue.message : String(issue); }
  const previewWidth = size?.width ?? project.width;
  const previewHeight = size?.height ?? project.height;
  useEffect(() => {
    if (!open) return;
    const abort = new AbortController();
    let objectUrl = "";
    const timer = setTimeout(() => {
      const factor = Math.min(400 / previewWidth, 250 / previewHeight);
      const previewConfig: ExportConfig = { ...config, format: config.format === "svg" ? "png" : config.format,
        width: Math.max(1, Math.round(previewWidth * factor)), height: Math.max(1, Math.round(previewHeight * factor)) };
      void renderExport(project, previewConfig, abort.signal).then((blob) => {
        if (abort.signal.aborted) return;
        objectUrl = URL.createObjectURL(blob);
        setPreview(objectUrl);
        setEstimate(Math.round(blob.size / (factor * factor) / 1024));
      }, (issue) => {
        if (!abort.signal.aborted) { setEstimate(null); setPreview(""); setError(issue instanceof Error ? issue.message : String(issue)); }
      });
    }, 130);
    return () => { abort.abort(); clearTimeout(timer); if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [open, project, config, previewWidth, previewHeight]);

  function update(next: Partial<ExportConfig>) {
    setError(""); setOptions({ ...config, ...next });
  }

  async function run(copy = false) {
    if (busy || invalid) return;
    const abort = new AbortController();
    controller.current = abort;
    setError(""); setBusy(true); setProgress(null);
    try {
      if (copy) {
        if (!navigator.clipboard?.write || typeof ClipboardItem === "undefined") throw new Error(vi ? "Trình duyệt không hỗ trợ sao chép ảnh." : "Image clipboard access is unavailable in this browser.");
        const image = renderExport(project, { ...config, format: "png" }, abort.signal);
        await navigator.clipboard.write([new ClipboardItem({ "image/png": image })]);
      } else if (batch.length) {
        const blob = await batchExport(batch.map((format) => ({ project, config: { ...config, format } })), setProgress, abort.signal);
        download(blob, `${safeName(config.filename || project.name)}.zip`);
      } else {
        const blob = await renderExport(project, config, abort.signal);
        download(blob, filename(project, config));
      }
      apply(config);
      onOpen(false);
    } catch (issue) {
      if (!abort.signal.aborted) setError(issue instanceof Error ? issue.message : String(issue));
    } finally { setBusy(false); controller.current = null; }
  }

  return <Modal open={open} onOpen={(value) => { if (!value) controller.current?.abort(); onOpen(value); }}
    title={vi ? "Xuất bố cục" : "Export composition"} description={vi ? "Chọn định dạng và độ phân giải." : "Choose a format and output resolution."}>
    <div className="export-preview">{preview && <div role="img" aria-label={vi ? "Xem trước ảnh xuất" : "Export preview"} style={{ backgroundImage: `url("${preview}")` }} />}</div>
    <div className="dialog-fields">
      <Field label={vi ? "Tên tệp" : "Filename"}><input maxLength={180} placeholder={project.name} value={config.filename} onChange={(event) => update({ filename: event.target.value })} /></Field>
      <div className="field-pair">
        <Field label={vi ? "Định dạng" : "Format"}><select value={config.format} onChange={(event) => update({ format: event.target.value as ExportConfig["format"] })}>
          {formats.map((format) => <option key={format} value={format}>{format.toUpperCase()}</option>)}
        </select></Field>
        <Field label={vi ? "Tỷ lệ" : "Scale"}><select value={custom ? "custom" : config.scale} onChange={(event) =>
          event.target.value === "custom" ? update({ width: size?.width ?? project.width, height: size?.height ?? project.height }) : update({ scale: Number(event.target.value), width: undefined, height: undefined })}>
          {[1, 2, 3, 4].map((value) => <option key={value} value={value}>{value}×</option>)}<option value="custom">{vi ? "Tùy chỉnh" : "Custom"}</option>
        </select></Field>
      </div>
      {custom && <div className="field-pair">
        <Field label={vi ? "Chiều rộng" : "Output width"}><input type="number" min={1} max={8192} value={config.width ?? ""} onChange={(event) => update({ width: Math.max(0, Math.round(Number(event.target.value))) })} /></Field>
        <Field label={vi ? "Chiều cao" : "Output height"}><input type="number" min={1} max={8192} value={config.height ?? ""} onChange={(event) => update({ height: Math.max(0, Math.round(Number(event.target.value))) })} /></Field>
      </div>}
      {["jpeg", "webp"].includes(config.format) && <Field label={`${vi ? "Chất lượng" : "Quality"} · ${Math.round(config.quality * 100)}%`}><input type="range" min={10} max={100} value={config.quality * 100} onChange={(event) => update({ quality: Number(event.target.value) / 100 })} /></Field>}
      {config.format === "svg" && <p className="panel-note">{vi ? "SVG hỗ trợ hình vector với nền màu, chuyển màu hoặc trong suốt." : "SVG supports vector shapes with solid, gradient, or transparent backgrounds."}</p>}
      <div className="export-dimensions">{size && `${size.width} × ${size.height} px`}{estimate !== null && config.format !== "svg" && <span>≈ {estimate.toLocaleString()} KB</span>}</div>
      <details className="batch-form"><summary>{vi ? "Xuất hàng loạt (ZIP)" : "Batch export (ZIP)"}</summary>
        <div>{formats.filter((format) => format !== "svg").map((format) => <label key={format}><input type="checkbox" checked={batch.includes(format)}
          onChange={(event) => setBatch(event.target.checked ? [...batch, format] : batch.filter((item) => item !== format))} />{format.toUpperCase()}</label>)}</div>
      </details>
    </div>
    {(error || invalid) && <p className="field-error" role="alert">{invalid || error}</p>}
    {busy && <progress max={progress?.total || 1} value={progress?.completed} aria-label={vi ? "Tiến trình xuất" : "Export progress"} />}
    <div className="dialog-actions">
      <Button variant="ghost" disabled={busy} onClick={() => {
        try { download(projectFile(project), `${safeName(project.name)}.duxshot`); setError(""); }
        catch (issue) { setError(issue instanceof Error ? issue.message : String(issue)); }
      }}><FolderDown size={16} />{vi ? "Tệp dự án" : "Project file"}</Button>
      {busy
        ? <Button onClick={() => controller.current?.abort()}>{vi ? "Hủy xuất" : "Cancel export"}</Button>
        : <><Button disabled={!!invalid} onClick={() => void run(true)}><Clipboard size={15} />{vi ? "Sao chép" : "Copy"}</Button>
          <Button variant="primary" disabled={!!invalid} onClick={() => void run()}><Download size={16} />{batch.length ? "ZIP" : vi ? "Tải xuống" : "Download"}</Button></>}
    </div>
  </Modal>;
}
