"use client";

import Link from "next/link";

import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Download, FolderOpen, Heart, Import, Plus, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/editor/dialogs";
import { safeName } from "@/engine/assets";
import { batchExport, download } from "@/engine/export";
import { copyProject, database, projectFile, readProject, recent, save, type ProjectRecord } from "@/engine/persistence";
import { categories, makeTemplate, templates } from "@/engine/templates";
import { url, type Locale } from "@/i18n/site";
import "@/components/editor/editor.css";
import "@/components/editor/fonts";

const categoryVi = ["Lập trình", "Đoạn mã", "Ra mắt sản phẩm", "Website", "Ứng dụng di động", "Mạng xã hội", "Hồ sơ", "Tối giản", "Tối", "Sáng", "Marketing", "Trước và sau"];

export function Gallery({ locale }: { locale: Locale }) {
  const vi = locale === "vi";
  const [filter, setFilter] = useState("");
  const [scope, setScope] = useState<"all" | "favorites" | "local">("all");
  const [category, setCategory] = useState("");
  const [favorites, setFavorites] = useState<string[]>([]);
  const [custom, setCustom] = useState<{ id: string; name: string }[]>([]);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<(typeof templates)[number] | null>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    let active = true;
    void database.templates.orderBy("updated").reverse().toArray().then((entries) => {
      if (active) setCustom(entries);
    }, (issue: Error) => { if (active) setError(issue.message); });
    queueMicrotask(() => {
      try {
        const parsed: unknown = JSON.parse(localStorage.getItem("duxshot-favorites") ?? "[]");
        if (active && Array.isArray(parsed)) setFavorites(parsed.filter((item): item is string => typeof item === "string"));
      } catch { if (active) setError(vi ? "Không thể đọc mẫu yêu thích." : "Could not read your template favorites."); }
    });
    return () => { active = false; };
  }, [vi]);
  const search = filter.trim().toLocaleLowerCase(locale);
  const filtered = templates.filter((entry) => (!category || category === entry.category) &&
    (scope !== "favorites" || favorites.includes(entry.id)) &&
    `${entry.title} ${entry.titleVi} ${entry.category} ${entry.caption} ${entry.captionVi}`.toLocaleLowerCase(locale).includes(search));
  function mark(id: string) {
    const next = favorites.includes(id) ? favorites.filter((item) => item !== id) : [...favorites, id];
    try { localStorage.setItem("duxshot-favorites", JSON.stringify(next)); setFavorites(next); }
    catch (issue) { setError(issue instanceof Error ? issue.message : String(issue)); }
  }
  async function importTemplate(file: File) {
    try {
      const project = await readProject(file);
      const entry = { id: project.id, name: project.name, updated: project.updated, project };
      await database.templates.put(entry);
      setCustom([entry, ...custom]); setScope("local"); setError("");
    } catch (issue) { setError(issue instanceof Error ? issue.message : String(issue)); }
  }
  return <>
    <div className="library-bar">
      <label className="library-search"><Search size={16} /><input type="search" placeholder={vi ? "Tìm mẫu…" : "Search templates…"} aria-label={vi ? "Tìm mẫu" : "Search templates"} value={filter} onChange={(event) => setFilter(event.target.value)} /></label>
      <select aria-label={vi ? "Danh mục" : "Category"} value={category} disabled={scope === "local"} onChange={(event) => setCategory(event.target.value)}><option value="">{vi ? "Mọi danh mục" : "All categories"}</option>
        {categories.map((item, index) => <option key={item} value={item}>{vi ? categoryVi[index] : item}</option>)}</select>
      <div className="library-tabs">
        {([["all", vi ? "Khám phá" : "Explore"], ["favorites", vi ? "Yêu thích" : "Favorites"], ["local", vi ? "Mẫu cục bộ" : "Local templates"]] as const).map(([value, label]) =>
          <Button variant={scope === value ? "primary" : "outline"} key={value} size="small" aria-pressed={scope === value} onClick={() => setScope(value)}>{label}</Button>)}
      </div>
      <Button size="small" onClick={() => input.current?.click()}><Import size={15} />{vi ? "Nhập mẫu" : "Import template"}</Button>
      <input type="file" hidden accept=".duxshot,application/json" ref={input} onChange={(event) => {
        const file = event.target.files?.[0]; event.target.value = ""; if (file) void importTemplate(file);
      }} />
    </div>
    {error && <p className="field-error" role="alert">{error}</p>}
    {scope === "local" ? <div className="local-template-list">
      {custom.filter((entry) => entry.name.toLocaleLowerCase(locale).includes(search)).map((entry) => <div key={entry.id}>
        <strong>{entry.name}</strong><Button size="small" asChild><Link href={`${url(locale, "studio")}?custom=${entry.id}`}>{vi ? "Mở mẫu" : "Use template"}<ArrowUpRight size={14} /></Link></Button>
        <Button aria-label={vi ? "Xuất mẫu" : "Export template"} variant="icon" size="small" onClick={() => {
          void database.templates.get(entry.id).then((record) => {
            if (record) download(projectFile(record.project), `${safeName(entry.name)}.duxshot`);
          }).catch((issue: Error) => setError(issue.message));
        }}><Download size={15} /></Button>
      </div>)}
      {!custom.length && <p>{vi ? "Lưu một bố cục thành mẫu trong Studio hoặc nhập tệp mẫu." : "Save a composition as a template in Studio, or import a template file."}</p>}
    </div> : <div className="gallery-grid">
      {filtered.map((entry) => <article className="gallery-card" key={entry.id}>
        <button className="gallery-image" aria-label={`${vi ? "Xem trước" : "Preview"} ${vi ? entry.titleVi : entry.title}`} onClick={() => setPreview(entry)}
          style={{ backgroundImage: `url(/media/${entry.id}.webp),linear-gradient(135deg,${entry.colors.join(",")})` }} />
        <div className="gallery-info"><div><h2>{vi ? entry.titleVi : entry.title}</h2><p>{vi ? categoryVi[categories.indexOf(entry.category)] : entry.category}</p></div>
          <Button variant="icon" size="small" aria-label={vi ? "Yêu thích" : "Favorite"} aria-pressed={favorites.includes(entry.id)} onClick={() => mark(entry.id)}>
            <Heart size={16} fill={favorites.includes(entry.id) ? "currentColor" : "none"} /></Button>
          <Button variant="ghost" size="small" asChild><Link href={`${url(locale, "studio")}?template=${entry.id}`}>{vi ? "Dùng" : "Use"}<ArrowUpRight size={14} /></Link></Button>
        </div>
      </article>)}
      {!filtered.length && <p>{vi ? "Không có mẫu phù hợp." : "No templates match your filters."}</p>}
    </div>}
    <Modal open={!!preview} onOpen={(open) => { if (!open) setPreview(null); }}
      title={preview ? vi ? preview.titleVi : preview.title : ""} description={preview ? vi ? preview.captionVi : preview.caption : ""}>
      {preview && <>
        <div className="gallery-modal-image" role="img" aria-label={vi ? preview.titleVi : preview.title} style={{ backgroundImage: `url(/media/${preview.id}.webp)` }} />
        <div className="dialog-actions"><Button size="small" onClick={() => {
          try { download(projectFile(makeTemplate(preview, locale)), `${preview.id}.duxshot`); }
          catch (issue) { setError(issue instanceof Error ? issue.message : String(issue)); }
        }}><Download size={15} />{vi ? "Xuất mẫu" : "Export template"}</Button>
          <Button asChild variant="primary"><Link href={`${url(locale, "studio")}?template=${preview.id}`}>{vi ? "Dùng mẫu" : "Use template"}<ArrowUpRight size={15} /></Link></Button></div>
      </>}
    </Modal>
  </>;
}

export function Projects({ locale }: { locale: Locale }) {
  const vi = locale === "vi";
  const [records, setRecords] = useState<ProjectRecord[]>([]);
  const [selection, setSelection] = useState<string[]>([]);
  const [remove, setRemove] = useState<ProjectRecord | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const upload = useRef<HTMLInputElement>(null);
  const abort = useRef<AbortController | null>(null);
  useEffect(() => {
    let active = true;
    void recent().then((entries) => { if (active) setRecords(entries); }, (issue: Error) => { if (active) setError(issue.message); });
    return () => { active = false; abort.current?.abort(); };
  }, []);
  async function run(action: () => Promise<void>) {
    setError("");
    try { await action(); setRecords(await recent()); }
    catch (issue) { setError(issue instanceof Error ? issue.message : String(issue)); }
  }
  return <>
    <div className="library-bar">
      <Button variant="primary" size="small" asChild><Link href={`${url(locale, "studio")}?new=1`}><Plus size={15} />{vi ? "Dự án mới" : "New project"}</Link></Button>
      <Button size="small" onClick={() => upload.current?.click()}><Import size={15} />{vi ? "Nhập dự án" : "Import project"}</Button>
      <Button size="small" disabled={!selection.length && !busy} onClick={() => {
        if (abort.current) { abort.current.abort(); return; }
        const controller = new AbortController();
        abort.current = controller; setBusy(true); setProgress(0);
        void batchExport(records.filter(({ id }) => selection.includes(id)).map(({ project }) => ({ project, config: { ...project.export, format: "png" } })),
          ({ completed }) => setProgress(completed), controller.signal).then((blob) => download(blob, "duxshot-projects.zip"), (issue: Error) => {
          if (!controller.signal.aborted) setError(issue.message);
        }).finally(() => { setBusy(false); abort.current = null; });
      }}><Download size={15} />{busy ? `${vi ? "Hủy" : "Cancel"} · ${progress}/${selection.length}` : vi ? "Xuất ảnh đã chọn (ZIP)" : "Export selected images (ZIP)"}</Button>
      <input ref={upload} hidden type="file" accept=".duxshot,application/json" onChange={(event) => {
        const file = event.target.files?.[0]; event.target.value = "";
        if (file) void run(async () => save(await readProject(file)));
      }} />
    </div>
    <p className="library-note">{vi ? "Dữ liệu trình duyệt có thể bị xóa. Hãy tải tệp .duxshot cho các dự án quan trọng." : "Browser storage can be cleared. Download a .duxshot file for projects you want to keep."}</p>
    {error && <p role="alert" className="field-error">{error}</p>}
    {!records.length && <div className="library-empty"><FolderOpen size={30} /><h2>{vi ? "Chưa có dự án" : "No local projects yet"}</h2>
      <p>{vi ? "Dự án sẽ tự động lưu sau khi mở studio." : "Your compositions are saved here automatically when you open the studio."}</p></div>}
    <div className="gallery-grid">{records.map((record) => <article className="gallery-card project-card" key={record.id}>
      <Link href={`${url(locale, record.mode)}?project=${record.id}`} className="gallery-image" aria-label={`${vi ? "Mở" : "Open"} ${record.name}`}
        style={record.thumbnail ? { backgroundImage: `url("${record.thumbnail}")` } : undefined}>{!record.thumbnail && <FolderOpen size={24} />}</Link>
      <div className="gallery-info">
        <div><input aria-label={vi ? "Tên dự án" : "Project name"} defaultValue={record.name} maxLength={120} onBlur={(event) => {
          const name = event.target.value.trim();
          if (name && name !== record.name) void run(() => save({ ...record.project, name, updated: Date.now() }));
        }} /><p>{new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(record.updated)}</p></div>
        <input type="checkbox" aria-label={`${vi ? "Chọn" : "Select"} ${record.name}`} checked={selection.includes(record.id)}
          onChange={(event) => setSelection(event.target.checked ? [...selection, record.id] : selection.filter((id) => id !== record.id))} />
      </div>
      <div className="project-actions">
        <Button size="small" variant="ghost" onClick={() => void run(() => save(copyProject(record.project, `${record.name} ${vi ? "bản sao" : "copy"}`), record.thumbnail))}>{vi ? "Nhân bản" : "Duplicate"}</Button>
        <Button aria-label={vi ? "Tải tệp dự án" : "Download project file"} variant="icon" size="small" onClick={() => {
          try { download(projectFile(record.project), `${safeName(record.name)}.duxshot`); }
          catch (issue) { setError(issue instanceof Error ? issue.message : String(issue)); }
        }}><Download size={15} /></Button>
        <Button aria-label={vi ? "Xóa dự án" : "Delete project"} variant="icon" size="small" onClick={() => setRemove(record)}><Trash2 size={15} /></Button>
      </div>
    </article>)}</div>
    <Modal open={!!remove} onOpen={(open) => { if (!open) setRemove(null); }} title={vi ? "Xóa dự án?" : "Delete project?"} description={remove?.name ?? ""}>
      <div className="dialog-actions"><Button onClick={() => setRemove(null)}>{vi ? "Hủy" : "Cancel"}</Button>
        <Button variant="primary" onClick={() => { if (remove) void run(async () => {
          await database.projects.delete(remove.id); setSelection(selection.filter((id) => id !== remove.id)); setRemove(null);
        }); }}>{vi ? "Xóa" : "Delete"}</Button></div>
    </Modal>
  </>;
}
