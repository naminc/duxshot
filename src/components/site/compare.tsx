"use client";

import { useState } from "react";
import { ArrowLeftRight, ChevronLeft, ChevronRight } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { siteText, type Locale } from "@/i18n/site";

export function Compare({ locale }: { locale: Locale }) {
  const t = siteText[locale];
  const [position, setPosition] = useState(15);
  const reduce = useReducedMotion();
  return <motion.div className="compare" initial={false} animate={{ opacity: 1 }} transition={{ duration: reduce ? 0 : 0.2 }}>
    <div className="compare-top"><span><i />{t.playground}</span><span><ArrowLeftRight size={13} />{t.compare}</span></div>
    <div className="compare-art">
      <div className="compare-layer" role="img" aria-label={locale === "vi" ? "Ảnh bảng điều khiển trên nền tím" : "Orbit dashboard styled on a lavender canvas"} />
      <div className="compare-layer compare-before" style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }} />
      <span className="compare-tag before-tag">{t.before}</span><span className="compare-tag after-tag">{t.after}</span>
      <div className="compare-line" style={{ left: `${position}%` }}><span><ChevronLeft size={14} /><ChevronRight size={14} /></span></div>
      <input type="range" min="0" max="100" value={position} onChange={(event) => setPosition(Number(event.target.value))} aria-label={t.compare} />
    </div>
  </motion.div>;
}
