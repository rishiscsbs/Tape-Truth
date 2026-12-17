import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "framer-motion";
import { MoveHorizontal } from "lucide-react";
import { useEffect, useState } from "react";
import { t } from "../i18n";
import { useImage, type RecordDetail } from "../lib/api";
import { Skeleton } from "./ui";

/** Flash photo against the reflectivity map: wipes in once, then follows the slider. */
export function HeatmapCompare({ record }: { record: RecordDetail }) {
  const photo = useImage(record.images.frame_f_url);
  const heat = useImage(record.overlays.ri_heatmap_url);
  const still = useReducedMotion();
  const [size, setSize] = useState<[number, number] | null>(null);
  const x = useMotionValue(0); // % of the width showing the map
  const [value, setValue] = useState(50);
  const clip = useTransform(x, (v) => `inset(0 ${100 - v}% 0 0)`);
  const left = useTransform(x, (v) => `${v}%`);

  useEffect(() => {
    if (!size) return;
    const c = animate(x, still ? 50 : [0, 100, 50], { duration: still ? 0 : 2.2, ease: "easeInOut", delay: still ? 0 : 0.4 });
    return () => c.stop();
  }, [size, still, x]);

  if (!photo || !heat) return <Skeleton className="aspect-[4/3]" />;

  // Zoom to the detected strips; their boxes use the map's pixel size.
  let zoom = {};
  if (size && record.result.strips.length) {
    const b = record.result.strips.map((s) => s.bbox);
    const x0 = Math.min(...b.map((s) => s[0])), x1 = Math.max(...b.map((s) => s[0] + s[2]));
    const y0 = Math.min(...b.map((s) => s[1])), y1 = Math.max(...b.map((s) => s[1] + s[3]));
    const k = Math.max(1, Math.min(4, (0.7 * size[0]) / (x1 - x0), (0.7 * size[1]) / (y1 - y0)));
    const pos = (c: number, len: number) => Math.max(0, Math.min(100, ((c * k - len / 2) / (len * (k - 1) || 1)) * 100));
    zoom = { transform: `scale(${k})`, transformOrigin: `${pos((x0 + x1) / 2, size[0])}% ${pos((y0 + y1) / 2, size[1])}%` };
  }
  return (
    <div data-noswipe className="relative overflow-hidden rounded-2xl border border-[var(--line)] bg-black focus-within:outline focus-within:outline-[3px] focus-within:outline-[#1c1c1c]">
      <img src={photo} alt={t("res.photo")} className="block w-full" style={zoom} />
      <motion.div className="absolute inset-0" style={{ clipPath: clip }}>
        <img src={heat} alt={t("res.map")} className="block w-full" style={zoom} onLoad={(e) => setSize([e.currentTarget.naturalWidth, e.currentTarget.naturalHeight])} />
      </motion.div>
      <span className="absolute left-2 top-2 rounded-lg bg-cream/90 px-2 py-1 font-mono text-[11px] uppercase tracking-[0.12em] text-ink">{t("res.map")}</span>
      <span className="absolute right-2 top-2 rounded-lg bg-cream/90 px-2 py-1 font-mono text-[11px] uppercase tracking-[0.12em] text-ink">{t("res.photo")}</span>
      <motion.div aria-hidden className="pointer-events-none absolute inset-y-0 w-1 -translate-x-1/2 bg-white" style={{ left }}>
        <span className="absolute left-1/2 top-1/2 grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-night-950"><MoveHorizontal /></span>
      </motion.div>
      <input
        type="range" min={0} max={100} value={value} aria-label={t("res.slider")}
        onChange={(e) => (setValue(+e.target.value), x.stop(), x.set(+e.target.value))}
        className="absolute inset-0 h-full w-full cursor-ew-resize touch-pan-y opacity-0"
      />
    </div>
  );
}
