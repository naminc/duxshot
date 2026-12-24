import { ArrowDownRight, ArrowUpRight, Box, ScanLine } from "lucide-react";
import { type Locale, siteText, url } from "@/i18n/site";
import { Button } from "@/components/ui/button";
import { SiteControls } from "./site-controls";

export function Brand({ locale }: { locale: Locale }) {
  return <a href={url(locale)} className="brand" aria-label="DuxShot">
    <span className="brand-mark"><ScanLine size={20} strokeWidth={2.15} /><i /></span>
    <span>DuxShot<span className="brand-dot">.</span></span>
  </a>;
}

export function Header({ locale, section = "" }: { locale: Locale; section?: string }) {
  const t = siteText[locale];
  return <header className="site-header">
    <div className="site-shell header-inner">
      <Brand locale={locale} />
      <nav className="site-nav" aria-label={locale === "vi" ? "Điều hướng chính" : "Main navigation"}>
        <a href={url(locale, "studio")}>{t.studio}</a>
        <a href={url(locale, "templates")}>{t.templates}</a>
        <a href={`${url(locale)}#features`}>{t.features}</a>
        <a href={url(locale, "about")}>{t.about}</a>
        <a className="ecosystem-nav" href="https://stackdux.com"><Box size={14} />StackDux</a>
      </nav>
      <div className="site-actions">
        <SiteControls locale={locale} section={section} />
        <Button variant="outline" size="small" asChild><a href={url(locale, "studio")}>{t.open}<ArrowUpRight size={15} /></a></Button>
      </div>
    </div>
  </header>;
}

export function Footer({ locale }: { locale: Locale }) {
  const t = siteText[locale];
  return <footer className="site-footer">
    <div className="site-shell footer-inner">
      <div><Brand locale={locale} /><p>{t.footer}</p></div>
      <nav aria-label={locale === "vi" ? "Liên kết cuối trang" : "Footer links"}>
        <a href={url(locale, "studio")}>{t.studio}</a><a href={url(locale, "templates")}>{t.templates}</a>
        <a href={url(locale, "docs")}>{t.docs}</a><a href={url(locale, "privacy")}>{t.privacy}</a><a href={url(locale, "terms")}>{t.terms}</a>
        <a href={`${url(locale, "docs")}#licenses`}>{t.licenses}</a>
        <a href="https://github.com/stackdux">GitHub <ArrowUpRight size={13} /></a>
        <a href="https://stackdux.com">StackDux <ArrowDownRight size={13} /></a>
      </nav>
    </div>
  </footer>;
}
