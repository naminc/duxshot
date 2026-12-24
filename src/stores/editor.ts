import { produce } from "immer";
import { createStore } from "zustand/vanilla";
import { MAX_LAYERS, MAX_SIDE, makeLayer, newId, type EditorSelection, type HistoryEntry, type Layer, type Project } from "@/engine/model";
import { bounds, combineTransforms, enclosing } from "@/engine/transforms";

const historyLimit = 36;
type Direction = "front" | "back" | "up" | "down";
export type Alignment = "left" | "center" | "right" | "top" | "middle" | "bottom" | "distribute-x" | "distribute-y";

function selectedRoots(layers: Layer[], ids: string[]) {
  const parentOf = new Map(layers.map((layer) => [layer.id, layer.parent]));
  return ids.filter((id) => {
    let parent = parentOf.get(id);
    while (parent) {
      if (ids.includes(parent)) return false;
      parent = parentOf.get(parent);
    }
    return true;
  });
}

function descendants(layers: Layer[], ids: string[]) {
  const selected = new Set(ids);
  for (let size = -1; selected.size !== size;) {
    size = selected.size;
    for (const layer of layers) if (layer.parent && selected.has(layer.parent)) selected.add(layer.id);
  }
  return selected;
}

export interface EditorState {
  project: Project;
  selection: EditorSelection;
  past: HistoryEntry[];
  future: HistoryEntry[];
  transact: (edit: (draft: Project) => void, selection?: EditorSelection) => void;
  load: (project: Project) => void;
  select: (ids: EditorSelection) => void;
  add: (layer: Layer) => void;
  remove: () => void;
  duplicate: () => void;
  copy: () => void;
  paste: () => void;
  group: () => void;
  ungroup: () => void;
  order: (id: string, direction: Direction) => void;
  moveBefore: (id: string, target: string) => void;
  align: (alignment: Alignment) => void;
  nudge: (x: number, y: number) => void;
  undo: () => void;
  redo: () => void;
}

export function createEditor(project: Project) {
  let clipboard: { layers: Layer[]; roots: string[]; assets: Project["assets"] } | undefined;
  return createStore<EditorState>((set, get) => ({
    project, selection: [], past: [], future: [],
    transact: (edit, selection) => {
      const state = get();
      const updated = produce(state.project, edit);
      if (updated === state.project) {
        if (selection) set({ selection });
        return;
      }
      const next = { ...updated, updated: Date.now() };
      const currentSelection = (selection ?? state.selection).filter((id) => next.layers.some((layer) => layer.id === id));
      set({ project: next, selection: currentSelection, past: [...state.past, state.project].slice(-historyLimit), future: [] });
    },
    load: (next) => set({ project: next, selection: [], past: [], future: [] }),
    select: (ids) => set({ selection: Array.from(new Set(ids)) }),
    add: (layer) => {
      if (get().project.layers.length >= MAX_LAYERS) throw new Error("This composition has reached the layer limit.");
      get().transact((draft) => { draft.layers.push(layer); }, [layer.id]);
    },
    remove: () => {
      const { project, selection, transact } = get();
      const roots = selection.filter((id) => !project.layers.find((entry) => entry.id === id)?.locked);
      const remove = descendants(project.layers, roots);
      transact((draft) => { draft.layers = draft.layers.filter(({ id }) => !remove.has(id)); }, []);
    },
    copy: () => {
      const { project, selection } = get();
      if (!selection.length) return;
      const roots = selectedRoots(project.layers, selection);
      const copied = descendants(project.layers, roots);
      const layers = project.layers.filter((entry) => copied.has(entry.id));
      const needed = new Set(layers.flatMap(({ style }) => [style.asset, style.favicon]));
      clipboard = { roots, layers, assets: project.assets.filter(({ id }) => needed.has(id)) };
    },
    paste: () => {
      const { project, transact } = get();
      if (!clipboard) return;
      if (project.layers.length + clipboard.layers.length > MAX_LAYERS) throw new Error("This composition has reached the layer limit.");
      const copied = clipboard;
      const ids = new Map(copied.layers.map((entry) => [entry.id, newId()]));
      const existingParents = new Set(project.layers.filter(({ type }) => type === "group").map(({ id }) => id));
      transact((draft) => {
        draft.assets.push(...copied.assets.filter(({ id }) => !draft.assets.some((asset) => asset.id === id)));
        for (const entry of copied.layers) {
          const root = copied.roots.includes(entry.id);
          draft.layers.push({
            ...entry, id: ids.get(entry.id)!, name: root ? `${entry.name.slice(0, 112)} copy` : entry.name,
            parent: entry.parent ? ids.get(entry.parent) ?? (existingParents.has(entry.parent) ? entry.parent : undefined) : undefined,
            x: entry.x + (root ? 22 : 0), y: entry.y + (root ? 22 : 0),
          });
        }
      }, copied.roots.map((id) => ids.get(id)!));
    },
    duplicate: () => { get().copy(); get().paste(); },
    group: () => {
      const { project, selection, transact } = get();
      const roots = selectedRoots(project.layers, selection);
      const layers = project.layers.filter((item) => roots.includes(item.id) && !item.locked);
      if (layers.length < 2 || layers.some((item) => item.parent !== layers[0].parent) || project.layers.length >= MAX_LAYERS) return;
      const frame = enclosing(layers);
      const group = makeLayer("group", { ...frame, width: Math.min(MAX_SIDE, frame.width), height: Math.min(MAX_SIDE, frame.height), parent: layers[0].parent });
      transact((draft) => {
        const first = draft.layers.findIndex((item) => layers.some(({ id }) => id === item.id));
        for (const item of draft.layers) if (layers.some(({ id }) => id === item.id)) {
          item.parent = group.id; item.x -= frame.x; item.y -= frame.y;
        }
        draft.layers.splice(first, 0, group);
      }, [group.id]);
    },
    ungroup: () => {
      const { project, selection, transact } = get();
      const groups = project.layers.filter((entry) => selectedRoots(project.layers, selection).includes(entry.id) && entry.type === "group" && !entry.locked);
      if (!groups.length) return;
      const groupIds = new Set(groups.map(({ id }) => id));
      const children = project.layers.filter(({ parent }) => parent && groupIds.has(parent));
      const transformed = new Map(children.map((child) => {
        const parent = groups.find(({ id }) => id === child.parent)!;
        const matrix = combineTransforms(parent, child);
        if (matrix.scaleY < 0.01 || matrix.scaleX > 32 || matrix.scaleY > 32 || Math.abs(matrix.skewX) > 1.5) {
          throw new Error("This group’s combined transformation is outside the layer limits.");
        }
        return [child.id, { ...child, ...matrix, parent: parent.parent, opacity: child.opacity * parent.opacity, visible: child.visible && parent.visible }] as const;
      }));
      transact((draft) => {
        draft.layers = draft.layers.flatMap((entry) => {
          if (transformed.has(entry.id)) return [];
          if (!groupIds.has(entry.id)) return [entry];
          return children.filter((child) => child.parent === entry.id).map((child) => transformed.get(child.id)!);
        });
      }, children.map(({ id }) => id));
    },
    order: (id, direction) => {
      const { project, moveBefore, transact } = get();
      const layer = project.layers.find((entry) => entry.id === id);
      if (!layer) return;
      const siblings = project.layers.filter((entry) => entry.parent === layer.parent);
      const index = siblings.findIndex((entry) => entry.id === id);
      const target = direction === "front" ? siblings.at(-1) : direction === "back" ? siblings[0] : siblings[index + (direction === "up" ? 1 : -1)];
      if (!target || target.id === id) return;
      if (direction === "back" || direction === "down") moveBefore(id, target.id);
      else transact((draft) => {
        const [item] = draft.layers.splice(draft.layers.findIndex((entry) => entry.id === id), 1);
        draft.layers.splice(draft.layers.findIndex((entry) => entry.id === target.id) + 1, 0, item);
      });
    },
    moveBefore: (id, target) => {
      if (id === target) return;
      get().transact((draft) => {
        const from = draft.layers.findIndex((entry) => entry.id === id);
        const to = draft.layers.findIndex((entry) => entry.id === target);
        if (from < 0 || to < 0 || draft.layers[from].parent !== draft.layers[to].parent) return;
        const [entry] = draft.layers.splice(from, 1);
        draft.layers.splice(draft.layers.findIndex((item) => item.id === target), 0, entry);
      });
    },
    align: (alignment) => {
      const { project, selection, transact } = get();
      const chosen = project.layers.filter((item) => selectedRoots(project.layers, selection).includes(item.id) && !item.locked);
      if (!chosen.length || chosen.some((item) => item.parent !== chosen[0].parent)) return;
      const parent = project.layers.find((entry) => entry.id === chosen[0].parent);
      const frame = chosen.length > 1 ? enclosing(chosen) : { x: 0, y: 0, width: parent?.width ?? project.width, height: parent?.height ?? project.height };
      const horizontal = ["left", "center", "right", "distribute-x"].includes(alignment);
      const values = chosen.map((layer) => ({ layer, box: bounds(layer) }));
      const distribute = alignment.startsWith("distribute");
      if (distribute && values.length < 3) return;
      const start = horizontal ? "left" : "top"; const end = horizontal ? "right" : "bottom";
      const span = horizontal ? frame.width : frame.height;
      const edge = horizontal ? frame.x : frame.y;
      if (distribute) values.sort((a, b) => a.box[start] - b.box[start]);
      const gap = (span - values.reduce((sum, item) => sum + item.box[end] - item.box[start], 0)) / (values.length - 1);
      let cursor = edge;
      transact((draft) => {
        for (const { layer, box } of values) {
          const item = draft.layers.find(({ id }) => id === layer.id)!;
          const size = box[end] - box[start];
          const position = distribute ? cursor : alignment === start ? edge : alignment === end ? edge + span - size : edge + (span - size) / 2;
          item[horizontal ? "x" : "y"] += position - box[start];
          cursor += size + gap;
        }
      });
    },
    nudge: (x, y) => {
      const { project, selection, transact } = get();
      const roots = selectedRoots(project.layers, selection);
      transact((draft) => {
        for (const layer of draft.layers) if (roots.includes(layer.id) && !layer.locked) { layer.x += x; layer.y += y; }
      });
    },
    undo: () => {
      const state = get();
      const previous = state.past.at(-1);
      if (previous) set({ project: { ...previous, updated: Date.now() }, past: state.past.slice(0, -1), future: [state.project, ...state.future], selection: state.selection.filter((id) => previous.layers.some((layer) => layer.id === id)) });
    },
    redo: () => {
      const state = get();
      const next = state.future[0];
      if (next) set({ project: { ...next, updated: Date.now() }, past: [...state.past, state.project].slice(-historyLimit), future: state.future.slice(1), selection: state.selection.filter((id) => next.layers.some((layer) => layer.id === id)) });
    },
  }));
}
export type EditorStore = ReturnType<typeof createEditor>;
