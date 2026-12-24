"use client";

import Link from "next/link";

import { useState } from "react";
import { ChevronDown, Globe2, Moon, Sun } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { siteText, url, type Locale } from "@/i18n/site";
import { Button } from "@/components/ui/button";

type Theme = "light" | "dark" | "system";
function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
}

export function SiteControls({ locale, section = "" }: { locale: Locale; section?: string }) {
  const t = siteText[locale];
  const [theme, setTheme] = useState<Theme>("system");
  function change(value: Theme) {
    setTheme(value); applyTheme(value);
    try { localStorage.setItem("duxshot-theme", value); } catch { /* Theme still applies to the current page. */ }
  }
  return <>
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild><Button variant="ghost" size="small" className="language-button" aria-label={t.language}><Globe2 size={15} /><span>{locale.toUpperCase()}</span><ChevronDown size={12} /></Button></DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content className="menu" align="end" sideOffset={6}>
          <DropdownMenu.Item asChild><Link href={url("en", section)} hrefLang="en">English</Link></DropdownMenu.Item>
          <DropdownMenu.Item asChild><Link href={url("vi", section)} hrefLang="vi">Tiếng Việt</Link></DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
    <DropdownMenu.Root onOpenChange={(open) => {
      if (open) setTheme((document.documentElement.dataset.theme as Theme) || "system");
    }}>
      <DropdownMenu.Trigger asChild><Button variant="icon" size="small" aria-label={t.theme}>{theme === "dark" ? <Moon size={16} /> : <Sun size={17} />}</Button></DropdownMenu.Trigger>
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
