import { Grade, Sky } from "./Sky";
import { AnimatePresence, motion } from "framer-motion";
import { ClipboardList, House, ScanLine, Settings, Truck, type LucideIcon } from "lucide-react";
import { useDrag } from "@use-gesture/react";
import { Component, Suspense, useRef, type ReactNode } from "react";
import { Link, useLocation, useNavigate, useOutlet } from "react-router-dom";
import { t, useLang, type Key } from "../i18n";
import { SyncBadge } from "./SyncBadge";
import { GlowButton, Page, Skeletons, Toasts } from "./ui";

/** Red-and-white conspicuity tape: the logo mark and the active-nav marker, nowhere else. */
const TAPE = "repeating-linear-gradient(90deg,#c8372a 0 7px,#f4f1ec 7px 14px)";
const EASE = [0.22, 1, 0.36, 1] as const;

// Bottom navigation. Scan sits in the middle as the one primary action.
const NAV: [string, Key, LucideIcon][] = [
  ["/", "nav.home", House],
  ["/records", "nav.records", ClipboardList],
  ["/scan", "nav.scan", ScanLine],
  ["/fleet", "nav.fleet", Truck],
  ["/settings", "nav.settings", Settings],
];

// Which tab each screen belongs to, so detail screens keep their tab highlighted.
const SECTION: Record<string, string> = {
  "": "/", scan: "/scan", analyze: "/scan", retake: "/scan",
  records: "/records", result: "/records", night: "/records", compare: "/records",
  fleet: "/fleet", settings: "/settings",
};
// Position of each screen left to right: decides which way pages slide.
const RANK: Record<string, number> = { "": 0, records: 1, result: 1.2, compare: 1.3, night: 1.4, scan: 2, analyze: 2.1, retake: 2.2, fleet: 3, settings: 4 };
const SWIPE_TABS = ["/", "/records", "/fleet", "/settings"]; // swiping never opens the camera
const first = (path: string) => path.split("/")[1] ?? "";
const rankOf = (path: string) => RANK[first(path)] ?? 0;

const slide = {
  enter: (d: number) => ({ x: d * 32, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit: (d: number) => ({ x: d * -32, opacity: 0 }),
};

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
      const i = SWIPE_TABS.indexOf(pathname); // only from a tab's own screen, not from details
      if (i < 0) return;
      const next = SWIPE_TABS[i - sx];
      if (next) nav(next);
    },
    { axis: "x", filterTaps: true, pointer: { touch: true }, swipe: { distance: 60, velocity: 0.4 } },
  );
  const isHome = pathname === "/";
  return (
    <>
      <Sky />
      <Grade />
      <header className={`relative z-50 mx-auto flex h-16 items-center justify-between gap-4 px-4 lg:px-[5%] ${isHome ? "" : "max-w-none"}`}>
        <Link to="/" className="flex min-h-12 items-center gap-3" aria-label={t("app.title")}>
          <span aria-hidden className="h-2.5 w-7 rounded-[2px]" style={{ background: TAPE }} />
          <span className="font-mono text-sm uppercase leading-none tracking-[0.18em]">
            {t("app.title")}
            <span className="mt-1 block text-[10px] tracking-[0.2em] text-ink-2">{t("hero.sub")}</span>
          </span>
        </Link>
        <nav aria-label={t("app.title")} className="hidden items-center gap-8 lg:flex">
          {NAV.slice(1).map(([to, key]) => {
            const active = SECTION[first(pathname)] === to;
            return (
              <Link key={to} to={to} aria-current={active ? "page" : undefined} className={`relative py-2 font-mono text-xs uppercase tracking-[0.18em] transition-colors ${active ? "text-ink" : "text-ink-2 hover:text-ink"}`}>
                {t(key)}
                {active && <motion.span layoutId="nav-tape-top" aria-hidden className="absolute inset-x-0 -bottom-0.5 h-[3px]" style={{ background: TAPE }} transition={{ duration: 0.3, ease: EASE }} />}
              </Link>
            );
          })}
          <SyncBadge />
        </nav>
        <div className="lg:hidden"><SyncBadge /></div>
      </header>
      <div {...bind()} style={{ touchAction: "pan-y" }} className="overflow-x-clip">
      <AnimatePresence mode="wait" custom={dir.current} initial={false}>
        <motion.div
          key={pathname} custom={dir.current} variants={slide} initial="enter" animate="center" exit="exit"
          transition={{ duration: 0.24, ease: EASE }}
        >
          <Boundary>
            <Suspense fallback={<div className="mx-auto max-w-2xl p-4 pt-10"><Skeletons /></div>}>{outlet}</Suspense>
          </Boundary>
        </motion.div>
      </AnimatePresence>
      </div>
      <nav aria-label={t("app.title")} className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--line)] bg-cream/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-xl px-2">
          {NAV.map(([to, key, Icon]) => {
            const active = SECTION[first(pathname)] === to;
            return (
              <Link key={to} to={to} aria-current={active ? "page" : undefined} className={`relative flex min-h-16 flex-1 flex-col items-center justify-center gap-1 font-mono text-[10px] uppercase tracking-[0.12em] transition-colors ${active ? "text-ink" : "text-ink-2"}`}>
                {active && <motion.span layoutId="nav-tape" aria-hidden className="absolute inset-x-4 top-0 h-[3px]" style={{ background: TAPE }} transition={{ duration: 0.3, ease: EASE }} />}
                {to === "/scan" ? <span className="grid h-8 w-12 place-items-center bg-accent text-ink"><Icon /></span> : <span className="grid h-8 place-items-center"><Icon /></span>}
                <span>{t(key)}</span>
              </Link>
            );
          })}
        </div>
      </nav>
      <Toasts />
    </>
  );
}
