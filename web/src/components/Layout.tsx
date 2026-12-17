import { AnimatePresence, motion } from "framer-motion";
import { ClipboardList, ScanLine, Settings, Truck, type LucideIcon } from "lucide-react";
import { Component, Suspense, type ReactNode } from "react";
import { Link, NavLink, useLocation, useOutlet } from "react-router-dom";
import { LANGS, setLang, t, useLang, type Key, type Lang } from "../i18n";
import { Aurora } from "./Aurora";
import { SyncBadge } from "./SyncBadge";
import { GlowButton, Page, Skeletons, Toasts } from "./ui";

const NAV: [string, Key, LucideIcon][] = [
  ["/scan", "nav.scan", ScanLine],
  ["/records", "nav.records", ClipboardList],
  ["/fleet", "nav.fleet", Truck],
  ["/settings", "nav.settings", Settings],
];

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
  return (
    <>
      <Aurora />
      <header className="mx-auto flex max-w-xl items-center justify-between gap-3 px-4 pt-4">
        <Link to="/" className="flex min-h-11 items-center gap-2.5 text-xl font-extrabold tracking-tight">
          <span aria-hidden className="h-4 w-10 rounded-sm shadow-[0_0_14px_#ff3b3b99]" style={{ background: "repeating-linear-gradient(90deg,#ff3b3b 0 10px,#fff 10px 20px)" }} />
          {t("app.title")}
        </Link>
        <div className="flex items-center gap-2"><SyncBadge /><LangSwitch /></div>
      </header>
      <AnimatePresence mode="wait">
        <motion.div key={pathname} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.15 }}>
          <Boundary>
            <Suspense fallback={<div className="mx-auto max-w-xl p-4 pt-10"><Skeletons /></div>}>{outlet}</Suspense>
          </Boundary>
        </motion.div>
      </AnimatePresence>
      <nav className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto flex max-w-xl rounded-3xl border border-white/10 bg-night-900/90 p-1.5 shadow-[0_-6px_40px_#000a] backdrop-blur-lg">
          {NAV.map(([to, key, Icon]) => (
            <NavLink key={to} to={to} className="relative flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl text-sm font-semibold">
              {({ isActive }) => (
                <>
                  {isActive && <motion.span layoutId="nav" className="absolute inset-0 rounded-2xl bg-neon/20 shadow-[0_0_24px_#ff3b3b55,inset_0_0_0_1px_#ff3b3b88]" transition={{ type: "spring", stiffness: 400, damping: 32 }} />}
                  <motion.span animate={{ scale: isActive ? 1.12 : 1, y: isActive ? -1 : 0 }} className="relative"><Icon size={24} /></motion.span>
                  <span className={`relative ${isActive ? "text-white" : "text-slate-400"}`}>{t(key)}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
      <Toasts />
    </>
  );
}
