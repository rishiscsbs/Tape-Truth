import { animate, AnimatePresence, motion, useMotionValue, useReducedMotion, useTransform } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { LoadError, Page, toast } from "../components/ui";
import { t, type Key } from "../i18n";
import { ApiError } from "../lib/api";
import { getPending, runPending, setPending } from "../lib/flow";
import { enqueue } from "../lib/queue";

const MIN_MS = 2400; // long enough to see what is happening
const STEP_MS = 1300;
const R = 52;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** The server sends no progress events, so the ring eases towards 95% and completes on the answer. */
function Ring({ done }: { done: boolean }) {
  const p = useMotionValue(0);
  const offset = useTransform(p, (v) => 2 * Math.PI * R * (1 - v));
  const label = useTransform(p, (v) => `${Math.round(v * 100)}%`);
  useEffect(() => {
    const c = done ? animate(p, 1, { duration: 0.3 }) : animate(p, 0.95, { duration: 12, ease: [0.1, 0.7, 0.3, 1] });
    return () => c.stop();
  }, [done, p]);
  return (
    <div className="relative mx-auto h-36 w-36">
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90 drop-shadow-[0_0_14px_#ff3b3b99]" aria-hidden>
        <circle cx="60" cy="60" r={R} fill="none" stroke="#ffffff1a" strokeWidth="9" />
        <motion.circle cx="60" cy="60" r={R} fill="none" stroke="#ff3b3b" strokeWidth="9" strokeLinecap="round" strokeDasharray={2 * Math.PI * R} style={{ strokeDashoffset: offset }} />
      </svg>
      <motion.span className="absolute inset-0 grid place-items-center text-3xl font-extrabold tabular-nums">{label}</motion.span>
    </div>
  );
}

export default function Analyze() {
  const nav = useNavigate();
  const still = useReducedMotion();
  const [scan] = useState(getPending);
  const [photo, setPhoto] = useState("");
  const [error, setError] = useState<ApiError | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [step, setStep] = useState(1);
  const [done, setDone] = useState(false);
  const started = useRef(-1);

  useEffect(() => {
    if (!scan) return;
    const u = URL.createObjectURL(scan.frame_f);
    setPhoto(u);
    const id = setInterval(() => setStep((n) => Math.min(4, n + 1)), STEP_MS);
    return () => (clearInterval(id), URL.revokeObjectURL(u));
  }, [scan]);

  useEffect(() => {
    if (!scan || started.current === attempt) return; // StrictMode runs effects twice; send once
    started.current = attempt;
    setError(null);
    Promise.all([runPending(scan), wait(MIN_MS)]).then(
      async ([to]) => {
        setDone(true);
        await wait(350);
        nav(to, { replace: true, state: { fresh: true } });
      },
      async (e) => {
        if (!(e instanceof ApiError && e.offline)) return setError(e instanceof ApiError ? e : new ApiError(-1, ""));
        try {
          await enqueue(scan);
        } catch {
          toast(t("q.full"), "red");
          return setError(e);
        }
        setPending(null);
        toast(t("q.queued"), "amber");
        nav("/records", { replace: true });
      },
    );
  }, [scan, attempt, nav]);

  if (!scan) return <Navigate to="/scan" replace />;
  if (error) return <Page back title={t("an.title")}><LoadError error={error} retry={() => setAttempt((n) => n + 1)} /></Page>;
  return (
    <Page title={t("an.title")}>
      <div className="relative h-[38dvh] overflow-hidden rounded-3xl border border-neon/50 bg-black shadow-[0_0_40px_#ff3b3b44]">
        {photo && <img src={photo} alt="" className="h-full w-full scale-150 object-contain" />}
        <div aria-hidden className="absolute inset-0 bg-[linear-gradient(#ff3b3b14_1px,transparent_1px),linear-gradient(90deg,#ff3b3b14_1px,transparent_1px)] bg-[size:28px_28px]" />
        {!still && (
          <motion.div aria-hidden className="absolute inset-x-0 top-0 h-full" animate={{ y: ["-100%", "0%", "-100%"] }} transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}>
            <div className="absolute inset-x-0 bottom-0 h-24 border-b-[3px] border-neon bg-gradient-to-b from-transparent to-neon/40 shadow-[0_6px_26px_#ff3b3b]" />
          </motion.div>
        )}
      </div>
      <div className="mt-7"><Ring done={done} /></div>
      <div className="mt-5 h-16 text-center text-xl font-bold" role="status">
        <AnimatePresence mode="wait">
          <motion.p key={step} initial={{ opacity: 0, y: 10 }} animate={still ? { opacity: 1, y: 0 } : { opacity: [0, 1, 0.55, 1], y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: still ? 0.2 : 1.2 }}>
            {t(`an.${step}` as Key)}…
          </motion.p>
        </AnimatePresence>
      </div>
    </Page>
  );
}
