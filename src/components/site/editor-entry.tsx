"use client";

import dynamic from "next/dynamic";
import type { Mode } from "@/engine/model";
import type { Locale } from "@/i18n/site";

const Studio = dynamic(() => import("@/components/editor/editor"), { ssr: false, loading: () => <div className="studio-loading" role="status">DuxShot Studio</div> });

export function EditorEntry({ mode, locale }: { mode: Mode; locale: Locale }) {
  return <Studio key={mode} mode={mode} locale={locale} />;
}
