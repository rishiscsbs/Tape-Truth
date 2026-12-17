import { AnimatePresence, motion, useAnimationControls, type PanInfo } from "framer-motion";
import { Check, ClipboardList, ExternalLink, FileDown, GitCompareArrows, List, Map as MapIcon, Moon, X } from "lucide-react";
import { forwardRef, lazy, Suspense, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Sheet } from "../components/motion";
import { PendingScans } from "../components/PendingScans";
import { PullToRefresh } from "../components/PullToRefresh";
import { Card, Chip, EASE, errorText, GlowButton, LoadError, Page, rise, Skeleton, Skeletons, stagger, toast, TONE, VerdictTag, type Tone } from "../components/ui";
import { formatDate, t, useLang } from "../i18n";
import { api, downloadPdf, useLoad, type ApiError, type RecordSummary } from "../lib/api";
import { useQueue } from "../lib/queue";

const RecordsMap = lazy(() => import("../components/RecordsMap"));
const FILTERS = ["PASS", "MARGINAL", "FAIL"] as const;
const ACTIONS_W = 192;

type RowProps = { i: number; r: RecordSummary; picking: boolean; picked: boolean; onPick: () => void; onCompare: () => void };

const Row = forwardRef<HTMLLIElement, RowProps>(function Row({ i, r, picking, picked, onPick, onCompare }, ref) {
  const nav = useNavigate();
  const slide = useAnimationControls();
  const [open, setOpen] = useState(false);
  const [dragged, setDragged] = useState(false);
  const settle = (next: boolean) => {
    setOpen(next);
    void slide.start({ x: next ? -ACTIONS_W : 0 });
  };
  const end = (_: unknown, i: PanInfo) => {
    settle(i.offset.x + i.velocity.x * 0.2 < (open ? ACTIONS_W / 3 : -ACTIONS_W / 3));
    setTimeout(() => setDragged(false), 50); // swallow the click that follows a drag
  };
  const [menu, setMenu] = useState(false);
  const press = useRef<number>();
  const startPress = () => {
    if (picking) return;
    press.current = window.setTimeout(() => {
      navigator.vibrate?.(25);
      setDragged(true); // swallow the click after the long press
      setTimeout(() => setDragged(false), 400);
      setMenu(true);
    }, 500);
  };
  const stopPress = () => clearTimeout(press.current);
  const pdf = () => downloadPdf(r.id, r.plate).catch((e) => toast(errorText(e as ApiError), "red"));
  const act = "flex flex-1 flex-col items-center justify-center gap-1 text-xs font-medium";
  return (
    <motion.li
      ref={ref} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
      transition={{ duration: 0.3, ease: EASE, delay: Math.min(i, 5) * 0.05 }} className="relative overflow-hidden rounded-xl" data-noswipe>
      <div className="absolute inset-y-px right-px flex overflow-hidden rounded-r-xl" style={{ width: ACTIONS_W }} {...{ inert: open ? undefined : "" }}>
        <button className={`${act} bg-night-700`} onClick={() => nav(`/night/${r.id}`)}><Moon />{t("night.title")}</button>
        <button className={`${act} bg-night-600`} onClick={() => (settle(false), onCompare())}><GitCompareArrows />{t("rec.compare")}</button>
        <button className={`${act} bg-night-700`} onClick={pdf}><FileDown />PDF</button>
      </div>
      <motion.button
        drag={picking ? false : "x"} dragDirectionLock dragConstraints={{ left: -ACTIONS_W, right: 0 }} dragElastic={0.08}
        onDragStart={() => (stopPress(), setDragged(true))}
        onPointerDown={startPress} onPointerUp={stopPress} onPointerCancel={stopPress} onPointerLeave={stopPress}
        onContextMenu={(e) => e.preventDefault()} onDragEnd={end} animate={slide} transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        aria-pressed={picking ? picked : undefined}
        onClick={() => dragged || (picking ? onPick() : open ? settle(false) : nav(`/result/${r.id}`))}
        className={`relative flex min-h-20 w-full items-center gap-3 row p-4 text-left ${picked ? "border-[#6ea8ff]" : "border-[var(--line)]"}`}
        style={{ touchAction: "pan-y" }}
      >
        {picking && <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 ${picked ? "border-[#6ea8ff] bg-[#6ea8ff] text-night-950" : "border-white/40"}`}>{picked && <Check size={18} />}</span>}
        <span className="min-w-0 flex-1">
          <span className="block font-mono text-lg font-medium tracking-wider">{r.plate}</span>
          <span className="block text-fg-3">{formatDate(r.captured_at)}<span aria-hidden className="mx-2">·</span>{t(`zone.${r.zone}`)}</span>
        </span>
        <VerdictTag verdict={r.verdict} />
      </motion.button>
      <AnimatePresence>
        {menu && (
          <Sheet label={r.plate} onClose={() => setMenu(false)}>
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="font-mono text-xl font-medium tracking-wider">{r.plate}</h2>
              <VerdictTag verdict={r.verdict} />
            </div>
            <motion.div className="grid grid-cols-2 gap-3" variants={stagger} initial="hidden" animate="show">
              {([
                [ExternalLink, t("rec.open"), () => nav(`/result/${r.id}`)],
                [Moon, t("night.title"), () => nav(`/night/${r.id}`)],
                [GitCompareArrows, t("rec.compare"), () => (setMenu(false), onCompare())],
                [FileDown, "PDF", () => (setMenu(false), pdf())],
              ] as const).map(([Icon, label, go]) => (
                <motion.button key={label} variants={rise} whileTap={{ scale: 0.97 }} onClick={go} className="row flex min-h-24 flex-col items-center justify-center gap-2 font-medium">
                  <Icon  className="text-fg-2" />{label}
                </motion.button>
              ))}
            </motion.div>
          </Sheet>
        )}
      </AnimatePresence>
    </motion.li>
  );
});

export default function Records() {
  useLang();
  const nav = useNavigate();
  const queued = useQueue().length;
  const { data, error, reload } = useLoad(() => api.records({ limit: "500" }), [queued]); // a synced scan becomes a record
  const [verdict, setVerdict] = useState<(typeof FILTERS)[number] | null>(null);
  const [search, setSearch] = useState("");
  const [map, setMap] = useState(false);
  const [picks, setPicks] = useState<string[] | null>(null); // null = not comparing

  const shown = useMemo(() => {
    const q = search.replace(/[\s-]/g, "").toUpperCase();
    return (data ?? []).filter((r) => (!verdict || r.verdict === verdict) && r.plate.includes(q));
  }, [data, verdict, search]);
  const located = useMemo(() => shown.filter((r) => r.lat !== null && r.lon !== null), [shown]);
  const pick = (id: string) => setPicks((p) => (p?.includes(id) ? p.filter((x) => x !== id) : [...(p ?? []).slice(-1), id]));

  return (
    <Page
      title={t("rec.title")}
      action={!!data?.length && (
        <>
          <button className="icon-btn" aria-label={t("rec.compare")} aria-pressed={!!picks} onClick={() => (setPicks(picks ? null : []), setMap(false))}>{picks ? <X /> : <GitCompareArrows />}</button>
          <button className="icon-btn" aria-label={t(map ? "rec.list" : "rec.map")} onClick={() => (setMap(!map), setPicks(null))}>{map ? <List /> : <MapIcon />}</button>
        </>
      )}
    >
      <PullToRefresh onRefresh={() => (reload(), new Promise((r) => setTimeout(r, 700)))}>
      <PendingScans />
      {error ? <LoadError error={error} retry={reload} /> : !data ? <Skeletons n={5} /> : !data.length ? (
        <Card className="p-6 text-center">
          <ClipboardList className="icon-lg mx-auto text-fg-3" />
          <p className="mt-4 font-display text-3xl">{t("rec.empty")}</p><p className="mt-1 text-fg-3">{t("rec.emptyHint")}</p>
          <GlowButton className="mt-5" onClick={() => nav("/scan")}>{t("home.start")}</GlowButton>
        </Card>
      ) : (
        <>
          <input className="field mb-3" type="search" placeholder={t("rec.search")} aria-label={t("rec.search")} value={search} onChange={(e) => setSearch(e.target.value)} />
          <div className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 py-1">
            <Chip active={!verdict} onClick={() => setVerdict(null)}>{t("rec.all")} {data.length}</Chip>
            {FILTERS.map((v) => <Chip key={v} tone={TONE[v] as Tone} active={verdict === v} onClick={() => setVerdict(verdict === v ? null : v)}>{t(`v.${v}`)} {data.filter((r) => r.verdict === v).length}</Chip>)}
          </div>
          {map ? (
            located.length ? <Suspense fallback={<Skeleton className="h-[60dvh]" />}><RecordsMap records={located} /></Suspense> : <Card className="p-6 text-center text-lg">{t("rec.noGps")}</Card>
          ) : (
            <>
              <p className="mb-3 text-fg-3">{picks ? t("rec.pick") : t("rec.swipe")}</p>
              <ul className="space-y-2">
                <AnimatePresence mode="popLayout">
                  {shown.map((r, i) => <Row key={r.id} i={i} r={r} picking={!!picks} picked={!!picks?.includes(r.id)} onPick={() => pick(r.id)} onCompare={() => setPicks([r.id])} />)}
                </AnimatePresence>
              </ul>
              {!shown.length && <p className="py-8 text-center text-lg text-fg-3">{t("rec.noMatch")}</p>}
            </>
          )}
        </>
      )}
      </PullToRefresh>
      <AnimatePresence>
        {picks?.length === 2 && (
          <motion.div initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 80, opacity: 0 }} className="fixed inset-x-4 bottom-28 z-30 mx-auto max-w-[34rem]">
            <GlowButton className="w-full" onClick={() => nav(`/compare/${picks[0]}/${picks[1]}`)}><GitCompareArrows />{t("rec.go")}</GlowButton>
          </motion.div>
        )}
      </AnimatePresence>
    </Page>
  );
}
