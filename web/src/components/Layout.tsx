import { AnimatePresence, motion } from "framer-motion";
import { ClipboardList, House, ScanLine, Settings, Truck, type LucideIcon } from "lucide-react";
import { useDrag } from "@use-gesture/react";
import { Component, Suspense, useRef, type ReactNode } from "react";
import { Link, useLocation, useNavigate, useOutlet } from "react-router-dom";
import { t, useLang, type Key } from "../i18n";
import { Cursor, TapBurst } from "./FX";
import { SmoothScroll } from "./SmoothScroll";
import { SyncBadge } from "./SyncBadge";
import { GlowButton, Page, Skeletons, Toasts } from "./ui";

/** Red-and-white conspicuity tape: the logo mark and the active-tab marker, nowhere else. */
const TAPE = "repeating-linear-gradient(90deg,#e5484d 0 8px,#eef0f5 8px 16px)";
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
  enter: (d: number) => ({ x: `${d * 40}%`, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit: (d: number) => ({ x: `${d * -40}%`, opacity: 0 }),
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
      if (next) (navigator.vibrate?.(10), nav(next));
    },
    { axis: "x", filterTaps: true, pointer: { touch: true }, swipe: { distance: 60, velocity: 0.4 } },
  );
  return (
    <>
      <SmoothScroll />
      <header className="mx-auto flex h-16 max-w-xl items-center justify-between gap-3 px-4">
        <Link to="/" className="flex min-h-12 items-center gap-3 text-xl font-medium">
          <span aria-hidden className="h-3 w-8 rounded-sm" style={{ background: TAPE }} />
          {t("app.title")}
        </Link>
        <SyncBadge />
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
      <nav aria-label={t("app.title")} className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--line)] bg-night-800/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <div className="mx-auto flex max-w-xl px-2">
          {NAV.map(([to, key, Icon]) => {
            const active = SECTION[first(pathname)] === to;
            return (
              <Link key={to} to={to} aria-current={active ? "page" : undefined} className={`relative flex min-h-16 flex-1 flex-col items-center justify-center gap-1 text-sm font-medium transition-colors ${active ? "text-fg" : "text-fg-3 hover:text-fg-2"}`}>
                {active && <motion.span layoutId="nav-tape" aria-hidden className="absolute inset-x-4 top-0 h-1 rounded-b-sm" style={{ background: TAPE }} transition={{ duration: 0.3, ease: EASE }} />}
                {to === "/scan" ? <span className="grid h-8 w-12 place-items-center rounded-lg bg-fg text-night-900"><Icon /></span> : <span className="grid h-8 place-items-center"><Icon /></span>}
                <span>{t(key)}</span>
              </Link>
            );
          })}
        </div>
      </nav>
      <Toasts />
      <TapBurst />
      <Cursor />
    </>
  );
}
