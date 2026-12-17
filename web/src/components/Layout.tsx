import { AnimatePresence, motion } from "framer-motion";
import { ClipboardList, ScanLine, Settings, Truck, type LucideIcon } from "lucide-react";
import { useDrag } from "@use-gesture/react";
import { Component, Suspense, useRef, type ReactNode } from "react";
import { Link, NavLink, useLocation, useNavigate, useOutlet } from "react-router-dom";
import { LANGS, setLang, t, useLang, type Key, type Lang } from "../i18n";
import { Aurora } from "./Aurora";
import { Cursor, TapBurst } from "./FX";
import { SmoothScroll } from "./SmoothScroll";
import { SyncBadge } from "./SyncBadge";
import { GlowButton, Page, Skeletons, Toasts } from "./ui";

const NAV: [string, Key, LucideIcon][] = [
  ["/scan", "nav.scan", ScanLine],
  ["/records", "nav.records", ClipboardList],
  ["/fleet", "nav.fleet", Truck],
  ["/settings", "nav.settings", Settings],
];

// Position of each screen in the nav order: drives slide direction.
const RANK: Record<string, number> = { "": 0, scan: 1, analyze: 1.2, retake: 1.3, result: 1.4, night: 1.5, records: 2, compare: 2.5, fleet: 3, settings: 4 };
const TABS = NAV.map(([to]) => to);
const rankOf = (path: string) => RANK[path.split("/")[1] ?? ""] ?? 0;

const slide = {
  enter: (d: number) => ({ x: `${d * 40}%`, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit: (d: number) => ({ x: `${d * -40}%`, opacity: 0 }),
};

export function LangSwitch() {
  const lang = useLang();
  return (
    <select
      aria-label={t("set.lang")}
      value={lang}
      onChange={(e) => setLang(e.target.value as Lang)}
      className="min-h-11 rounded-xl border border-white/15 bg-night-900 px-3 font-semibold"
    >
      {LANGS.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
    </select>
  );
}

/** Keeps a failed screen (e.g. a chunk that did not download) from blanking the app. */
class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError = () => ({ failed: true });
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <Page title={t("err.page")}>
        <GlowButton onClick={() => location.reload()}>{t("common.retry")}</GlowButton>
      </Page>
    );
  }
}

export default function Layout() {
  useLang();
  const { pathname } = useLocation();
  const outlet = useOutlet();
  const nav = useNavigate();
  const prev = useRef(pathname);
  const dir = useRef(1);
  if (prev.current !== pathname) {
    dir.current = Math.sign(rankOf(pathname) - rankOf(prev.current)) || 1;
    prev.current = pathname;
  }
  // Swipe left/right between the bottom-nav tabs (touch only; ignores sliders, maps and swipeable rows).
  const bind = useDrag(
    ({ last, swipe: [sx], event }) => {
      if (!last || !sx) return;
      if ((event.target as Element).closest?.("[data-noswipe],input,canvas,.leaflet-container,[role=dialog]")) return;
      const i = TABS.indexOf("/" + (pathname.split("/")[1] ?? ""));
      if (i < 0) return;
      const next = TABS[i - sx];
      if (next) (navigator.vibrate?.(10), nav(next));
    },
    { axis: "x", filterTaps: true, pointer: { touch: true }, swipe: { distance: 60, velocity: 0.4 } },
  );
  return (
    <>
      <Aurora />
      <SmoothScroll />
      <header className="mx-auto flex max-w-xl items-center justify-between gap-3 px-4 pt-4">
        <Link to="/" className="flex min-h-11 items-center gap-2.5 text-xl font-extrabold tracking-tight">
          <span aria-hidden className="h-4 w-10 rounded-sm shadow-[0_0_14px_#ff3b3b99]" style={{ background: "repeating-linear-gradient(90deg,#ff3b3b 0 10px,#fff 10px 20px)" }} />
          {t("app.title")}
        </Link>
        <div className="flex items-center gap-2"><SyncBadge /><LangSwitch /></div>
      </header>
      <div {...bind()} style={{ touchAction: "pan-y" }} className="overflow-x-clip">
      <AnimatePresence mode="wait" custom={dir.current} initial={false}>
        <motion.div
          key={pathname} custom={dir.current} variants={slide} initial="enter" animate="center" exit="exit"
          transition={{ x: { type: "spring", stiffness: 420, damping: 38 }, opacity: { duration: 0.18 } }}
        >
          <Boundary>
            <Suspense fallback={<div className="mx-auto max-w-xl p-4 pt-10"><Skeletons /></div>}>{outlet}</Suspense>
          </Boundary>
        </motion.div>
      </AnimatePresence>
      </div>
      <nav className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto flex max-w-xl rounded-3xl border border-white/10 bg-night-900/70 p-1.5 shadow-[0_-6px_40px_#0008,0_0_30px_#7c3aed33] backdrop-blur-xl">
          {NAV.map(([to, key, Icon]) => (
            <NavLink key={to} to={to} className="relative flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl text-sm font-semibold">
              {({ isActive }) => (
                <>
                  {isActive && <motion.span layoutId="nav" className="absolute inset-0 rounded-2xl bg-gradient-to-br from-violet/70 via-hot/60 to-blaze/60 shadow-[0_0_26px_#ec489977,inset_0_1px_0_#ffffff55]" transition={{ type: "spring", stiffness: 420, damping: 30 }} />}
                  <motion.span
                    animate={isActive ? { scale: [1, 1.4, 0.9, 1.15], y: [0, -6, 1, -1], rotate: [0, -10, 6, 0] } : { scale: 1, y: 0, rotate: 0 }}
                    transition={{ duration: 0.55, ease: "easeOut" }} className="relative"
                  ><Icon size={24} /></motion.span>
                  <span className={`relative ${isActive ? "text-white" : "text-slate-400"}`}>{t(key)}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
      <Toasts />
      <TapBurst />
      <Cursor />
    </>
  );
}
