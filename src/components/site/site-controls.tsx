"use client";

import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { Globe2, Moon, Sun } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { siteText, url, type Locale } from "@/i18n/site";
import { Button } from "@/components/ui/button";

type Theme = "light" | "dark" | "system";
const subscribeToHydration = () => () => {};
const hydratedSnapshot = () => true;
const serverSnapshot = () => false;
function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
}

export function SiteControls({ locale, section = "" }: { locale: Locale; section?: string }) {
  const t = siteText[locale];
  const interactive = useSyncExternalStore(subscribeToHydration, hydratedSnapshot, serverSnapshot);
  const router = useRouter();
  const targetLocale = locale === "en" ? "vi" : "en";
  const [theme, setTheme] = useState<Theme>("system");
  function change(value: Theme) {
    setTheme(value); applyTheme(value);
    try { localStorage.setItem("duxshot-theme", value); } catch { /* Theme still applies to the current page. */ }
  }
  return <>
    <Button variant="ghost" size="small" className="language-button"
      disabled={!interactive}
      aria-label={locale === "en" ? "Chuyển sang tiếng Việt" : "Switch to English"}
      onClick={() => router.push(url(targetLocale, section) + window.location.search + window.location.hash)}>
      <Globe2 size={15} /><span>{locale.toUpperCase()}</span>
    </Button>
    <DropdownMenu.Root onOpenChange={(open) => {
      if (open) setTheme((document.documentElement.dataset.theme as Theme) || "system");
    }}>
      <DropdownMenu.Trigger asChild><Button variant="icon" size="small" className="theme-button" aria-label={t.theme}>{theme === "dark" ? <Moon size={16} /> : <Sun size={17} />}</Button></DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content className="menu" align="end" sideOffset={6}>
          <DropdownMenu.RadioGroup value={theme} onValueChange={(value) => change(value as Theme)}>
            {(["light", "dark", "system"] as const).map((value) => <DropdownMenu.RadioItem key={value} value={value}>{t[value]}<DropdownMenu.ItemIndicator>✓</DropdownMenu.ItemIndicator></DropdownMenu.RadioItem>)}
          </DropdownMenu.RadioGroup>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  </>;
}
