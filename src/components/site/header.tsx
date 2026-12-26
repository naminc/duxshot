"use client";

import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, Box, Menu, ScanLine } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { type Locale, siteText, url } from "@/i18n/site";
import { Button } from "@/components/ui/button";
import { SiteControls } from "./site-controls";

export function Brand({ locale }: { locale: Locale }) {
  return <Link href={url(locale)} className="brand" aria-label="DuxShot">
    <span className="brand-mark"><ScanLine size={20} strokeWidth={2.15} /><i /></span>
    <span>DuxShot<span className="brand-dot">.</span></span>
  </Link>;
}

export function Header({ locale, section = "" }: { locale: Locale; section?: string }) {
  const t = siteText[locale];
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const navigationLabel = locale === "vi" ? "Điều hướng chính" : "Main navigation";
  const links = [
    { href: url(locale, "studio"), label: t.studio },
    { href: url(locale, "templates"), label: t.templates },
    { href: `${url(locale)}#features`, label: t.features },
    { href: url(locale, "about"), label: t.about },
  ];
  useEffect(() => {
    const breakpoint = window.matchMedia("(max-width: 620px)");
    const closeOnDesktop = () => { if (!breakpoint.matches) setOpen(false); };
    breakpoint.addEventListener("change", closeOnDesktop);
    return () => breakpoint.removeEventListener("change", closeOnDesktop);
  }, []);
  return <header className="site-header">
    <div className="site-shell header-inner">
      <Brand locale={locale} />
      <nav className="site-nav" aria-label={navigationLabel}>
        {links.map(({ href, label }) => <Link key={href} href={href}>{label}</Link>)}
        <a className="ecosystem-nav" href="https://stackdux.com"><Box size={14} />StackDux</a>
      </nav>
      <div className="site-actions">
        <SiteControls locale={locale} section={section} />
        <Button variant="outline" size="small" asChild><Link href={url(locale, "studio")}>{t.open}<ArrowUpRight size={15} /></Link></Button>
        <DropdownMenu.Root open={open} onOpenChange={setOpen} modal={false}>
          <DropdownMenu.Trigger asChild>
            <Button variant="icon" className="mobile-menu-trigger" aria-label={locale === "vi" ? "Mở menu điều hướng" : "Open navigation menu"}
              aria-expanded={open} aria-controls={menuId}><Menu size={21} /></Button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content id={menuId} className="menu mobile-menu" aria-label={navigationLabel}
              align="end" sideOffset={10} collisionPadding={16}>
              {links.map(({ href, label }) => <DropdownMenu.Item key={href} asChild onSelect={() => setOpen(false)}>
                <Link href={href}>{label}</Link>
              </DropdownMenu.Item>)}
              <DropdownMenu.Item asChild><a href="https://stackdux.com"><Box size={16} />StackDux</a></DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>
    </div>
  </header>;
}

export function Footer({ locale }: { locale: Locale }) {
  const t = siteText[locale];
  return <footer className="site-footer">
    <div className="site-shell footer-inner">
      <div><Brand locale={locale} /><p>{t.footer}</p><p>Built by <a className="author-credit" href="https://naminc.dev">naminc</a>.</p></div>
      <nav aria-label={locale === "vi" ? "Liên kết cuối trang" : "Footer links"}>
        <Link href={url(locale, "studio")}>{t.studio}</Link><Link href={url(locale, "templates")}>{t.templates}</Link>
        <Link href={url(locale, "docs")}>{t.docs}</Link><Link href={url(locale, "privacy")}>{t.privacy}</Link><Link href={url(locale, "terms")}>{t.terms}</Link>
        <Link href={`${url(locale, "docs")}#licenses`}>{t.licenses}</Link>
        <a href="https://github.com/stackdux">GitHub <ArrowUpRight size={13} /></a>
        <a href="https://stackdux.com">StackDux <ArrowDownRight size={13} /></a>
      </nav>
    </div>
  </footer>;
}
