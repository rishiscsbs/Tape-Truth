import { AnimatePresence, motion } from "framer-motion";
import { CloudUpload } from "lucide-react";
import { useEffect } from "react";
import { Link } from "react-router-dom";
import { t } from "../i18n";
import type { Verdict } from "../lib/api";
import { syncQueue, useQueue } from "../lib/queue";
import { toast, TONE } from "./ui";

const RETRY_MS = 20_000;

export const announce = (plate: string, v: Verdict) => toast(t("q.synced", { plate, verdict: t(`v.${v}`) }), TONE[v]);

/** Header badge for unsent scans; also drives automatic sync. */
export function SyncBadge() {
  const queue = useQueue();
  const waiting = queue.filter((q) => q.status === "waiting").length;
  useEffect(() => {
    const go = () => void syncQueue(announce).catch(() => undefined);
    go();
    addEventListener("online", go);
    return () => removeEventListener("online", go);
  }, []);
  useEffect(() => {
    if (!waiting) return;
    const id = setInterval(() => void syncQueue(announce).catch(() => undefined), RETRY_MS);
    return () => clearInterval(id);
  }, [waiting]);
  return (
    <AnimatePresence>
      {queue.length > 0 && (
        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={{ type: "spring", stiffness: 400, damping: 18 }}>
          <Link to="/records" aria-label={t("q.pending", { n: queue.length })} className="flex min-h-11 items-center gap-2 rounded-xl border border-amber/60 bg-amber/15 px-3 font-bold text-amber">
            <motion.span animate={waiting ? { y: [0, -3, 0] } : { y: 0 }} transition={{ duration: 1.2, repeat: waiting ? Infinity : 0 }}><CloudUpload size={20} /></motion.span>
            <motion.span key={queue.length} initial={{ scale: 1.8 }} animate={{ scale: 1 }}>{queue.length}</motion.span>
          </Link>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
