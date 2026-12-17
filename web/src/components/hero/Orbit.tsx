/**
 * Frosted panels circling the truck. Panels on the far side of the circle render in a layer behind
 * the 3D canvas and panels on the near side in a layer in front, so the truck sits inside the ring.
 */
import { motion, useAnimationFrame, useMotionValue, useReducedMotion, useTransform, type MotionValue } from "framer-motion";
import { Aperture, Eye, ScanSearch, ShieldCheck, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { t, type Key } from "../../i18n";

const PANELS: [Key, Key, LucideIcon][] = [
  ["hero.pMeasure", "hero.pMeasureD", Aperture],
  ["hero.pVisible", "hero.pVisibleD", Eye],
  ["hero.pVerify", "hero.pVerifyD", ShieldCheck],
  ["hero.pFake", "hero.pFakeD", ScanSearch],
];
const TURN_S = 48; // one full orbit; slow enough to read every panel as it passes

function Panel({ i, theta, radius, layer }: { i: number; theta: MotionValue<number>; radius: number; layer: "back" | "front" }) {
  const [title, desc, Icon] = PANELS[i];
  const a = useTransform(theta, (th) => th + (i * Math.PI * 2) / PANELS.length);
  const depth = useTransform(a, Math.cos); // 1 = nearest the viewer
  const x = useTransform(a, (v) => Math.sin(v) * radius);
  const y = useTransform(a, (v) => Math.cos(v) * radius * 0.12 + (i % 2 ? 14 : -14));
  const rotateY = useTransform(a, (v) => Math.sin(v) * 38);
  const scale = useTransform(depth, (d) => 0.78 + 0.22 * ((d + 1) / 2));
  const opacity = useTransform(depth, (d) => (layer === "front" ? (d > 0 ? 1 : 0) : d <= 0 ? 0.55 + 0.25 * (1 + d) : 0));
  const filter = useTransform(depth, (d) => (d < 0 ? `blur(${(-d * 2).toFixed(1)}px)` : "none"));
  return (
    <motion.div
      className="glass-panel absolute left-1/2 top-1/2 -ml-[4.5rem] -mt-8 flex w-36 items-start gap-2 p-2.5 lg:-ml-[5.5rem] lg:w-44 lg:gap-3 lg:p-3"
      style={{ x, y, rotateY, scale, opacity, filter, transformPerspective: 900 }}
      aria-hidden={layer === "back"}
    >
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-cream/80"><Icon className="!h-4 !w-4" /></span>
      <span className="min-w-0">
        <span className="block text-sm font-medium leading-tight">{t(title)}</span>
        <span className="mt-1 block text-xs leading-snug text-ink-2">{t(desc)}</span>
      </span>
    </motion.div>
  );
}

/** Shared angle for both layers; stands still with reduced motion. */
export function useOrbit() {
  const still = useReducedMotion();
  const theta = useMotionValue(0.5);
  useAnimationFrame((_, delta) => {
    if (!still) theta.set(theta.get() + (delta / 1000) * ((Math.PI * 2) / TURN_S));
  });
  return theta;
}

export function OrbitLayer({ theta, layer, className = "" }: { theta: MotionValue<number>; layer: "back" | "front"; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [radius, setRadius] = useState(300);
  useEffect(() => {
    const el = box.current!;
    const ro = new ResizeObserver(([e]) => setRadius(Math.min(e.contentRect.width * 0.38, 400)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={box} className={`pointer-events-none absolute inset-0 ${className}`}>
      {PANELS.map((_, i) => <Panel key={i} i={i} theta={theta} radius={radius} layer={layer} />)}
    </div>
  );
}
