import { AnimatePresence, motion } from "framer-motion";
import { CloudUpload, LoaderCircle, Trash2 } from "lucide-react";
import { useState } from "react";
import { formatDate, reasonText, t } from "../i18n";
import { discard, syncQueue, useQueue } from "../lib/queue";
import { announce } from "./SyncBadge";
import { GlowButton, toast } from "./ui";

/** Scans stored on this phone that the server has not accepted yet. */
export function PendingScans() {
  const queue = useQueue();
  const [busy, setBusy] = useState(false);
  if (!queue.length) return null;
  const sync = async () => {
    setBusy(true);
    const ok = await syncQueue(announce).catch(() => false);
    setBusy(false);
    if (!ok) toast(t("q.still"), "amber");
  };
  return (
    <section className="mb-5 rounded-3xl border border-amber/50 bg-amber/10 p-4">
      <h2 className="mb-3 text-lg font-bold text-amber">{t("q.pending", { n: queue.length })}</h2>
      <ul className="space-y-2">
        <AnimatePresence initial={false}>
          {queue.map((q) => (
            <motion.li key={q.id} layout exit={{ opacity: 0, x: 80 }} className="flex items-center gap-3 rounded-2xl bg-night-900 p-3">
              <div className="min-w-0 flex-1">
                <p className="font-extrabold tracking-wide">{q.plate}</p>
                <p className="text-sm text-slate-400">{formatDate(q.captured_at)}</p>
                <p className={`text-sm font-semibold ${q.status === "waiting" ? "text-amber" : "text-neon"}`}>
                  {t(q.status === "waiting" ? "q.waiting" : q.status === "retake" ? "q.retake" : "q.failed")}{q.reasons[0] && `: ${reasonText(q.reasons[0])}`}
                </p>
              </div>
              {q.status !== "waiting" && <button className="icon-btn" aria-label={`${t("common.delete")} ${q.plate}`} onClick={() => void discard(q.id)}><Trash2 size={20} /></button>}
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      {queue.some((q) => q.status === "waiting") && <GlowButton tone="amber" className="mt-3 w-full" disabled={busy} onClick={sync}>{busy ? <LoaderCircle className="animate-spin" /> : <CloudUpload />}{t("q.sync")}</GlowButton>}
    </section>
  );
}
