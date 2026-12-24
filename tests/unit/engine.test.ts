import { describe, expect, it } from "vitest";
import { emptyProject, makeLayer, deserialize, serialize, projectSchema } from "@/engine/model";
import { gradientEndpoints } from "@/engine/render";
import { exportSize, svgComposition } from "@/engine/export";
import { imageInfo } from "@/engine/image-signature";
import { highlight, detectLanguage } from "@/engine/highlight";
import { bounds, combineTransforms, matrixOf } from "@/engine/transforms";
import { makeTemplate, templates } from "@/engine/templates";
import { createEditor } from "@/stores/editor";

describe("project files", () => {
  it("round-trips a composition with its version and layer properties", () => {
    const project = emptyProject();
    project.layers.push(makeLayer("text", { style: { text: "Tiếng Việt" } }));
    expect(deserialize(serialize(project))).toEqual(project);
  });

  it("rejects external image URLs, oversized images, duplicate layers, and cyclic groups", () => {
    const project = emptyProject();
    project.assets.push({ id: "asset", width: 8000, height: 8000, name: "invalid", data: "https://example.org/photo.png" });
    expect(projectSchema.safeParse(project).success).toBe(false);
    project.assets = [];
    const group = makeLayer("group");
    group.parent = group.id; project.layers = [group, { ...group }];
    expect(() => deserialize(JSON.stringify(project))).toThrow("invalid composition");
    expect(() => deserialize('{"version":2}')).toThrow("version");
  });

  it("keeps every template schema-valid with structurally distinct editable layouts", () => {
    const signatures = new Set();
    for (const entry of templates) {
      const project = deserialize(serialize(makeTemplate(entry, "vi")));
      signatures.add(project.layers.map(({ type, x, y, width, height }) => [type, x, y, width, height].join(":")).join(","));
      expect(project.layers.length).toBeGreaterThan(0);
      expect(project.name).toBe(entry.titleVi);
    }
    expect(templates).toHaveLength(24);
    expect(signatures.size).toBeGreaterThanOrEqual(12);
  });
});

describe("editor state", () => {
  it("preserves position when grouping and ungrouping transformed objects", () => {
    const editor = createEditor(emptyProject());
    const a = makeLayer("shape", { x: 100, y: 130, rotation: 18 });
    const b = makeLayer("shape", { x: 390, y: 220 });
    editor.getState().add(a); editor.getState().add(b); editor.getState().select([a.id, b.id]);
    editor.getState().group();
    const grouped = editor.getState().project.layers;
    const parent = grouped.find(({ type }) => type === "group")!;
    const child = grouped.find(({ id }) => id === a.id)!;
    expect(child.parent).toBe(parent.id);
    expect(matrixOf(combineTransforms(parent, child))[4]).toBeCloseTo(a.x);
    editor.getState().ungroup();
    expect(editor.getState().project.layers.map(({ id }) => id)).toEqual([a.id, b.id]);
    expect(bounds(editor.getState().project.layers[0]).right).toBeCloseTo(bounds(a).right);
  });

  it("reorders sibling layers, invalidates redo after edits, and bounds history", () => {
    const editor = createEditor(emptyProject());
    const a = makeLayer("shape"), b = makeLayer("shape");
    editor.getState().add(a); editor.getState().add(b);
    editor.getState().order(a.id, "front");
    expect(editor.getState().project.layers.at(-1)?.id).toBe(a.id);
    editor.getState().undo();
    expect(editor.getState().project.layers.at(-1)?.id).toBe(b.id);
    editor.getState().redo();
    expect(editor.getState().project.layers.at(-1)?.id).toBe(a.id);
    editor.getState().undo();
    for (let i = 0; i < 50; i++) editor.getState().transact((draft) => { draft.width = 800 + i; });
    expect(editor.getState().future).toHaveLength(0);
    expect(editor.getState().past).toHaveLength(36);
  });
});

describe("rendering inputs", () => {
  it("computes gradient stops and enforces the export dimension budget", () => {
    const [x1, y1, x2, y2] = gradientEndpoints(100, 200, 90);
    expect(x1).toBeCloseTo(0); expect(x2).toBeCloseTo(100);
    expect(y1).toBeCloseTo(100); expect(y2).toBeCloseTo(100);
    const project = emptyProject();
    expect(exportSize(project, { ...project.export, scale: 3 })).toEqual({ width: 3840, height: 2400 });
    expect(() => exportSize(project, { ...project.export, width: 8192, height: 8192 })).toThrow("canvas budget");
  });

  it("exports compatible vector layers and rejects raster content in SVG", () => {
    const project = emptyProject();
    project.layers = [makeLayer("shape", { style: { shape: "ellipse", fill: "#229977" } })];
    expect(svgComposition(project)).toContain("<ellipse");
    project.layers.push(makeLayer("image"));
    expect(() => svgComposition(project)).toThrow("vector shape");
  });

  it("uses signed raster headers and checks pixel dimensions", () => {
    const bytes = Buffer.from("89504e470d0a1a0a0000000d494844520000004000000020", "hex");
    expect(imageInfo(bytes)).toEqual({ type: "png", width: 64, height: 32 });
    expect(() => imageInfo(Buffer.from("<html>"))).toThrow("valid");
    bytes.writeUInt32BE(65_536, 16);
    expect(() => imageInfo(bytes)).toThrow("size limit");
  });

  it("loads Shiki grammars on demand and highlights Vietnamese comments", async () => {
    expect(detectLanguage("def greet():", "")).toBe("python");
    const layer = makeLayer("code", { style: { filename: "hello.py", text: 'print("Tiếng Việt") # chào' } });
    const result = await highlight(layer.style);
    expect(result.lines[0].some(({ content }) => content.includes("chào"))).toBe(true);
    expect(new Set(result.lines[0].map(({ color }) => color)).size).toBeGreaterThan(1);
  });
});
