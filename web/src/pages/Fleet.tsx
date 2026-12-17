import { motion } from "framer-motion";
import { Truck } from "lucide-react";
import { lazy, Suspense, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Expandable } from "../components/motion";
import { Card, GlowButton, LoadError, Page, rise, Skeleton, Skeletons, stagger, VerdictTag } from "../components/ui";
import { formatDate, t, useLang } from "../i18n";
import { api, useLoad, type RecordSummary } from "../lib/api";

const RiChart = lazy(() => import("../components/RiChart"));
const MAX_POINTS = 20; // each point needs its own record request

// The replace-date forecast (FR-26) is not shown: the API has no /api/fleet endpoint yet.
function History({ records }: { records: RecordSummary[] }) {
  const ids = records.slice(0, MAX_POINTS).map((r) => r.id).reverse(); // oldest first
  const { data, error, reload } = useLoad(() => Promise.all(ids.map(api.record)), [ids.join()]);
  if (error) return <LoadError error={error} retry={reload} />;
  const body = (
    <>
      <h2 className="mb-2 px-1 pr-14 font-display text-3xl leading-none">{records[0].plate}: {t("fleet.chart")}</h2>
      {data ? <Suspense fallback={<Skeleton className="h-72" />}><RiChart key={ids.join()} records={data} /></Suspense> : <Skeleton className="h-72" />}
      {records.length === 1 && <p className="mt-3 px-1 text-fg-2">{t("fleet.one")}</p>}
    </>
  );
  return <Expandable className="p-4 pt-5">{body}</Expandable>;
}

export default function Fleet() {
  useLang();
  const nav = useNavigate();
  const { data, error, reload } = useLoad(() => api.records({ limit: "500" }), []);
  const [plate, setPlate] = useState<string | null>(null);
  const groups = useMemo(() => {
    const m = new Map<string, RecordSummary[]>();
    for (const r of data ?? []) m.set(r.plate, [...(m.get(r.plate) ?? []), r]); // API order: newest first
    return [...m.values()].sort((a, b) => b.length - a.length);
  }, [data]);
  const current = groups.find((g) => g[0].plate === plate) ?? groups[0];

  return (
    <Page title={t("fleet.title")}>
      {error ? <LoadError error={error} retry={reload} /> : !data ? <Skeletons /> : !current ? (
        <Card className="p-6 text-center"><Truck className="icon-lg mx-auto text-fg-3" /><p className="my-4 font-display text-3xl">{t("fleet.empty")}</p><GlowButton onClick={() => nav("/scan")}>{t("home.start")}</GlowButton></Card>
      ) : (
        <>
          <History key={current[0].plate} records={current} />
          <h2 className="mb-3 mt-8 font-display text-3xl leading-none">{t("fleet.pick")}</h2>
          <motion.ul className="space-y-2" variants={stagger} initial="hidden" animate="show">
            {groups.map((g) => {
              const on = g === current;
              return (
                <motion.li key={g[0].plate} variants={rise} className={`flex items-center row ${on ? "border-accent/60" : "border-[var(--line)]"}`}>
                  <button aria-pressed={on} onClick={() => (setPlate(g[0].plate), scrollTo({ top: 0, behavior: "smooth" }))} className="min-h-20 flex-1 p-4 text-left">
                    <span className="block font-mono text-lg font-medium tracking-wider">{g[0].plate}</span>
                    <span className="text-fg-3">{t("fleet.scans", { n: g.length })}<span aria-hidden className="mx-2">·</span>{formatDate(g[0].captured_at)}</span>
                  </button>
                  <Link to={`/result/${g[0].id}`} className="grid min-h-12 place-items-center px-4"><VerdictTag verdict={g[0].verdict} /></Link>
                </motion.li>
              );
            })}
          </motion.ul>
        </>
      )}
    </Page>
  );
}
