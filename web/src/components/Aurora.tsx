/** Full-screen aurora: slow colour blobs plus light particles with cursor/touch parallax. */
import { useReducedMotion } from "framer-motion";
import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";

type Mood = [string, string, string, string];
const MOODS: Record<string, Mood> = {
  "": ["#7c3aed", "#ec4899", "#f97316", "#06b6d4"],
  scan: ["#06b6d4", "#7c3aed", "#ec4899", "#84cc16"],
  analyze: ["#ec4899", "#7c3aed", "#06b6d4", "#f97316"],
  result: ["#ec4899", "#f97316", "#7c3aed", "#84cc16"],
  night: ["#1e3a8a", "#7c3aed", "#06b6d4", "#312e81"],
  records: ["#7c3aed", "#06b6d4", "#ec4899", "#84cc16"],
  compare: ["#06b6d4", "#ec4899", "#7c3aed", "#f97316"],
  fleet: ["#f97316", "#ec4899", "#84cc16", "#7c3aed"],
  settings: ["#84cc16", "#06b6d4", "#7c3aed", "#ec4899"],
  retake: ["#f97316", "#ec4899", "#7c3aed", "#f97316"],
};

const lowEnd = () =>
  (navigator.hardwareConcurrency ?? 8) <= 4 || ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 2;

const hexRgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

export function Aurora() {
  const ref = useRef<HTMLCanvasElement>(null);
  const still = useReducedMotion();
  const page = useLocation().pathname.split("/")[1] ?? "";
  const mood = useRef<number[][]>(MOODS[""].map(hexRgb));
  const target = useRef<number[][]>(mood.current);

  useEffect(() => {
    target.current = (MOODS[page] ?? MOODS[""]).map(hexRgb);
    if (still) mood.current = target.current; // no colour fade, but still the page's mood on next paint
  }, [page, still]);

  useEffect(() => {
    const cv = ref.current!;
    const ctx = cv.getContext("2d")!;
    const weak = lowEnd();
    // Blobs are soft anyway: draw small (≤ ~150k px) and let CSS upscale.
    const scale = Math.min(weak ? 0.35 : 0.5, Math.sqrt(150_000 / (innerWidth * innerHeight)));
    const count = still ? 0 : weak ? 18 : 46;
    let w = 0, h = 0, raf = 0, t = 0;
    const ptr = { x: 0.5, y: 0.5, sx: 0.5, sy: 0.5 };
    const dots = Array.from({ length: count }, () => ({ x: Math.random(), y: Math.random(), z: 0.3 + Math.random() * 0.7, r: 0.6 + Math.random() * 1.8, p: Math.random() * 6.28 }));
    const size = () => {
      w = cv.width = Math.round(innerWidth * scale);
      h = cv.height = Math.round(innerHeight * scale);
    };
    const move = (e: PointerEvent) => ((ptr.x = e.clientX / innerWidth), (ptr.y = e.clientY / innerHeight));

    let last = 0;
    const frame = (now = 0) => {
      if (weak && now - last < 32) return void (raf = requestAnimationFrame(frame));
      last = now;
      t += still ? 0 : weak ? 0.005 : 0.0025;
      ptr.sx += (ptr.x - ptr.sx) * 0.04;
      ptr.sy += (ptr.y - ptr.sy) * 0.04;
      mood.current = mood.current.map((c, i) => c.map((v, k) => v + (target.current[i][k] - v) * 0.03));
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "#0b0418";
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";
      const m = Math.max(w, h);
      mood.current.forEach(([r, g, b], i) => {
        const x = w * (0.5 + 0.38 * Math.sin(t * (0.9 + i * 0.23) + i * 1.7)) + (ptr.sx - 0.5) * 30 * (i + 1) * scale;
        const y = h * (0.5 + 0.38 * Math.cos(t * (0.7 + i * 0.31) + i * 2.3)) + (ptr.sy - 0.5) * 30 * (i + 1) * scale;
        const grd = ctx.createRadialGradient(x, y, 0, x, y, m * 0.55);
        grd.addColorStop(0, `rgba(${r | 0},${g | 0},${b | 0},0.42)`);
        grd.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = grd;
        ctx.fillRect(0, 0, w, h);
      });
      for (const d of dots) {
        d.y -= 0.00025 * d.z;
        if (d.y < -0.02) d.y = 1.02;
        const x = (d.x + (ptr.sx - 0.5) * 0.06 * d.z) * w;
        const y = (d.y + (ptr.sy - 0.5) * 0.06 * d.z) * h;
        const a = 0.35 + 0.35 * Math.sin(t * 40 + d.p);
        ctx.fillStyle = `rgba(255,240,255,${a * d.z})`;
        ctx.beginPath();
        ctx.arc(x, y, d.r * scale * 2, 0, 6.283);
        ctx.fill();
      }
      raf = still ? 0 : requestAnimationFrame(frame);
    };
    const vis = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) raf = requestAnimationFrame(frame);
    };
    size();
    frame();
    addEventListener("resize", size);
    addEventListener("pointermove", move, { passive: true });
    document.addEventListener("visibilitychange", vis);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("resize", size);
      removeEventListener("pointermove", move);
      document.removeEventListener("visibilitychange", vis);
    };
  }, [still]);

  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 -z-10 h-full w-full"  />;
}
