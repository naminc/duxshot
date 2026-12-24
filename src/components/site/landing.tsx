
import Link from "next/link";
import { Aperture, ArrowRight, ArrowUpRight, Box, CodeXml, Download, Frame, ImagePlus, Layers3, PanelsTopLeft, ScanLine, ShieldCheck, SlidersHorizontal, Smartphone, Sparkles, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { origin, type Locale, type Section, sectionCopy, siteText, url } from "@/i18n/site";
import { Compare } from "./compare";
import { Footer, Header } from "./header";

const tools = [
  { route: "screenshot", title: "Screenshot", vi: "Ảnh chụp", icon: ScanLine },
  { route: "code", title: "Code", vi: "Mã nguồn", icon: CodeXml },
  { route: "mockup", title: "Device Mockup", vi: "Thiết bị", icon: Smartphone },
  { route: "browser-mockup", title: "Browser Mockup", vi: "Trình duyệt", icon: PanelsTopLeft },
  { route: "social", title: "Social Media", vi: "Mạng xã hội", icon: Frame },
  { route: "showcase", title: "Product Showcase", vi: "Sản phẩm", icon: Layers3 },
] as const;

const featured = [
  { route: "code", asset: "violet-editor", title: "Code screenshots", vi: "Ảnh chụp mã", icon: CodeXml },
  { route: "mockup", asset: "daylight", title: "Device mockups", vi: "Mockup thiết bị", icon: Smartphone },
  { route: "browser-mockup", asset: "orbit", title: "Browser mockups", vi: "Mockup trình duyệt", icon: PanelsTopLeft },
  { route: "showcase", asset: "launch-notes", title: "Product showcases", vi: "Giới thiệu sản phẩm", icon: Layers3 },
  { route: "social", asset: "square-one", title: "Social graphics", vi: "Ảnh mạng xã hội", icon: Frame },
] as const;

export function Landing({ locale }: { locale: Locale }) {
  const t = siteText[locale];
  const hero = locale === "vi" ? <>Biến mọi ảnh chụp thành<br /><em> tác phẩm đáng chia sẻ.</em></> : <><span>Make every</span><span>screenshot</span><em>worth sharing.</em></>;
  const steps = [[ImagePlus, t.import, t.importDetail], [SlidersHorizontal, t.customize, t.customizeDetail], [Download, t.share, t.shareDetail]] as const;
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
      "@context": "https://schema.org", "@type": "WebApplication", name: "DuxShot", url: origin + url(locale),
      applicationCategory: "DesignApplication", operatingSystem: "Web", inLanguage: locale,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" }, author: { "@type": "Organization", name: "StackDux", url: "https://stackdux.com" },
    }) }} />
    <Header locale={locale} />
    <main id="main-content">
      <section className="landing-hero">
        <div className="site-shell hero-grid">
          <div className="hero-copy">
            <div className="hero-label"><Sparkles size={15} />{locale === "vi" ? "STUDIO ẢNH CHỤP SÁNG TẠO" : "CREATIVE SCREENSHOT STUDIO"}</div>
            <h1>{hero}</h1>
            <p>{t.description}</p>
            <div className="hero-actions">
              <Button variant="primary" asChild><Link href={url(locale, "studio")}>{t.open}<ArrowRight size={18} /></Link></Button>
              <Button asChild><Link href={url(locale, "templates")}>{t.explore}</Link></Button>
            </div>
            <div className="hero-promises">
              <span><Zap size={15} />{t.free}</span><span><ShieldCheck size={15} />{t.private}</span><span><PanelsTopLeft size={15} />{t.local}</span>
            </div>
          </div>
          <Compare locale={locale} />
        </div>
      </section>
      <section className="tools-strip" aria-label={t.features}>
        <div className="site-shell tools-inner">
          {tools.map(({ route, title, vi, icon: Icon }, index) => <Link key={route} href={url(locale, route)} className={index === 0 ? "first-tool" : ""}><Icon size={17} />{locale === "vi" ? vi : title}</Link>)}
        </div>
      </section>
      <section className="site-shell showcase-section" id="features">
        <div className="section-intro">
          <div><div className="section-kicker">{t.toolkit}</div><h2>{t.toolkitTitle}</h2><p>{t.toolkitDescription}</p></div>
          <Button variant="ghost" asChild><Link href={url(locale, "templates")}>{t.explore}<ArrowUpRight size={17} /></Link></Button>
        </div>
        <div className="feature-grid">
          {featured.map(({ route, asset, title, vi, icon: Icon }) => <Link className="feature-card" href={url(locale, route)} key={route}>
            <div className={`feature-art feature-${asset}`} style={{ backgroundImage: `url(/media/${asset}.webp)` }} />
            <div className="feature-copy"><span className="feature-icon"><Icon size={18} /></span><div><h3>{locale === "vi" ? vi : title}</h3><p>{sectionCopy(locale, route as Section).description}</p></div><ArrowUpRight size={17} className="feature-arrow" /></div>
          </Link>)}
        </div>
      </section>
      <section className="workflow-section" id="how-it-works">
        <div className="site-shell">
          <div className="section-kicker">{t.workflow}</div><h2>{t.workflowTitle}</h2>
          <div className="workflow-grid">{steps.map(([Icon, title, copy]) => <div key={title}><Icon size={24} /><h3>{title}</h3><p>{copy}</p></div>)}</div>
        </div>
      </section>
      <section className="site-shell privacy-band"><ShieldCheck size={32} /><div><h2>{t.privacyTitle}</h2><p>{t.privacyCopy}</p></div><Button asChild><Link href={url(locale, "privacy")}>{t.privacy}<ArrowUpRight size={16} /></Link></Button></section>
      <section className="site-shell ecosystem"><div><div className="section-kicker">STACKDUX</div><h2>{t.ecosystemTitle}</h2></div>
        <div className="ecosystem-grid">{([["DuxBooth", t.booth, "https://booth.stackdux.com", Aperture], ["DuxImage", t.image, "https://image.stackdux.com", ImagePlus], ["StackDux", t.stack, "https://stackdux.com", Box]] as const).map(([name, copy, href, Icon]) =>
          <a key={name} href={href}><Icon size={19} /><div><strong>{name}</strong><p>{copy}</p></div><ArrowUpRight size={15} /></a>)}</div>
      </section>
    </main>
    <Footer locale={locale} />
  </>;
}
