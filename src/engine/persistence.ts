import Dexie, { type Table } from "dexie";
import { toDataUrl, validateProjectImages } from "./assets";
import { deserialize, MAX_PROJECT_BYTES, newId, serialize, type Project } from "./model";

export interface ProjectRecord { id: string; mode: Project["mode"]; name: string; updated: number; project: Project; thumbnail?: string }
interface CustomRecord { id: string; name: string; updated: number; project: Project }

class ProjectsDB extends Dexie {
  projects!: Table<ProjectRecord, string>;
  templates!: Table<CustomRecord, string>;
  constructor() {
    super("DuxShotStudio");
    this.version(1).stores({ projects: "id, mode, updated", templates: "id, updated" });
  }
}

export const database = new ProjectsDB();

export function save(project: Project, thumbnail?: string) {
  return database.transaction("rw", database.projects, async () => {
    const existing = await database.projects.get(project.id);
    if (existing && existing.updated > project.updated) return;
    const name = project.name.trim() || "Untitled composition";
    await database.projects.put({
      id: project.id, name, mode: project.mode, updated: project.updated, project: { ...project, name },
      thumbnail: thumbnail ?? existing?.thumbnail,
    });
  });
}

export async function thumbnail(project: Project) {
  const { renderExport } = await import("./export");
  const blob = await renderExport(project, { ...project.export, width: 280, height: undefined, format: "jpeg", quality: 0.75 });
  return toDataUrl(blob);
}

export function recent(mode?: Project["mode"]) {
  const records = database.projects.orderBy("updated").reverse();
  return (mode ? records.filter((record) => record.mode === mode) : records).toArray();
}

export function copyProject(project: Project, name = project.name) {
  return { ...project, id: newId(), updated: Date.now(), name: name.slice(0, 120) };
}

export async function readProject(file: File) {
  if (file.size > MAX_PROJECT_BYTES) throw new Error("This project file is too large.");
  const project = deserialize(await file.text());
  await validateProjectImages(project);
  return copyProject(project);
}

export function projectFile(project: Project) {
  const refs = new Set([project.background.asset, ...project.layers.flatMap(({ style }) => [style.asset, style.favicon])]);
  return new Blob([serialize({ ...project, assets: project.assets.filter(({ id }) => refs.has(id)) })], { type: "application/json" });
}
