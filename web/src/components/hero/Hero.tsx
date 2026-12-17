/** Home hero: a giant VISIBLE behind a black-and-white truck, frosted panels orbiting it, editorial details around. */
import { useReducedMotion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { lazy } from "react";
import { Link } from "react-router-dom";
import { LANGS, setLang, t, useLang } from "../../i18n";
import { hasWebGL } from "../../lib/webgl";
import { Lazy3D } from "../Lazy3D";
import { Truck2D } from "../Truck2D";
import { Badge, Coords, Star } from "./Ornaments";
import { OrbitLayer, useOrbit } from "./Orbit";

const HeroScene = lazy(() => import("../../three/HeroScene"));

/** Cream card on the side of the hero (desktop), tied to the truck by a hairline curve. */
function SideCard({ title, desc, className }: { title: string; desc: string; className: string }) {
  return (
    <div className={`card-float absolute hidden w-60 p-5 transition-transform duration-500 ease-out hover:-translate-y-1 motion-reduce:transition-none motion-reduce:hover:translate-y-0 lg:block ${className}`}>
      <p className="text-lg leading-snug">{title}</p>
      <p className="mt-2 text-sm leading-snug text-ink-3">{desc}</p>
    </div>
  );
}

export function Hero() {
  const lang = useLang();
  const still = !!useReducedMotion();
  const theta = useOrbit();
  return (
    <section aria-labelledby="hero-title" className="relative isolate h-[calc(100svh-8rem)] min-h-[34rem] overflow-hidden lg:h-[calc(100svh-4rem)] lg:min-h-[40rem]">
      {/* The word sits behind everything; the truck covers its middle letters. */}
      <p aria-hidden className="hero-word pointer-events-none absolute inset-x-0 top-[25%] z-0 select-none text-center lg:top-[14%]">VISIBLE</p>

      <OrbitLayer theta={theta} layer="back" className="z-10" />
      <div className="absolute inset-x-0 bottom-[14%] top-[12%] z-20 lg:bottom-[10%]">
        <Lazy3D fallback={<Truck2D glow={0.9} className="mx-auto h-full py-10" />}><HeroScene still={still} /></Lazy3D>
      </div>
      <OrbitLayer theta={theta} layer="front" className="z-30" />

      {/* Desktop cards and the hairlines that join them to the truck */}
      <svg aria-hidden className="pointer-events-none absolute inset-0 z-30 hidden h-full w-full lg:block" viewBox="0 0 100 100" preserveAspectRatio="none">
        <path d="M17 40 C 20 62, 32 66, 43 60" className="hairline" />
        <path d="M83 70 C 80 58, 70 54, 58 57" className="hairline" />
      </svg>
      <SideCard title={t("hero.c1t")} desc={t("hero.c1d")} className="left-[5%] top-[20%] z-40 -rotate-2" />
      <SideCard title={t("hero.c2t")} desc={t("hero.c2d")} className="right-[5%] top-[52%] z-40 rotate-2" />

      {/* Right column: where you are, and the badge */}
      <div className="absolute right-4 top-4 z-40 flex flex-col items-end gap-4 text-ink-2 lg:right-[5%] lg:top-[8%]">
        <Coords className="text-right" />
        <div className="hidden lg:block"><Badge text={t("hero.badge")} /></div>
      </div>

      {/* Left: the question this product answers, and the tagline */}
      <div className="absolute bottom-24 left-[5%] z-40 hidden max-w-[18rem] lg:block">
        <h1 id="hero-title" className="font-mono text-sm uppercase leading-6 tracking-[0.16em]">{t("home.title")}</h1>
        <p className="mt-3 text-sm leading-6 text-ink-2">{t("home.sub")}</p>
        <p className="mt-8 flex items-center gap-3 font-display text-2xl italic leading-tight"><Star size={12} className="shrink-0 text-accent" />{t("hero.tagline")}</p>
      </div>
      <h1 className="sr-only lg:hidden">{t("home.title")}</h1>

      <Link to="/scan" className="cta absolute bottom-10 left-1/2 z-50 -translate-x-1/2 lg:bottom-14">
        {t("home.start")}<ArrowRight />
      </Link>
      {hasWebGL() && <p className="absolute inset-x-0 bottom-2 z-40 text-center font-mono text-[11px] uppercase tracking-[0.16em] text-ink-2 lg:hidden">{t("home.drag")}</p>}

      {/* Footer row: real links only */}
      <div className="absolute inset-x-[5%] bottom-4 z-40 hidden items-center justify-between gap-6 font-mono text-xs uppercase tracking-[0.14em] text-ink-2 lg:flex">
        <div className="flex items-center gap-4" role="group" aria-label={t("set.lang")}>
          {LANGS.map(([code, name]) => (
            <button key={code} onClick={() => setLang(code)} aria-pressed={code === lang} className={`link-quiet ${code === lang ? "text-ink" : ""}`}>{name}</button>
          ))}
        </div>
        <span className="flex items-center gap-3"><span className="h-px w-10 bg-current opacity-40" />{hasWebGL() ? t("home.drag") : null}</span>
        <div className="flex items-center gap-6">
          <Link to="/records" className="link-quiet">{t("hero.verify")}</Link>
          <span className="flex items-center gap-2"><Star size={10} className="text-accent" />{t("res.note")}</span>
        </div>
      </div>
    </section>
  );
}

/** Below the hero on phones: the copy the desktop hero carries in its margins. */
export function HeroNotes() {
  return (
    <section className="space-y-4 lg:hidden">
      <p className="font-mono text-sm uppercase leading-6 tracking-[0.16em]">{t("home.title")}</p>
      <p className="leading-7 text-ink-2">{t("home.sub")}</p>
      <p className="flex items-center gap-3 font-display text-2xl italic leading-tight"><Star size={12} className="shrink-0 text-accent" />{t("hero.tagline")}</p>
      <div className="grid gap-3 pt-2">
        {(["c1", "c2"] as const).map((k) => (
          <div key={k} className="card-float p-5">
            <p className="text-lg leading-snug">{t(`hero.${k}t`)}</p>
            <p className="mt-2 text-sm leading-snug text-ink-3">{t(`hero.${k}d`)}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
