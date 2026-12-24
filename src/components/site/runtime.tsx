"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import type { Locale } from "@/i18n/site";
import { Button } from "@/components/ui/button";

export function Runtime({ locale }: { locale: Locale }) {
  const [worker, setWorker] = useState<ServiceWorker | null>(null);
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    let active = true;
    const hadController = navigator.serviceWorker.controller !== null;
    let registration: ServiceWorkerRegistration | undefined;
    let watcher: (() => void) | undefined;
    void navigator.serviceWorker.register("/sw.js").then((result) => {
      if (!active) return;
      registration = result;
      if (registration.waiting && hadController) setWorker(registration.waiting);
      watcher = () => {
        const installing = result.installing;
        installing?.addEventListener("statechange", () => {
          if (active && hadController && installing.state === "installed") setWorker(installing);
        });
      };
      result.addEventListener("updatefound", watcher);
    }).catch((error: unknown) => console.warn("DuxShot offline cache unavailable", error));
    return () => {
      active = false;
      if (registration && watcher) registration.removeEventListener("updatefound", watcher);
    };
  }, []);
  if (!worker) return null;
  return <div className="update-notice" role="status"><span>{locale === "vi" ? "Đã có bản cập nhật DuxShot." : "A DuxShot update is available."}</span>
    <Button size="small" onClick={() => {
      navigator.serviceWorker.addEventListener("controllerchange", () => location.reload(), { once: true });
      worker.postMessage("activate");
    }}>{locale === "vi" ? "Tải lại" : "Reload"}</Button>
    <Button variant="icon" size="small" aria-label={locale === "vi" ? "Bỏ qua thông báo" : "Dismiss update notice"} onClick={() => setWorker(null)}><X size={15} /></Button>
  </div>;
}
