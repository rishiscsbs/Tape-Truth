/** Shared building blocks: cards, buttons, toasts, loaders. */
import { AnimatePresence, motion, type HTMLMotionProps } from "framer-motion";
import { ArrowLeft, RotateCw } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { t } from "../i18n";
import type { ApiError, Verdict } from "../lib/api";

/** Fills and borders. Verdicts: sage pass, ochre marginal, brick fail. `brand` is the burnt-orange action; `blue` is ink. */
export const HEX: Record<Tone, string> = { red: "#a33f2c", amber: "#b5832b", green: "#6f8f6a", blue: "#1c1c1c", brand: "#e0603a" };
export const FILL = HEX;
/** The same roles darkened for text on cream (≥4.5:1). */
export const TONE_INK: Record<Tone, string> = { red: "#8f3524", amber: "#7a5714", green: "#46633f", blue: "#1c1c1c", brand: "#a8401f" };
export type Tone = "red" | "amber" | "green" | "blue" | "brand";
export const TONE: Record<Verdict, Tone> = { PASS: "green", MARGINAL: "amber", FAIL: "red", RETAKE: "amber" };

/** Page wrapper: entry transition, title and optional back button. */
export function Page({ title, back, action, children }: { title?: string; back?: boolean; action?: ReactNode; children: ReactNode }) {
  const nav = useNavigate();
  return (
    <motion.main className="mx-auto w-full max-w-2xl px-4 pb-32 pt-6 lg:pb-24 lg:pt-10" variants={stagger} initial="hidden" animate="show">
      {title && (
        <motion.div variants={rise} className="mb-8 flex min-h-12 items-end gap-3">
          {back && (
            <button className="icon-btn" aria-label={t("common.back")} onClick={() => (history.state?.idx > 0 ? nav(-1) : nav("/"))}>
              <ArrowLeft />
            </button>
          )}
          <h1 className="min-w-0 flex-1 break-words font-display text-5xl leading-[0.95]">{title}</h1>
          {action}
        </motion.div>
      )}
      {children}
    </motion.main>
  );
}

/** One easing curve for every transition. */
export const EASE = [0.22, 1, 0.36, 1] as const;
const PRESS = { duration: 0.15, ease: EASE } as const;

/** Card: a raised surface with a hairline. `glow` tints the hairline with a verdict colour. */
export function Card({ glow, className = "", style, children, ...rest }: { glow?: Tone } & HTMLMotionProps<"div">) {
  return (
    <motion.div className={`glass ${className}`} style={{ ...(glow && { borderColor: HEX[glow] + "55" }), ...style }} {...rest}>
      {children}
    </motion.div>
  );
}

export function GlowButton({ tone = "brand", ghost, className = "", style, ...rest }: { tone?: Tone; ghost?: boolean } & HTMLMotionProps<"button">) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.97 }}
      transition={PRESS}
      className={`${ghost ? "btn-ghost" : "btn"} transition-colors ${className}`}
      style={{ "--tone": HEX[tone], "--fill": FILL[tone], ...style } as never}
      {...rest}
    />
  );
}

export function Chip({ active, tone = "blue", className = "", children, ...rest }: { active?: boolean; tone?: Tone } & HTMLMotionProps<"button">) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.97 }}
      transition={PRESS}
      aria-pressed={active}
      className={`${className} min-h-12 shrink-0 rounded-[10px] border px-4 font-medium transition-colors ${active ? "border-ink bg-ink text-cream" : "border-[var(--line-strong)] bg-cream/50 text-fg-2 hover:bg-cream/80"}`}
      {...rest}
    >
      {tone !== "blue" && <span aria-hidden className="mr-2 inline-block h-2 w-2 rounded-full align-middle" style={{ background: HEX[tone] }} />}
      {children as ReactNode}
    </motion.button>
  );
}

export const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.05 } } };
export const rise = { hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0, transition: { duration: 0.3, ease: EASE } } } as const;

export function VerdictTag({ verdict }: { verdict: Verdict }) {
  const c = HEX[TONE[verdict]];
  return (
    <span className="rounded-md border px-2 py-1 font-mono text-xs uppercase tracking-[0.1em]" style={{ color: TONE_INK[TONE[verdict]], borderColor: c + "66", background: c + "14" }}>
      {t(`v.${verdict}`)}
    </span>
  );
}

export const Skeleton = ({ className = "h-20" }: { className?: string }) => <div className={`shimmer rounded-xl ${className}`} />;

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
    <Card glow="red" className="p-5 text-center" role="alert">
      <p className="mb-4 text-lg">{errorText(error)}</p>
      <GlowButton ghost onClick={retry}><RotateCw />{t("common.retry")}</GlowButton>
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
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: EASE }}
            className="flex items-center gap-3 rounded-xl border border-[var(--line)] bg-cream px-5 py-3 font-medium shadow-[0_12px_28px_-14px_rgb(28_28_28/0.45)]"
          >
            <span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: HEX[m.tone] }} />
            {m.text}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
