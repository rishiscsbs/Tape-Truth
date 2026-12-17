/** Global pointer feedback: custom cursor (desktop), tap ripple + particle burst, haptic tick on touch. */
import { motion, useMotionValue, useReducedMotion, useSpring } from "framer-motion";
import { useEffect, useRef, useState } from "react";

const COLORS = ["#7c3aed", "#ec4899", "#f97316", "#06b6d4", "#84cc16", "#ffffff"];
const PRESSABLE = "button,a,[role=button],input,select,label,summary";

export function Cursor() {
  const still = useReducedMotion();
  const [on, setOn] = useState(false);
  const [hover, setHover] = useState(false);
  const [down, setDown] = useState(false);
  const x = useMotionValue(-100);
  const y = useMotionValue(-100);
  const rx = useSpring(x, { stiffness: 260, damping: 24, mass: 0.6 });
  const ry = useSpring(y, { stiffness: 260, damping: 24, mass: 0.6 });

  useEffect(() => {
    const fine = matchMedia("(pointer: fine)");
    if (!fine.matches || still) return;
    setOn(true);
    document.documentElement.classList.add("has-cursor");
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      x.set(e.clientX);
      y.set(e.clientY);
      setHover(!!(e.target as Element).closest?.(PRESSABLE));
    };
    const d = () => setDown(true);
    const u = () => setDown(false);
    addEventListener("pointermove", move, { passive: true });
    addEventListener("pointerdown", d);
    addEventListener("pointerup", u);
    return () => {
      document.documentElement.classList.remove("has-cursor");
      removeEventListener("pointermove", move);
      removeEventListener("pointerdown", d);
      removeEventListener("pointerup", u);
    };
  }, [still, x, y]);

  if (!on) return null;
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[100]">
      <motion.div className="absolute left-0 top-0 h-2 w-2 rounded-full bg-white mix-blend-difference" style={{ x, y, translateX: "-50%", translateY: "-50%" }} />
      <motion.div
        className="absolute left-0 top-0 h-9 w-9 rounded-full border-2 border-hot/80 shadow-[0_0_18px_#ec489988]"
        style={{ x: rx, y: ry, translateX: "-50%", translateY: "-50%" }}
        animate={{ scale: down ? 0.6 : hover ? 1.7 : 1, backgroundColor: hover ? "rgba(236,72,153,0.12)" : "rgba(236,72,153,0)" }}
        transition={{ type: "spring", stiffness: 400, damping: 22 }}
      />
    </div>
  );
}

type P = { x: number; y: number; vx: number; vy: number; life: number; c: string; r: number };
type Ring = { x: number; y: number; life: number; c: string };

export function TapBurst() {
  const ref = useRef<HTMLCanvasElement>(null);
  const still = useReducedMotion();
  useEffect(() => {
    const cv = ref.current!;
    const ctx = cv.getContext("2d")!;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const parts: P[] = [];
    const rings: Ring[] = [];
    let raf = 0;
    const size = () => {
      cv.width = innerWidth * dpr;
      cv.height = innerHeight * dpr;
    };
    const tick = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      for (let i = rings.length - 1; i >= 0; i--) {
        const g = rings[i];
        g.life -= 0.04;
        if (g.life <= 0) { rings.splice(i, 1); continue; }
        ctx.strokeStyle = g.c;
        ctx.globalAlpha = g.life;
        ctx.lineWidth = 3 * g.life;
        ctx.beginPath();
        ctx.arc(g.x, g.y, (1 - g.life) * 46 + 4, 0, 6.283);
        ctx.stroke();
      }
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.life -= 0.028;
        if (p.life <= 0) { parts.splice(i, 1); continue; }
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.12;
        p.vx *= 0.97;
        ctx.globalAlpha = p.life;
        ctx.fillStyle = p.c;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * p.life + 0.5, 0, 6.283);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      raf = parts.length || rings.length ? requestAnimationFrame(tick) : 0;
    };
    const down = (e: PointerEvent) => {
      const press = (e.target as Element).closest?.(PRESSABLE);
      if (e.pointerType !== "mouse" && press) navigator.vibrate?.(10);
      if (still) return;
      rings.push({ x: e.clientX, y: e.clientY, life: 1, c: COLORS[(Math.random() * 5) | 0] });
      const n = press ? 14 : 8;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.283 + Math.random() * 0.5;
        const s = 2 + Math.random() * 3.5;
        parts.push({ x: e.clientX, y: e.clientY, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1.5, life: 1, c: COLORS[(Math.random() * COLORS.length) | 0], r: 2 + Math.random() * 2.5 });
      }
      if (!raf) raf = requestAnimationFrame(tick);
    };
    size();
    addEventListener("resize", size);
    addEventListener("pointerdown", down, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("resize", size);
      removeEventListener("pointerdown", down);
    };
  }, [still]);
  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-[90] h-full w-full" />;
}
