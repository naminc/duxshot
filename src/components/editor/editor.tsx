"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";

import { useCallback, useEffect, useRef, useState } from "react";
import { useStore } from "zustand";
import { DropdownMenu } from "radix-ui";
import {
  ArrowDown, ArrowUp, ChevronDown, CircleHelp, CodeXml, Copy, Download, Eye, EyeOff, FolderOpen, Focus, Grid3X3,
  Group as GroupIcon, Hand, Image as ImageIcon, ImagePlus, Layers3, LayoutTemplate, Lock, LockOpen, Magnet,
  Minus, MousePointer2, Paintbrush, PanelsTopLeft, PenLine, Plus, Redo2, Settings2, Smartphone, Square, Trash2, Type, Undo2, Ungroup,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Brand } from "@/components/site/header";
import { SiteControls } from "@/components/site/site-controls";
import { importImage, safeName } from "@/engine/assets";
import { download } from "@/engine/export";
import { annotationTools, emptyProject, MAX_DOCUMENT_PIXELS, MAX_LAYERS, MAX_PROJECT_BYTES, makeLayer, modes, type ImageAsset, type Layer, type Mode, type Project } from "@/engine/model";
import { copyProject, database, projectFile, readProject, recent, save, thumbnail } from "@/engine/persistence";
import { exampleCode, makeTemplate, starter, templates } from "@/engine/templates";
import { sectionCopy, url, type Locale } from "@/i18n/site";
import { createEditor, type EditorStore } from "@/stores/editor";
import { CanvasWorkspace, type CanvasTool, type View } from "./canvas";
import { ExportDialog, Modal, ShortcutDialog } from "./dialogs";
import { Inspector } from "./inspector";
import "./editor.css";
import "./fonts";

const layerIcons = { image: ImageIcon, screenshot: ImageIcon, text: Type, shape: Square, code: CodeXml, device: Smartphone,
  browser: PanelsTopLeft, background: Paintbrush, annotation: PenLine, group: GroupIcon };
const toolsVi = ["Mũi tên", "Đường thẳng", "Hình chữ nhật", "Hình tròn", "Tô sáng", "Nhãn", "Số thứ tự", "Chú thích", "Vẽ tay", "Làm mờ", "Pixel hóa", "Che phủ đặc", "Kính lúp"];
const toolsEn = ["Arrow", "Line", "Rectangle", "Circle", "Highlight", "Text label", "Numbered marker", "Callout", "Freehand", "Decorative blur", "Pixelation", "Solid redaction", "Magnifier"];
const editables = "input, textarea, select, [contenteditable=true], [role=textbox]";
const fitView = { zoom: "fit", x: 0, y: 0 } as const;

function ToolbarButton({ label, active, children, ...props }: {
  label: string; active?: boolean; children: React.ReactNode; disabled?: boolean; onClick?: () => void;
}) {
  return <Button variant="icon" size="small" className={active ? "tool-active" : undefined} aria-label={label} title={label} {...props}>{children}</Button>;
}

function PanelMenu({ label, icon, children }: { label: string; icon: React.ReactNode; children: React.ReactNode }) {
  return <DropdownMenu.Root>
    <DropdownMenu.Trigger asChild><Button variant="ghost" size="small" title={label} aria-label={label}>{icon}<ChevronDown size={12} /></Button></DropdownMenu.Trigger>
    <DropdownMenu.Portal><DropdownMenu.Content className="menu editor-menu" align="start" sideOffset={6}>{children}</DropdownMenu.Content></DropdownMenu.Portal>
  </DropdownMenu.Root>;
}

function LayersPanel({ store, locale }: { store: EditorStore; locale: Locale }) {
  const vi = locale === "vi";
  const project = useStore(store, (state) => state.project);
  const selection = useStore(store, (state) => state.selection);
  const dragged = useRef<string | null>(null);
  function list(parent?: string, depth = 0): React.ReactNode {
    return project.layers.filter((layer) => layer.parent === parent).toReversed().map((layer) => {
      const Icon = layerIcons[layer.type];
      const selected = selection.includes(layer.id);
      return <div key={layer.id}>
        <div className={`layer-row ${selected ? "is-selected" : ""}`} style={{ paddingLeft: 4 + depth * 12 }}
          draggable onDragStart={(event) => { dragged.current = layer.id; event.dataTransfer.setData("text/plain", layer.id); event.dataTransfer.effectAllowed = "move"; }}
          onDragEnd={() => { dragged.current = null; }}
          onDragOver={(event) => { if (dragged.current) event.preventDefault(); }}
          onDrop={(event) => { if (!dragged.current) return; event.preventDefault(); store.getState().moveBefore(dragged.current, layer.id); dragged.current = null; }}>
          <button type="button" className="layer-select" aria-pressed={selected} onClick={(event) => {
            if (event.shiftKey || event.ctrlKey || event.metaKey) store.getState().select(selected ? selection.filter((id) => id !== layer.id) : [...selection, layer.id]);
            else store.getState().select([layer.id]);
          }}><Icon size={15} /><span>{layer.name || (vi ? "Lớp chưa đặt tên" : "Unnamed layer")}</span></button>
          <ToolbarButton label={layer.visible ? vi ? "Ẩn lớp" : "Hide layer" : vi ? "Hiện lớp" : "Show layer"} onClick={() => store.getState().transact((draft) => {
            const entry = draft.layers.find(({ id }) => id === layer.id)!; entry.visible = !entry.visible;
          })}>{layer.visible ? <Eye size={14} /> : <EyeOff size={14} />}</ToolbarButton>
          <ToolbarButton label={layer.locked ? vi ? "Mở khóa lớp" : "Unlock layer" : vi ? "Khóa lớp" : "Lock layer"} onClick={() => store.getState().transact((draft) => {
            const entry = draft.layers.find(({ id }) => id === layer.id)!; entry.locked = !entry.locked;
          })}>{layer.locked ? <Lock size={14} /> : <LockOpen size={14} />}</ToolbarButton>
        </div>
        {layer.type === "group" && list(layer.id, depth + 1)}
      </div>;
    });
  }
  const first = selection[0];
  return <>
    <div className="layer-list" aria-label={vi ? "Thứ tự lớp" : "Layer order"}>{list()}
      {!project.layers.length && <p className="panel-note">{vi ? "Thêm ảnh, chữ hoặc hình để bắt đầu." : "Add an image, text, or a shape to get started."}</p>}
      <button className="canvas-layer" onClick={() => store.getState().select([])}><Paintbrush size={15} />{vi ? "Nền bố cục" : "Canvas background"}<span style={{ background: project.background.stops[0].color }} /></button>
    </div>
    <div className="layer-actions">
      <ToolbarButton label={vi ? "Đưa lên" : "Bring forward"} disabled={!first} onClick={() => store.getState().order(first, "up")}><ArrowUp size={15} /></ToolbarButton>
      <ToolbarButton label={vi ? "Đưa xuống" : "Send backward"} disabled={!first} onClick={() => store.getState().order(first, "down")}><ArrowDown size={15} /></ToolbarButton>
      <ToolbarButton label={vi ? "Nhóm lớp" : "Group layers"} disabled={selection.length < 2} onClick={() => store.getState().group()}><GroupIcon size={15} /></ToolbarButton>
      <ToolbarButton label={vi ? "Xóa lớp" : "Delete layers"} disabled={!selection.length} onClick={() => store.getState().remove()}><Trash2 size={15} /></ToolbarButton>
    </div>
  </>;
}

export default function Editor({ mode, locale }: { mode: Mode; locale: Locale }) {
  const searchParams = useSearchParams();
  const search = searchParams.toString();
  const vi = locale === "vi";
  const t = useTranslations("editor");
  const [store] = useState(() => createEditor(starter(mode, locale)));
  const project = useStore(store, (state) => state.project);
  const selection = useStore(store, (state) => state.selection);
  const past = useStore(store, (state) => state.past.length);
  const future = useStore(store, (state) => state.future.length);
  const [view, setView] = useState<View>(fitView);
  const [tool, setTool] = useState<CanvasTool>("select");
  const [space, setSpace] = useState(false);
  const [snapping, setSnapping] = useState(true);
  const [grid, setGrid] = useState(false);
  const [panel, setPanel] = useState<"layers" | "templates" | "assets">("layers");
  const [mobile, setMobile] = useState<"left" | "right" | null>(null);
  const [dialog, setDialog] = useState<"export" | "shortcuts" | "reset" | null>(null);
  const [status, setStatus] = useState<"loading" | "saving" | "saved" | "error">("loading");
  const [savedProject, setSavedProject] = useState<Project>();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const [working, setWorking] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const projectInput = useRef<HTMLInputElement>(null);
  const importIntent = useRef<"add" | "background" | "replace" | "favicon">("add");
  const importTarget = useRef("");
  const zoom = useCallback((multiplier: number) => setView((current) => {
    const element = document.querySelector<HTMLElement>(".canvas-workspace");
    const { width, height } = store.getState().project;
    const fit = element ? Math.max(0.025, Math.min((element.clientWidth - 54) / width, (element.clientHeight - 52) / height, 1)) : 1;
    return { ...current, zoom: Math.max(0.025, Math.min(5, (typeof current.zoom === "number" ? current.zoom : fit) * multiplier)) };
  }), [store]);

  const showError = useCallback((issue: unknown) => setError(issue instanceof Error ? issue.message : String(issue)), []);
  function attempt(action: () => void) { try { action(); } catch (issue) { showError(issue); } }

  useEffect(() => {
    let active = true;
    const query = new URLSearchParams(search);
    async function open() {
      const template = templates.find((entry) => entry.id === query.get("template"));
      const id = query.get("project");
      if (id === store.getState().project.id) return;
      const custom = query.get("custom");
      let start: Project | undefined;
      if (template) start = makeTemplate(template, locale);
      else if (custom) {
        const record = await database.templates.get(custom);
        if (record) start = copyProject(record.project);
      } else if (id) {
        start = (await database.projects.get(id))?.project;
        if (!start) throw new Error(vi ? "Không tìm thấy dự án cục bộ." : "That local project could not be found.");
      } else if (!query.has("new")) start = (await recent(mode))[0]?.project;
      else start = starter(mode, locale);
      if (!active) return;
      if (start) store.getState().load(start);
      setReady(true);
      const target = store.getState().project.layers.find(({ type }) => type === "code");
      if (mode === "code" && target) store.getState().select([target.id]);
    }
    void open().catch((issue) => { if (active) { showError(issue); setReady(true); } });
    return () => { active = false; };
  }, [mode, locale, vi, showError, store, search]);

  useEffect(() => {
    if (!ready) return;
    return () => { void save(store.getState().project).catch(showError); };
  }, [ready, store, showError]);

  useEffect(() => {
    if (!ready) return;
    let active = true;
    const timer = setTimeout(() => {
      setStatus("saving");
      void save(project).then(() => {
        if (!active) return;
        setSavedProject(project);
        setStatus("saved");
        const route = new URL(location.href);
        route.searchParams.delete("new"); route.searchParams.delete("custom"); route.searchParams.delete("template");
        route.searchParams.set("project", project.id);
        if (route.href !== location.href) window.history.replaceState(null, "", route);
        void thumbnail(project).then((preview) => active ? save(project, preview) : undefined).catch((issue) => {
          if (active) setMessage(vi ? "Đã lưu dự án. Không thể tạo ảnh xem trước." : "Project saved. Could not generate its thumbnail.");
          console.warn("DuxShot project thumbnail", issue);
        });
      }).catch((issue) => { if (active) { setStatus("error"); showError(issue); } });
    }, 500);
    function flush() {
      void save(store.getState().project).catch(showError);
    }
    function whenHidden() { if (document.visibilityState === "hidden") flush(); }
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", whenHidden);
    return () => { active = false; clearTimeout(timer); window.removeEventListener("pagehide", flush); document.removeEventListener("visibilitychange", whenHidden); };
  }, [ready, project, showError, store, vi]);

  const place = useCallback((asset: ImageAsset, intent: typeof importIntent.current, target: string) => {
    const state = store.getState();
    const current = state.project;
    if (!current.assets.some(({ id }) => id === asset.id) && (current.assets.length >= 100 ||
      current.assets.reduce((sum, item) => sum + item.data.length, asset.data.length) > MAX_PROJECT_BYTES - 1_000_000 ||
      current.assets.reduce((sum, item) => sum + item.width * item.height, asset.width * asset.height) > MAX_DOCUMENT_PIXELS)) {
      throw new Error(vi ? "Dự án đã đạt giới hạn dung lượng ảnh." : "This project has reached its image storage budget.");
    }
    const sample = current.layers.length === 1 && current.layers[0].style.sample !== "none" && !current.layers[0].style.asset ? current.layers[0] : null;
    const entry = current.layers.find(({ id }) => id === target);
    const replace = intent === "replace" || intent === "favicon" ? entry : intent === "add" ? sample : undefined;
    if (!replace && intent !== "background" && current.layers.length >= MAX_LAYERS) throw new Error(vi ? "Đã đạt giới hạn số lớp." : "This composition has reached the layer limit.");
    const fit = Math.min(1, current.width * 0.78 / asset.width, current.height * 0.78 / asset.height);
    const width = Math.max(1, Math.round(asset.width * fit)), height = Math.max(1, Math.round(asset.height * fit));
    const layer = makeLayer("screenshot", { name: asset.name.slice(0, 120), x: (current.width - width) / 2, y: (current.height - height) / 2,
      width, height, style: { asset: asset.id, shadow: 30, radius: 16, fit: "contain" } });
    state.transact((draft) => {
      if (!draft.assets.some(({ id }) => id === asset.id)) draft.assets.push(asset);
      if (intent === "background") { draft.background.kind = "image"; draft.background.asset = asset.id; }
      else if (replace) {
        const destination = draft.layers.find(({ id }) => id === replace.id)!;
        if (intent === "favicon") destination.style.favicon = asset.id;
        else {
          destination.style.asset = asset.id;
          if (sample && intent === "add" && ["image", "screenshot"].includes(destination.type)) {
            Object.assign(destination, { x: layer.x, y: layer.y, width, height, name: layer.name, rotation: 0 });
            destination.style.fit = "contain";
          }
        }
      } else draft.layers.push(layer);
    }, intent === "background" ? [] : [replace?.id ?? layer.id]);
  }, [store, vi]);

  const importFiles = useCallback(async (files: ArrayLike<File>, intent: typeof importIntent.current = "add", target = "") => {
    setWorking(true); setError("");
    try {
      const list = Array.from(files);
      let imported = 0;
      const failures: string[] = [];
      for (const item of (intent === "add" ? list : list.slice(0, 1))) {
        try { place(await importImage(item), intent, target); imported++; }
        catch (issue) { failures.push(issue instanceof Error ? issue.message : String(issue)); }
      }
      if (imported) setMessage(vi ? `Đã nhập ${imported} ảnh` : `${imported} ${imported === 1 ? "image" : "images"} imported`);
      if (failures.length) setError([...new Set(failures)].join(" "));
    } finally { setWorking(false); }
  }, [place, vi]);

  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      if (dialog || (event.target instanceof Element && event.target.closest(editables))) return;
      const state = store.getState();
      const key = event.key.toLowerCase();
      const cmd = event.metaKey || event.ctrlKey;
      const arrows: Record<string, [number, number]> = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] };
      let command: (() => void) | undefined;
      if (cmd && key === "z") command = event.shiftKey ? state.redo : state.undo;
      if (cmd && key === "c" && state.selection.length) command = state.copy;
      if (cmd && key === "d") command = state.duplicate;
      if (cmd && key === "a") command = () => state.select(state.project.layers.filter(({ parent, locked, visible }) => !parent && !locked && visible).map(({ id }) => id));
      if (cmd && key === "g") command = event.shiftKey ? state.ungroup : state.group;
      if (!cmd && key === "escape") command = () => { setTool("select"); state.select([]); setMobile(null); };
      if (!cmd && ["backspace", "delete"].includes(key) && state.selection.length) command = state.remove;
      if (!cmd && event.code === "Space" && !(event.target instanceof HTMLButtonElement)) command = () => setSpace(true);
      if (!cmd && ["+", "="].includes(key)) command = () => zoom(1.2);
      if (!cmd && key === "-") command = () => zoom(1 / 1.2);
      if (!cmd && key === "0") command = () => setView(fitView);
      if (!cmd && key === "1") command = () => setView({ x: 0, y: 0, zoom: 1 });
      if (!cmd && arrows[key] && state.selection.length) command = () => state.nudge(arrows[key][0] * (event.shiftKey ? 10 : 1), arrows[key][1] * (event.shiftKey ? 10 : 1));
      if (command) { event.preventDefault(); try { command(); } catch (issue) { showError(issue); } }
    }
    function keyup(event: KeyboardEvent) { if (event.code === "Space") setSpace(false); }
    function blur() { setSpace(false); }
    function paste(event: ClipboardEvent) {
      if (dialog || (event.target instanceof Element && event.target.closest(editables))) return;
      const images = Array.from(event.clipboardData?.files ?? []).filter((item) => item.type.startsWith("image/"));
      if (images.length) { event.preventDefault(); void importFiles(images); }
      else { try { store.getState().paste(); } catch (issue) { showError(issue); } }
    }
    window.addEventListener("keydown", keydown); window.addEventListener("keyup", keyup); window.addEventListener("paste", paste); window.addEventListener("blur", blur);
    return () => { window.removeEventListener("keydown", keydown); window.removeEventListener("keyup", keyup); window.removeEventListener("paste", paste); window.removeEventListener("blur", blur); };
  }, [store, dialog, zoom, importFiles, showError]);

  function choose(intent: typeof importIntent.current = "add") {
    importIntent.current = intent;
    importTarget.current = store.getState().selection[0] ?? "";
    file.current?.click();
  }

  function createLayer(type: Layer["type"]) {
    const options: Partial<Layer["style"]> = {};
    let width = Math.min(project.width, 420), height = Math.min(project.height, 240);
    let name: string = type;
    if (type === "text") { name = vi ? "Chữ" : "Text"; options.text = vi ? "Tiêu đề của bạn" : "Your headline"; options.fill = "#00000000"; height = 102; }
    if (type === "shape") { name = vi ? "Hình chữ nhật" : "Rectangle"; options.fill = "#f5e6ff"; }
    if (type === "code") { name = vi ? "Đoạn mã" : "Code snippet"; options.font = "JetBrains Mono"; options.text = exampleCode; options.size = 20; options.language = "typescript"; options.shadow = 28; width = Math.min(630, project.width); height = Math.min(405, project.height); }
    if (type === "device") { name = vi ? "Điện thoại" : "Phone"; options.frame = "phone"; options.fill = "#211a2f"; options.sample = "mobile"; options.radius = 34; width = Math.min(245, project.width); height = Math.min(530, project.height); }
    if (type === "browser") { name = vi ? "Cửa sổ trình duyệt" : "Browser window"; options.frame = "minimal"; options.sample = "dashboard"; width = Math.min(638, project.width); height = Math.min(415, project.height); }
    if (type === "background") { name = vi ? "Lớp nền" : "Background layer"; width = project.width; height = project.height; options.fill = "#e9deff"; options.radius = 0; }
    attempt(() => store.getState().add(makeLayer(type, { name, x: (project.width - width) / 2, y: (project.height - height) / 2, width, height, style: options })));
    setPanel("layers"); setTool("select");
  }

  async function saveTemplate() {
    try {
      const next = copyProject(project);
      await database.templates.put({ id: next.id, name: next.name, updated: next.updated, project: next });
      setMessage(vi ? "Đã lưu mẫu cục bộ" : "Saved to local templates");
    } catch (issue) { showError(issue); }
  }

  function applyTemplate(id: string) {
    const template = templates.find((entry) => entry.id === id);
    if (!template) return;
    const next = makeTemplate(template, locale);
    store.getState().transact((draft) => {
      Object.assign(draft, { ...next, id: draft.id, mode: draft.mode });
    }, []);
    setView(fitView); setPanel("layers");
  }

  return <main className="editor" id="main-content">
    <h1 className="sr-only">{sectionCopy(locale, mode).title}</h1>
    <div className="editor-top">
      <Brand locale={locale} />
      <PanelMenu label={sectionCopy(locale, mode).title} icon={<span className="mode-label">{sectionCopy(locale, mode).title}</span>}>
        {modes.map((item) => <DropdownMenu.Item key={item} asChild><Link href={url(locale, item)}>{sectionCopy(locale, item).title}</Link></DropdownMenu.Item>)}
      </PanelMenu>
      <div className="editor-name"><input aria-label={t("projectName")} value={project.name} maxLength={120} onChange={(event) => {
        const name = event.target.value; store.getState().transact((draft) => { draft.name = name; });
      }} onBlur={() => { if (!store.getState().project.name.trim()) store.getState().transact((draft) => { draft.name = vi ? "Bố cục chưa đặt tên" : "Untitled composition"; }); }} /><span>{status === "error" ? t("saveError") : savedProject === project ? t("saved") : ready ? t("saving") : t("opening")}</span></div>
      <div className="editor-top-right">
        <PanelMenu label={t("projectActions")} icon={<FolderOpen size={16} />}>
          <DropdownMenu.Item asChild><Link href={url(locale, "projects")}>{t("projects")}</Link></DropdownMenu.Item>
          <DropdownMenu.Item asChild><Link href={`${url(locale, mode)}?new=1`}>{t("newProject")}</Link></DropdownMenu.Item>
          <DropdownMenu.Item onSelect={() => projectInput.current?.click()}>{t("importProject")}</DropdownMenu.Item>
          <DropdownMenu.Item onSelect={() => attempt(() => download(projectFile(project), `${safeName(project.name)}.duxshot`))}>{t("downloadProject")}</DropdownMenu.Item>
          <DropdownMenu.Item onSelect={() => void saveTemplate()}>{t("saveTemplate")}</DropdownMenu.Item>
          <DropdownMenu.Item onSelect={() => setDialog("reset")}>{t("reset")}</DropdownMenu.Item>
        </PanelMenu>
        <span className="editor-site-controls"><SiteControls locale={locale} section={mode} /></span>
        <Button variant="primary" size="small" onClick={() => setDialog("export")}><Download size={15} />{t("export")}</Button>
      </div>
    </div>
    <div className="editor-tools">
      <Button variant="outline" size="small" onClick={() => choose()}><ImagePlus size={16} />{t("import")}</Button>
      <div className="tool-divider" />
      <ToolbarButton label={t("select")} active={tool === "select" && !space} onClick={() => setTool("select")}><MousePointer2 size={16} /></ToolbarButton>
      <ToolbarButton label={t("pan")} active={tool === "pan" || space} onClick={() => setTool(tool === "pan" ? "select" : "pan")}><Hand size={16} /></ToolbarButton>
      <PanelMenu label={t("addLayer")} icon={<Plus size={17} />}>
        {(["text", "shape", "code", "device", "browser", "background"] as const).map((type) => {
          const Icon = layerIcons[type];
          return <DropdownMenu.Item key={type} onSelect={() => createLayer(type)}><Icon size={14} />{t(type)}</DropdownMenu.Item>;
        })}
      </PanelMenu>
      <PanelMenu label={t("annotate")} icon={<PenLine size={16} />}>
        {annotationTools.map((item, index) => <DropdownMenu.Item key={item} onSelect={() => setTool(item)}>{(vi ? toolsVi : toolsEn)[index]}</DropdownMenu.Item>)}
      </PanelMenu>
      {!["select", "pan"].includes(tool) && <span className="active-tool-name">{(vi ? toolsVi : toolsEn)[annotationTools.indexOf(tool as typeof annotationTools[number])]}</span>}
      <div className="tool-divider" />
      <ToolbarButton label={t("undo")} disabled={!past} onClick={() => store.getState().undo()}><Undo2 size={16} /></ToolbarButton>
      <ToolbarButton label={t("redo")} disabled={!future} onClick={() => store.getState().redo()}><Redo2 size={16} /></ToolbarButton>
      <span className="editor-spacer" />
      <ToolbarButton label={t("grid")} active={grid} onClick={() => setGrid(!grid)}><Grid3X3 size={16} /></ToolbarButton>
      <ToolbarButton label={t("guides")} active={snapping} onClick={() => setSnapping(!snapping)}><Magnet size={16} /></ToolbarButton>
      <ToolbarButton label={t("shortcuts")} onClick={() => setDialog("shortcuts")}><CircleHelp size={17} /></ToolbarButton>
    </div>
    <div className="editor-body">
      <aside className={`editor-sidebar left-panel ${mobile === "left" ? "mobile-open" : ""}`}>
        <div className="panel-tabs">
          {([["layers", Layers3], ["assets", ImageIcon], ["templates", LayoutTemplate]] as const).map(([item, Icon]) =>
            <button key={item} className={panel === item ? "selected" : ""} onClick={() => setPanel(item)} aria-pressed={panel === item}><Icon size={14} />{t(item)}</button>)}
        </div>
        {panel === "layers" && <LayersPanel store={store} locale={locale} />}
        {panel === "assets" && <div className="side-content">
          <Button variant="outline" size="small" onClick={() => choose()}><ImagePlus size={15} />{t("import")}</Button>
          <div className="asset-list">{project.assets.map((asset) => <button className="asset-card" title={asset.name} key={asset.id} onClick={() => attempt(() => place(asset, "add", ""))}>
            <span style={{ backgroundImage: `url("${asset.data}")` }} /><small>{asset.name}</small></button>)}</div>
          {!project.assets.length && <p className="panel-note">{t("assetEmpty")}</p>}
        </div>}
        {panel === "templates" && <div className="side-content">
          <Button asChild size="small"><Link href={url(locale, "templates")}>{t("allTemplates")}</Link></Button>
          <div className="template-mini">{templates.slice(0, 8).map((template) => <button key={template.id} onClick={() => applyTemplate(template.id)}>
            <span style={{ backgroundImage: `url(/media/${template.id}.webp),linear-gradient(135deg,${template.colors.join(",")})` }} />{vi ? template.titleVi : template.title}</button>)}</div>
        </div>}
      </aside>
      <div className="editor-center">
        <div className="canvas-caption"><span>{project.width} × {project.height}</span><span>{t("canvas")}</span></div>
        <CanvasWorkspace store={store} locale={locale} view={view} setView={setView} tool={space ? "pan" : tool} grid={grid} snapping={snapping}
          onDrop={(files) => void importFiles(files)} onError={showError} onDraw={() => setTool("select")} />
        {working && <div className="studio-notice" role="status">{t("processing")}</div>}
        {(error || message) && <div className={`studio-notice ${error ? "error-notice" : ""}`} role={error ? "alert" : "status"}>
          <span>{error || message}</span><Button variant="ghost" size="small" onClick={() => { setError(""); setMessage(""); }}>{t("dismiss")}</Button></div>}
      </div>
      <aside className={`editor-sidebar right-panel ${mobile === "right" ? "mobile-open" : ""}`}><Inspector store={store} locale={locale}
        importBackground={() => choose("background")} chooseAsset={choose} /></aside>
    </div>
    <div className="editor-status">
      <span className="editor-local"><i />{t("local")}</span>
      <div className="status-selection">
        {!!selection.length && <><ToolbarButton label={t("duplicate")} onClick={() => attempt(store.getState().duplicate)}><Copy size={14} /></ToolbarButton>
          <ToolbarButton label={t("ungroup")} onClick={() => attempt(store.getState().ungroup)}><Ungroup size={14} /></ToolbarButton></>}
        <span>{t("selected", { count: selection.length })}</span>
      </div>
      <div className="zoom-tools">
        <ToolbarButton label={t("zoomOut")} onClick={() => zoom(1 / 1.2)}><Minus size={15} /></ToolbarButton>
        <PanelMenu label={t("zoom")} icon={<span>{view.zoom === "fit" ? t("fit") : `${Math.round(view.zoom * 100)}%`}</span>}>
          <DropdownMenu.Item onSelect={() => setView(fitView)}>{t("fitCanvas")}</DropdownMenu.Item>
          {[0.25, 0.5, 1, 2, 4].map((value) => <DropdownMenu.Item key={value} onSelect={() => setView({ x: 0, y: 0, zoom: value })}>{value * 100}%</DropdownMenu.Item>)}
        </PanelMenu>
        <ToolbarButton label={t("zoomIn")} onClick={() => zoom(1.2)}><Plus size={15} /></ToolbarButton>
        <ToolbarButton label={t("fitCanvas")} onClick={() => setView(fitView)}><Focus size={15} /></ToolbarButton>
      </div>
    </div>
    <nav className="mobile-studio-nav" aria-label={t("panels")}>
      <Button variant={mobile === "left" ? "primary" : "ghost"} size="small" onClick={() => setMobile(mobile === "left" ? null : "left")}><Layers3 size={16} />{t("layers")}</Button>
      <Button variant={mobile === null ? "primary" : "ghost"} size="small" onClick={() => setMobile(null)}><Focus size={16} />{t("canvas")}</Button>
      <Button variant={mobile === "right" ? "primary" : "ghost"} size="small" onClick={() => setMobile(mobile === "right" ? null : "right")}><Settings2 size={16} />{t("inspect")}</Button>
    </nav>
    <input type="file" hidden ref={file} accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" multiple onChange={(event) => {
      if (event.target.files?.length) void importFiles(Array.from(event.target.files), importIntent.current, importTarget.current);
      event.target.value = "";
    }} />
    <input type="file" hidden ref={projectInput} accept=".duxshot,application/json" onChange={(event) => {
      const input = event.target.files?.[0]; event.target.value = "";
      if (input) void readProject(input).then((next) => { store.getState().load(next); setView(fitView); }, showError);
    }} />
    {dialog === "export" && <ExportDialog open onOpen={(open) => { if (!open) setDialog(null); }} project={project} locale={locale}
      apply={(config) => store.getState().transact((draft) => { draft.export = config; })} />}
    <ShortcutDialog open={dialog === "shortcuts"} onOpen={(open) => setDialog(open ? "shortcuts" : null)} locale={locale} />
    <Modal open={dialog === "reset"} onOpen={(open) => setDialog(open ? "reset" : null)} title={t("reset")} description={t("resetDescription")}>
      <div className="dialog-actions"><Button onClick={() => setDialog(null)}>{t("cancel")}</Button><Button variant="primary" onClick={() => {
        store.getState().load(emptyProject(mode, vi ? "Bố cục chưa đặt tên" : "Untitled composition")); setView(fitView); setDialog(null);
      }}>{t("reset")}</Button></div>
    </Modal>
  </main>;
}
