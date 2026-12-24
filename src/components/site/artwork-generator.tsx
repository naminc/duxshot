"use client";

import { useEffect } from "react";
import { loadImage, toDataUrl } from "@/engine/assets";
import { renderExport } from "@/engine/export";
import { marketingProject, templates } from "@/engine/templates";
import "@/components/editor/fonts";

export function ArtworkGenerator() {
  useEffect(() => {
    if (!new URLSearchParams(location.search).has("render-previews")) return;
    const names = ["before", "after", "duxshot-og", "icon-192", "icon-512", ...templates.map(({ id }) => id)];
    Object.assign(window, {
      duxshotArtwork: {
        names,
        render: async (name: string) => {
          if (name.startsWith("icon-")) {
            const size = Number(name.split("-")[1]);
            const source = await loadImage("/icons/duxshot.svg");
            const canvas = document.createElement("canvas");
            canvas.width = size; canvas.height = size;
            const context = canvas.getContext("2d");
            if (!context) throw new Error("Could not generate the app icon.");
            context.drawImage(source, 0, 0, size, size);
            return canvas.toDataURL("image/png");
          }
          const project = marketingProject(name);
          let width = name === "before" || name === "after" ? 1100 : 650;
          const height = name === "duxshot-og" ? 630 : undefined;
          if (name === "duxshot-og") width = 1200;
          return toDataUrl(await renderExport(project, { ...project.export, width, height, format: name === "duxshot-og" ? "png" : "webp", quality: 0.9 }));
        },
      },
    });
  }, []);
  return null;
}
