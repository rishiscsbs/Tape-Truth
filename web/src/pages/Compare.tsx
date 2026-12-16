import { motion } from "framer-motion";
import { useParams } from "react-router-dom";
import { Card, HEX, LoadError, Page, Skeletons, TONE, VerdictTag } from "../components/ui";
import { formatDate, t, useLang, type Key } from "../i18n";
import { api, useLoad, type RecordDetail } from "../lib/api";

const METRICS: [Key, (r: RecordDetail) => number | null, (v: number) => string][] = [
  ["cmp.ri", (r) => r.result.ri_tape, (v) => `${Math.round(v * 100)}%`],
  ["cmp.worst", (r) => r.result.ri_p10, (v) => `${Math.round(v * 100)}%`],
  ["cmp.vis", (r) => r.result.visibility_m, (v) => `~${v} m`],
  ["cmp.len", (r) => r.result.coverage?.length_m ?? null, (v) => `${v.toFixed(2)} m`],
];

export default function Compare() {
  useLang();
  const { a, b } = useParams();
  const { data, error, reload } = useLoad(() => Promise.all([api.record(a!), api.record(b!)]), [a, b]);
  return (
    <Page back title={t("cmp.title")}>
      {error ? <LoadError error={error} retry={reload} /> : !data ? <Skeletons /> : (
        <>
          <div className="grid grid-cols-2 gap-3">
            {data.map((r, i) => (
              <Card key={i} tilt glow={TONE[r.verdict]} className="p-4 text-center">
                <p className="text-sm font-bold text-slate-400">{i === 0 ? "A" : "B"}</p>
                <p className="mb-2 break-all text-lg font-extrabold">{r.plate}</p>
                <VerdictTag verdict={r.verdict} />
                <p className="mt-2 text-sm text-slate-400">{formatDate(r.captured_at)}</p>
              </Card>
            ))}
          </div>
          <Card className="mt-4 space-y-6 p-5">
            {METRICS.map(([key, get, fmt], m) => {
              const vals = data.map(get);
              const max = Math.max(...vals.map((v) => v ?? 0), 1e-9);
              return (
                <div key={key}>
                  <h2 className="mb-2 font-bold">{t(key)}</h2>
                  {vals.map((v, i) => (
                    <div key={i} className="mb-2 flex items-center gap-3">
                      <span className="w-4 font-bold text-slate-400">{i === 0 ? "A" : "B"}</span>
                      <div className="h-6 flex-1 overflow-hidden rounded-lg bg-white/10">
                        <motion.div className="h-full rounded-lg" style={{ background: HEX[TONE[data[i].verdict]] }} initial={{ width: 0 }} animate={{ width: `${((v ?? 0) / max) * 100}%` }} transition={{ duration: 0.9, delay: 0.15 + m * 0.12, ease: "easeOut" }} />
                      </div>
                      <span className="w-20 text-right text-lg font-extrabold tabular-nums">{v === null ? "–" : fmt(v)}</span>
                    </div>
                  ))}
                </div>
              );
            })}
          </Card>
        </>
      )}
    </Page>
  );
}
