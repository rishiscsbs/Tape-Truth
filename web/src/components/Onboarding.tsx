import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState, type ReactNode } from "react";
import { t, type Key } from "../i18n";
import { getSettings, saveSettings } from "../lib/settings";
import { GlowButton } from "./ui";

const loop = { duration: 2.4, repeat: Infinity, ease: "easeInOut" } as const;
const tape = <path d="M112 84h150" stroke="#ff3b3b" strokeWidth="14" strokeDasharray="20 20" />;
const tapeWhite = <path d="M132 84h130" stroke="#fff" strokeWidth="14" strokeDasharray="20 20" />;
const card = (
  <g>
    <rect x="40" y="60" width="62" height="46" rx="4" fill="#fff" />
    {[[44, 64], [86, 64], [44, 90], [86, 90]].map(([x, y]) => <rect key={`${x}${y}`} x={x} y={y} width="12" height="12" fill="#05070f" />)}
    <rect x="72" y="77" width="11" height="11" fill="#ffb020" />
  </g>
);
const phone = <rect x="-13" y="-24" width="26" height="48" rx="5" fill="#0a0f1e" stroke="#6ea8ff" strokeWidth="3" />;

const ART: ReactNode[] = [
  <>{tape}{tapeWhite}<motion.g animate={{ x: [-50, 0, 0], opacity: [0, 1, 1], rotate: [-12, 0, 0] }} transition={loop}>{card}</motion.g></>,
  <>
    <g transform="translate(0 -30)">{card}{tape}{tapeWhite}</g>
    <motion.g animate={{ y: [110, 152, 152], x: [150, 150, 150] }} transition={loop}>{phone}</motion.g>
    <motion.path d="M70 88v64" stroke="#22e58b" strokeWidth="4" strokeDasharray="6 5" animate={{ pathLength: [0, 1, 1] }} transition={loop} />
  </>,
  <>
    <motion.g animate={{ opacity: [0.25, 0.25, 1, 1, 0.25] }} transition={loop}>{card}{tape}{tapeWhite}</motion.g>
    <g transform="translate(150 152)">{phone}</g>
    <motion.path d="M150 126L40 50h225z" fill="#fff4c2" animate={{ opacity: [0, 0, 0.35, 0.35, 0] }} transition={loop} />
  </>,
];

/** Three animated steps, shown on the first scan and from the help button. */
export function Onboarding({ onClose }: { onClose: () => void }) {
  const [i, setI] = useState(0);
  const close = () => {
    saveSettings({ onboarded: true });
    onClose();
  };
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && close();
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  });
  return (
    <motion.div role="dialog" aria-modal="true" aria-label={t("scan.help")} className="fixed inset-0 z-50 grid place-items-center bg-night-950/90 p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="glass w-full max-w-md bg-night-900 p-6 text-center">
        <AnimatePresence mode="wait">
          <motion.div key={i} initial={{ opacity: 0, x: 50 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -50 }} transition={{ duration: 0.2 }}>
            <svg viewBox="0 0 300 185" className="w-full rounded-2xl bg-[#1b2744]" aria-hidden>{ART[i]}</svg>
            <h2 className="mt-5 text-2xl font-extrabold">{i + 1}. {t(`on.${i + 1}t` as Key, { d: getSettings().targetM })}</h2>
            <p className="mt-2 min-h-20 text-lg text-slate-300">{t(`on.${i + 1}d` as Key)}</p>
          </motion.div>
        </AnimatePresence>
        <div className="mb-5 flex justify-center gap-2" aria-hidden>
          {ART.map((_, k) => <motion.span key={k} className="h-2 rounded-full" animate={{ width: k === i ? 28 : 8, backgroundColor: k === i ? "#ff3b3b" : "#ffffff44" }} />)}
        </div>
        <GlowButton autoFocus className="w-full" onClick={() => (i < 2 ? setI(i + 1) : close())}>{t(i < 2 ? "common.next" : "on.start")}</GlowButton>
      </div>
    </motion.div>
  );
}
