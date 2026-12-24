"use client";

import { useEffect, useLayoutEffect, useRef, useState, type DragEvent as ReactDragEvent } from "react";
import { Group, Layer as KonvaLayer, Line, Rect, Stage, Transformer } from "react-konva";
import type Konva from "konva";
import type { KonvaEventObject } from "konva/lib/Node";
import { useStore } from "zustand";
import { makeLayer, type Layer, type LayerStyle, type Project } from "@/engine/model";
import { noResources, paintProject, prepare, type Resources } from "@/engine/render";
import { bounds, snap } from "@/engine/transforms";
import type { EditorStore } from "@/stores/editor";
import type { Locale } from "@/i18n/site";

export type CanvasTool = "select" | "pan" | LayerStyle["annotation"];
export type View = { zoom: number | "fit"; x: number; y: number };
type Point = { x: number; y: number };
type Live = Record<string, Partial<Layer>>;

function coordinates(node: Konva.Group): Partial<Layer> {
  const clean = (value: number) => Math.round(value * 1000) / 1000;
  return {
    x: clean(node.x()), y: clean(node.y()), rotation: clean(node.rotation() % 360),
    scaleX: clean(node.scaleX()), scaleY: clean(node.scaleY()), skewX: clean(node.skewX()), skewY: clean(node.skewY()),
  };
}

function drawLayer(tool: LayerStyle["annotation"], points: Point[]) {
  const xs = points.map(({ x }) => x), ys = points.map(({ y }) => y);
  const x = Math.min(...xs), y = Math.min(...ys);
  const width = Math.max(1, Math.min(8192, Math.round(Math.max(...xs) - x)));
  const height = Math.max(1, Math.min(8192, Math.round(Math.max(...ys) - y)));
  const label = tool === "marker" ? "1" : ["label", "callout"].includes(tool) ? "Label" : "";
  const color = "#6f42e6";
  return makeLayer("annotation", {
    name: tool[0].toUpperCase() + tool.slice(1), x, y, width, height,
    style: {
      annotation: tool, fill: tool === "redact" ? "#16131b" : tool === "highlight" ? "#ffe45175" : label ? color : "#00000000",
      color: "#ffffff", stroke: color, radius: tool === "redact" ? 0 : 8, strokeWidth: ["highlight", "redact", "label", "marker"].includes(tool) ? 0 : 5,
      text: label, points: ["line", "arrow", "pen"].includes(tool) ? points.map((point) => [
        Math.min(1, (point.x - x) / width), Math.min(1, (point.y - y) / height),
      ]) : [],
    },
  });
}

export function CanvasWorkspace({ store, locale, view, setView, tool, snapping, grid, onDrop, onError, onDraw }: {
  store: EditorStore; locale: Locale; view: View; setView: (view: View) => void; tool: CanvasTool;
  snapping: boolean; grid: boolean; onDrop: (files: FileList) => void; onError: (error: unknown) => void; onDraw: () => void;
}) {
  const project = useStore(store, (state) => state.project);
  const selection = useStore(store, (state) => state.selection);
  const wrapper = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<Konva.Stage>(null);
  const transformer = useRef<Konva.Transformer>(null);
  const nodes = useRef(new Map<string, Konva.Group>());
  const drag = useRef<{ id: string; point: Point; starts: Map<string, Point> } | null>(null);
  const drawing = useRef<Point[]>([]);
  const pan = useRef<{ initial: Point; view: View } | null>(null);
  const pinch = useRef<{ distance: number; scale: number; center: Point; view: View } | null>(null);
  const [viewport, setViewport] = useState({ width: 1, height: 1 });
  const [resources, setResources] = useState<Resources>(noResources);
  const [live, setLive] = useState<Live>({});
  const [guide, setGuide] = useState<{ x?: number; y?: number }>({});
  const [draft, setDraft] = useState<Layer | null>(null);
  const [over, setOver] = useState(false);
  const fit = Math.max(0.01, Math.min((viewport.width - 54) / project.width, (viewport.height - 52) / project.height, 1));
  const scale = view.zoom === "fit" ? fit : view.zoom;
  const width = project.width * scale, height = project.height * scale;
  const origin = { x: (viewport.width - width) / 2 + view.x, y: (viewport.height - height) / 2 + view.y };
  const latestError = useRef(onError);
  useEffect(() => { latestError.current = onError; }, [onError]);

  useLayoutEffect(() => {
    if (!wrapper.current) return;
    const observer = new ResizeObserver(([entry]) => setViewport({ width: entry.contentRect.width, height: entry.contentRect.height }));
    observer.observe(wrapper.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      void prepare(project).then((result) => { if (active) setResources(result); }, (error) => { if (active) latestError.current(error); });
    }, project.layers.some(({ type }) => type === "code") ? 70 : 0);
    return () => { active = false; clearTimeout(timer); };
  }, [project]);

  useLayoutEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const px = Math.min(window.devicePixelRatio || 1, 2, 2400 / Math.max(width, height));
    const w = Math.max(1, Math.ceil(width * px)), h = Math.max(1, Math.ceil(height * px));
    if (element.width !== w) element.width = w;
    if (element.height !== h) element.height = h;
    const ctx = element.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(w / project.width, 0, 0, h / project.height, 0, 0);
    ctx.clearRect(0, 0, project.width, project.height);
    const preview: Project = { ...project, layers: project.layers.map((layer) => live[layer.id] ? { ...layer, ...live[layer.id] } : layer) };
    if (draft) preview.layers.push(draft);
    paintProject(ctx, preview, resources);
  }, [project, resources, width, height, live, draft]);

  useLayoutEffect(() => {
    const transform = transformer.current;
    if (!transform) return;
    const chosen = selection.filter((id) => {
      let item = project.layers.find((layer) => layer.id === id);
      if (!item || item.locked || !item.visible) return false;
      while (item?.parent) {
        if (selection.includes(item.parent)) return false;
        item = project.layers.find((layer) => layer.id === item?.parent);
        if (item?.locked || !item?.visible) return false;
      }
      return true;
    });
    transform.nodes((tool === "select" ? chosen : []).flatMap((id) => nodes.current.get(id) ?? []));
    transform.getLayer()?.batchDraw();
  }, [selection, project, tool]);

  function commit(changes: Live) {
    store.getState().transact((data) => {
      for (const layer of data.layers) if (changes[layer.id]) Object.assign(layer, changes[layer.id]);
    });
    setLive({}); setGuide({});
  }

  function selectLayer(id: string, event: KonvaEventObject<MouseEvent | TouchEvent>) {
    if (tool !== "select" || pinch.current) return;
    event.cancelBubble = true;
    const selected = store.getState().selection;
    const additive = event.evt.shiftKey || event.evt.ctrlKey || event.evt.metaKey;
    if (additive) store.getState().select(selected.includes(id) ? selected.filter((key) => key !== id) : [...selected, id]);
    else if (!selected.includes(id)) store.getState().select([id]);
  }

  function dragStart(id: string, event: KonvaEventObject<DragEvent>) {
    event.cancelBubble = true;
    if (pinch.current) { event.target.stopDrag(); return; }
    const state = store.getState();
    if (!state.selection.includes(id)) state.select([id]);
    const node = nodes.current.get(id);
    if (!node) return;
    const parent = state.project.layers.find((entry) => entry.id === id)?.parent;
    const starts = new Map<string, Point>();
    for (const selected of store.getState().selection) {
      const entry = state.project.layers.find((item) => item.id === selected);
      if (entry && !entry.locked && entry.parent === parent) starts.set(selected, nodes.current.get(selected)?.position() ?? entry);
    }
    drag.current = { id, point: node.position(), starts };
  }

  function dragMove(id: string, event: KonvaEventObject<DragEvent>) {
    event.cancelBubble = true;
    const info = drag.current;
    const node = nodes.current.get(id);
    const layer = project.layers.find((entry) => entry.id === id);
    if (!info || !node || !layer) return;
    let position = node.position();
    if (grid) position = { x: Math.round(position.x / 20) * 20, y: Math.round(position.y / 20) * 20 };
    if (snapping && !layer.parent) {
      const moving = bounds({ ...layer, ...position });
      const others = project.layers.filter((item) => !item.parent && item.visible && !info.starts.has(item.id)).map((item) => bounds(item));
      const targetsX = [0, project.width / 2, project.width, ...others.flatMap((box) => [box.left, (box.left + box.right) / 2, box.right])];
      const targetsY = [0, project.height / 2, project.height, ...others.flatMap((box) => [box.top, (box.top + box.bottom) / 2, box.bottom])];
      const edgesX = [moving.left, (moving.left + moving.right) / 2, moving.right];
      const edgesY = [moving.top, (moving.top + moving.bottom) / 2, moving.bottom];
      const closest = (edges: number[], targets: number[]) => {
        let delta = Infinity, match: number | undefined;
        for (const edge of edges) {
          const value = snap(edge, targets, 6 / scale);
          if (value !== edge && Math.abs(value - edge) < Math.abs(delta)) { delta = value - edge; match = value; }
        }
        return { delta: Number.isFinite(delta) ? delta : 0, match };
      };
      const x = closest(edgesX, targetsX), y = closest(edgesY, targetsY);
      position = { x: position.x + x.delta, y: position.y + y.delta };
      setGuide({ x: x.match, y: y.match });
    }
    const changes: Live = {};
    for (const [key, start] of info.starts) {
      const next = { x: start.x + position.x - info.point.x, y: start.y + position.y - info.point.y };
      nodes.current.get(key)?.position(next); changes[key] = next;
    }
    setLive(changes);
  }

  function dragEnd(event: KonvaEventObject<DragEvent>) {
    event.cancelBubble = true;
    const starts = drag.current?.starts;
    drag.current = null;
    if (starts) commit(Object.fromEntries([...starts.keys()].flatMap((id) => {
      const node = nodes.current.get(id);
      return node ? [[id, node.position()]] : [];
    })));
  }

  function transformerChanges() {
    return Object.fromEntries((transformer.current?.nodes() ?? []).map((node) => [node.id(), coordinates(node as Konva.Group)]));
  }

  function point() {
    const pointer = stage.current?.getPointerPosition();
    if (!pointer) return null;
    return { x: (pointer.x - origin.x) / scale, y: (pointer.y - origin.y) / scale };
  }

  function drawStart(event: KonvaEventObject<MouseEvent | TouchEvent>) {
    if (pinch.current) return;
    if (tool === "select") {
      if (event.target === stage.current) store.getState().select([]);
      return;
    }
    if (tool === "pan") return;
    const current = point();
    if (current && current.x >= 0 && current.y >= 0 && current.x <= project.width && current.y <= project.height) drawing.current = [current];
  }

  function drawMove() {
    if (tool === "select" || tool === "pan" || !drawing.current.length || pinch.current) return;
    const current = point();
    if (!current) return;
    const first = drawing.current[0];
    if (tool === "pen") { if (drawing.current.length < 1900) drawing.current.push(current); }
    else drawing.current = [first, current];
    setDraft(drawLayer(tool, drawing.current));
  }

  function drawEnd() {
    if (tool === "select" || tool === "pan" || !drawing.current.length) return;
    if (!pinch.current) {
      const [start] = drawing.current;
      const points = drawing.current.length === 1 ? [start, { x: start.x + 92, y: start.y + 64 }] : drawing.current;
      try { store.getState().add(drawLayer(tool, points)); onDraw(); } catch (error) { onError(error); }
    }
    drawing.current = []; setDraft(null);
  }

  function zoomAt(next: number, cursor: Point, start = scale, currentView = view, translation: Point = { x: 0, y: 0 }) {
    const zoom = Math.min(5, Math.max(0.025, next));
    const factor = zoom / start;
    const center = { x: cursor.x - viewport.width / 2, y: cursor.y - viewport.height / 2 };
    setView({ zoom, x: center.x - (center.x - currentView.x) * factor + translation.x, y: center.y - (center.y - currentView.y) * factor + translation.y });
  }

  function renderHits(parent?: string, blocked = false) {
    return project.layers.filter((layer) => layer.parent === parent && layer.visible).map((layer) => {
      const locked = blocked || layer.locked;
      return <Group key={layer.id} id={layer.id} ref={(node) => { if (node) nodes.current.set(layer.id, node); else nodes.current.delete(layer.id); }}
        x={layer.x} y={layer.y} rotation={layer.rotation} scaleX={layer.scaleX} scaleY={layer.scaleY} skewX={layer.skewX} skewY={layer.skewY}
        draggable={tool === "select" && !locked && (layer.type !== "group" || selection.includes(layer.id))}
        onMouseDown={(event) => selectLayer(layer.id, event)} onTap={(event) => selectLayer(layer.id, event)}
        onDragStart={(event) => dragStart(layer.id, event)} onDragMove={(event) => dragMove(layer.id, event)} onDragEnd={dragEnd}>
        <Rect width={layer.width} height={layer.height} fill="#000000" sceneFunc={() => undefined}
          hitFunc={(context, shape) => { context.beginPath(); context.rect(0, 0, layer.width, layer.height); context.fillStrokeShape(shape); }} />
        {layer.type === "group" && renderHits(layer.id, locked)}
      </Group>;
    });
  }

  return <div className={`canvas-workspace ${over ? "is-drop" : ""}`} ref={wrapper} data-testid="workspace" data-tool={tool}
    aria-label={locale === "vi" ? "Không gian bố cục" : "Composition workspace"}
    onDragOver={(event) => { if (event.dataTransfer.types.includes("Files")) { event.preventDefault(); setOver(true); } }}
    onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setOver(false); }}
    onDrop={(event: ReactDragEvent) => { event.preventDefault(); setOver(false); if (event.dataTransfer.files.length) onDrop(event.dataTransfer.files); }}
    onPointerDown={(event) => {
      if (tool !== "pan" || event.pointerType === "touch" && pinch.current) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      pan.current = { initial: { x: event.clientX, y: event.clientY }, view };
    }}
    onPointerMove={(event) => {
      if (!pan.current || pinch.current) return;
      const { initial, view: start } = pan.current;
      setView({ zoom: start.zoom, x: start.x + event.clientX - initial.x, y: start.y + event.clientY - initial.y });
    }}
    onPointerUp={() => { pan.current = null; }} onPointerCancel={() => { pan.current = null; }}
    onWheel={(event) => {
      const rect = wrapper.current?.getBoundingClientRect();
      if (rect) zoomAt(scale * Math.exp(-event.deltaY * 0.002), { x: event.clientX - rect.left, y: event.clientY - rect.top });
    }}
    onTouchStartCapture={(event) => {
      if (event.touches.length !== 2) return;
      const [a, b] = [event.touches[0], event.touches[1]];
      const rect = wrapper.current!.getBoundingClientRect();
      nodes.current.forEach((node) => node.stopDrag());
      drawing.current = []; setDraft(null);
      pinch.current = { distance: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), scale, view,
        center: { x: (a.clientX + b.clientX) / 2 - rect.left, y: (a.clientY + b.clientY) / 2 - rect.top } };
    }}
    onTouchMoveCapture={(event) => {
      if (!pinch.current || event.touches.length !== 2) return;
      const [a, b] = [event.touches[0], event.touches[1]];
      const rect = wrapper.current!.getBoundingClientRect();
      const initial = pinch.current;
      const center = { x: (a.clientX + b.clientX) / 2 - rect.left, y: (a.clientY + b.clientY) / 2 - rect.top };
      zoomAt(initial.scale * Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / Math.max(1, initial.distance), initial.center, initial.scale,
        initial.view, { x: center.x - initial.center.x, y: center.y - initial.center.y });
    }}
    onTouchEndCapture={(event) => { if (event.touches.length < 2) pinch.current = null; }}
    onTouchCancelCapture={() => { pinch.current = null; drawing.current = []; setDraft(null); }}>
    <canvas ref={canvas} className="composition-canvas" data-testid="composition" style={{ left: origin.x, top: origin.y, width, height }} />
    <div className="konva-overlay" style={tool === "pan" ? { pointerEvents: "none" } : undefined}>
      <Stage ref={stage} width={viewport.width} height={viewport.height} onMouseDown={drawStart} onTouchStart={drawStart}
        onMouseMove={drawMove} onTouchMove={drawMove} onMouseUp={drawEnd} onTouchEnd={drawEnd} onMouseLeave={drawEnd}>
        <KonvaLayer>
          <Group x={origin.x} y={origin.y} scaleX={scale} scaleY={scale}>
            {tool === "select" && renderHits()}
            {guide.x !== undefined && <Line listening={false} points={[guide.x, 0, guide.x, project.height]} stroke="#e34acf" strokeScaleEnabled={false} strokeWidth={1} />}
            {guide.y !== undefined && <Line listening={false} points={[0, guide.y, project.width, guide.y]} stroke="#e34acf" strokeScaleEnabled={false} strokeWidth={1} />}
            <Transformer ref={transformer} borderStroke="#7651f1" anchorStroke="#7651f1" anchorFill="#fff"
              anchorSize={8 / scale} anchorCornerRadius={2 / scale} rotateAnchorOffset={26 / scale} padding={2 / scale}
              borderStrokeWidth={1 / scale} anchorStrokeWidth={1 / scale} flipEnabled={false}
              boundBoxFunc={(previous, next) => Math.abs(next.width) < 12 || Math.abs(next.height) < 12 ? previous : next}
              onTransform={() => setLive(transformerChanges())} onTransformEnd={() => commit(transformerChanges())} />
          </Group>
        </KonvaLayer>
      </Stage>
    </div>
    {over && <div className="drop-overlay">{locale === "vi" ? "Thả ảnh vào bố cục" : "Drop images into your composition"}</div>}
  </div>;
}
