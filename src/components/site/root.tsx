import type { ReactNode } from "react";
import { NextIntlClientProvider } from "next-intl";
import { messages } from "@/i18n/editor";
import type { Locale } from "@/i18n/site";
import { Runtime } from "./runtime";
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "@fontsource/be-vietnam-pro/400.css";
import "@fontsource/be-vietnam-pro/600.css";
import "@fontsource/be-vietnam-pro/700.css";
import "@/app/globals.css";

export function SiteRoot({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <html lang={locale} suppressHydrationWarning><body>
    <script dangerouslySetInnerHTML={{ __html: 'try{const theme=localStorage.getItem("duxshot-theme");if(["light","dark","system"].includes(theme))document.documentElement.dataset.theme=theme}catch{}' }} />
    <a href="#main-content" className="skip">{locale === "vi" ? "Đến nội dung" : "Skip to content"}</a>
    <Runtime locale={locale} />
    <NextIntlClientProvider locale={locale} messages={messages[locale]} timeZone="UTC">{children}</NextIntlClientProvider>
  </body></html>;
}
