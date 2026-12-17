/** Shared building blocks: glass cards, glowing buttons, toasts, loaders. */
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring, type HTMLMotionProps } from "framer-motion";
import { ArrowLeft, RotateCw } from "lucide-react";
import { useEffect, useState, type PointerEvent, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { t } from "../i18n";
import type { ApiError, Verdict } from "../lib/api";

export type Tone = "red" | "amber" | "green" | "blue" | "brand";
export const HEX: Record<Tone, string> = { red: "#ff3b6b", amber: "#ffb020", green: "#22e58b", blue: "#22d3ee", brand: "#ec4899" };
/** Glossy fills: verdict colours keep their meaning, brand gets the violet→pink→orange sweep. */
export const FILL: Record<Tone, string> = {
  red: "linear-gradient(135deg,#ff5c8a,#ff3b6b 50%,#e11d48)",
  amber: "linear-gradient(135deg,#ffd166,#ffb020 50%,#f97316)",
  green: "linear-gradient(135deg,#6ef7b5,#22e58b 50%,#10b981)",
  blue: "linear-gradient(135deg,#67e8f9,#06b6d4 50%,#7c3aed)",
  brand: "var(--brand)",
};
export const TONE: Record<Verdict, Tone> = { PASS: "green", MARGINAL: "amber", FAIL: "red", RETAKE: "amber" };

/** Page wrapper: entry transition, title and optional back button. */
export function Page({ title, back, action, children }: { title?: string; back?: boolean; action?: ReactNode; children: ReactNode }) {
  const nav = useNavigate();
  return (
    <motion.main className="mx-auto w-full max-w-xl px-4 pb-32 pt-4" variants={stagger} initial="hidden" animate="show">
      {title && (
        <motion.div variants={rise} className="mb-5 flex min-h-12 items-center gap-3">
          {back && (
            <button className="icon-btn" aria-label={t("common.back")} onClick={() => (history.state?.idx > 0 ? nav(-1) : nav("/"))}>
              <ArrowLeft />
            </button>
          )}
          <h1 className="grad-text flex-1 text-3xl font-black tracking-tight">{title}</h1>
          {action}
        </motion.div>
      )}
      {children}
    </motion.main>
  );
}

/** Glass card. With `tilt` it leans towards a hovering mouse in 3D. */
export function Card({ glow, tilt, className = "", children, ...rest }: { glow?: Tone; tilt?: boolean } & HTMLMotionProps<"div">) {
  const still = useReducedMotion();
  const rx = useSpring(useMotionValue(0), { stiffness: 200, damping: 18 });
  const ry = useSpring(useMotionValue(0), { stiffness: 200, damping: 18 });
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (!tilt || still || e.pointerType !== "mouse") return;
    const b = e.currentTarget.getBoundingClientRect();
    ry.set(((e.clientX - b.left) / b.width - 0.5) * 12);
    rx.set(-((e.clientY - b.top) / b.height - 0.5) * 12);
  };
  return (
    <motion.div
      className={`glass ${className}`}
      style={{ rotateX: rx, rotateY: ry, transformPerspective: 800, ...(glow && { "--glow": HEX[glow] + "55" }) } as never}
      onPointerMove={move}
      onPointerLeave={() => (rx.set(0), ry.set(0))}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

const PRESS = { type: "spring", stiffness: 500, damping: 15 } as const;

/** Magnetic pull towards a hovering mouse. */
export function useMagnet(strength = 0.25) {
  const still = useReducedMotion();
  const x = useSpring(0, { stiffness: 250, damping: 15 });
  const y = useSpring(0, { stiffness: 250, damping: 15 });
  return {
    style: { x, y },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      if (still || e.pointerType !== "mouse") return;
      const b = e.currentTarget.getBoundingClientRect();
      x.set((e.clientX - b.left - b.width / 2) * strength);
      y.set((e.clientY - b.top - b.height / 2) * strength);
    },
    onPointerLeave: () => (x.set(0), y.set(0)),
  };
}

export function GlowButton({ tone = "brand", ghost, className = "", style, ...rest }: { tone?: Tone; ghost?: boolean } & HTMLMotionProps<"button">) {
  const magnet = useMagnet(className.includes("w-full") ? 0.08 : 0.22);
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.95 }}
      whileHover={{ scale: 1.02 }}
      transition={PRESS}
      className={`${ghost ? "btn-ghost" : "btn"} ${className}`}
      onPointerMove={magnet.onPointerMove}
      onPointerLeave={magnet.onPointerLeave}
      style={{ "--tone": HEX[tone], "--fill": FILL[tone], ...magnet.style, ...style } as never}
      {...rest}
    />
  );
}

export function Chip({ active, tone = "blue", className = "", children, ...rest }: { active?: boolean; tone?: Tone } & HTMLMotionProps<"button">) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.93 }}
      transition={PRESS}
      aria-pressed={active}
      className={`${className} min-h-11 shrink-0 rounded-full border px-4 font-semibold transition-colors ${active ? "text-white" : "border-white/15 text-slate-300"}`}
      style={active ? { borderColor: HEX[tone], background: HEX[tone] + "33", boxShadow: `0 0 16px ${HEX[tone]}55` } : undefined}
      {...rest}
    >
      {children}
    </motion.button>
  );
}

export const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.06, delayChildren: 0.04 } } };
export const rise = { hidden: { opacity: 0, y: 24, scale: 0.97 }, show: { opacity: 1, y: 0, scale: 1, transition: { type: "spring", stiffness: 340, damping: 26 } } } as const;

/** Section that slides in when scrolled into view. */
export function Reveal({ className = "", children, ...rest }: HTMLMotionProps<"section">) {
  return (
    <motion.section className={className} variants={stagger} initial="hidden" whileInView="show" viewport={{ once: true, amount: 0.15 }} {...rest}>
      {children}
    </motion.section>
  );
}

export function VerdictTag({ verdict }: { verdict: Verdict }) {
  const c = HEX[TONE[verdict]];
  return (
    <span className="rounded-lg px-2.5 py-1 text-sm font-extrabold" style={{ color: c, background: c + "22", boxShadow: `inset 0 0 0 1px ${c}66` }}>
      {t(`v.${verdict}`)}
    </span>
  );
}

export const Skeleton = ({ className = "h-20" }: { className?: string }) => <div className={`shimmer rounded-2xl ${className}`} />;

export function Skeletons({ n = 4 }: { n?: number }) {
  return (
    <div className="space-y-3" role="status" aria-label={t("common.loading")}>
      {Array.from({ length: n }, (_, i) => <Skeleton key={i} />)}
    </div>
  );
}

export function errorText(e: ApiError): string {
  if (e.offline) return t("err.network");
  if (e.status === 401) return t("err.auth");
  return e.message || t("err.generic");
}

export function LoadError({ error, retry }: { error: ApiError; retry: () => void }) {
  return (
    <Card glow="red" className="p-6 text-center" role="alert">
      <p className="mb-4 text-lg">{errorText(error)}</p>
      <GlowButton ghost onClick={retry}><RotateCw size={20} />{t("common.retry")}</GlowButton>
    </Card>
  );
}

// --- Toasts ---
type ToastMsg = { id: number; text: string; tone: Tone };
let push: (m: ToastMsg) => void = () => undefined;
let nextId = 0;
export const toast = (text: string, tone: Tone = "green") => push({ id: nextId++, text, tone });

export function Toasts() {
  const [list, setList] = useState<ToastMsg[]>([]);
  useEffect(() => {
    push = (m) => {
      setList((l) => [...l.slice(-2), m]);
      setTimeout(() => setList((l) => l.filter((x) => x.id !== m.id)), 4000);
    };
  }, []);
  return (
    <div className="pointer-events-none fixed inset-x-0 top-4 z-50 flex flex-col items-center gap-2 px-4" aria-live="polite">
      <AnimatePresence>
        {list.map((m) => (
          <motion.div
            key={m.id}
            layout
            initial={{ opacity: 0, y: -30, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="rounded-2xl border bg-night-800/90 px-5 py-3 font-semibold backdrop-blur-lg"
            style={{ borderColor: HEX[m.tone], boxShadow: `0 10px 30px #000a, 0 0 24px ${HEX[m.tone]}55` }}
          >
            {m.text}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
