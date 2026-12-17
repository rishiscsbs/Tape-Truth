import { motion, useReducedMotion } from "framer-motion";
import { LoaderCircle, ScanLine } from "lucide-react";
import { lazy, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Lazy3D } from "../components/Lazy3D";
import { Truck2D } from "../components/Truck2D";
import { Card, GlowButton, HEX, Page, Reveal, rise, stagger, toast, type Tone } from "../components/ui";
import { t, useLang } from "../i18n";
import { prepareDemo, type DemoKind } from "../lib/flow";
import { hasWebGL } from "../lib/webgl";

const HeroScene = lazy(() => import("../three/HeroScene"));

const DEMOS: [DemoKind, Tone, number][] = [["good", "green", 1], ["faded", "amber", 0.35], ["fake", "red", 0.02]];

export default function Home() {
  useLang();
  const nav = useNavigate();
  const still = !!useReducedMotion();
  const [busy, setBusy] = useState<DemoKind | null>(null);
  const demo = async (kind: DemoKind) => {
    setBusy(kind);
    try {
      await prepareDemo(kind);
      nav("/analyze");
    } catch {
      toast(t("err.generic"), "red");
      setBusy(null);
    }
  };
  return (
    <Page>
      <div className="relative -mx-4 h-[34dvh] min-h-64 overflow-hidden [mask-image:linear-gradient(transparent,#000_18%,#000_85%,transparent)] sm:mx-0 sm:rounded-3xl">
        <Lazy3D fallback={<Truck2D className="mx-auto h-full py-4" />}><HeroScene still={still} /></Lazy3D>
        {hasWebGL() && <p className="pointer-events-none absolute inset-x-0 bottom-6 text-center text-sm text-slate-300">{t("home.drag")}</p>}
      </div>
      <motion.h1 variants={rise} className="mt-2 grad-text text-4xl font-black leading-tight tracking-tight">{t("home.title")}</motion.h1>
      <motion.p variants={rise} className="mt-3 text-lg text-slate-200">{t("home.sub")}</motion.p>
      <GlowButton variants={rise} className="mt-5 w-full" onClick={() => nav("/scan")}><ScanLine />{t("home.start")}</GlowButton>

      <Reveal>
      <motion.h2 variants={rise} className="mt-10 text-xl font-bold">{t("home.demo")}</motion.h2>
      <motion.p variants={rise} className="mb-4 text-slate-300">{t("home.demoHint")}</motion.p>
      <motion.div variants={stagger} className="grid grid-cols-3 gap-3">
        {DEMOS.map(([kind, tone, glow]) => (
          <Card key={kind} tilt variants={rise} className="overflow-hidden">
            <button disabled={!!busy} onClick={() => demo(kind)} className="flex w-full flex-col items-center px-2 pb-4 pt-3 font-bold disabled:opacity-60">
              <span className="relative h-20">
                <Truck2D glow={glow} className="h-full" />
                {busy === kind && <LoaderCircle className="absolute inset-0 m-auto animate-spin" size={36} />}
              </span>
              <span className="mt-2 text-center leading-tight" style={{ color: HEX[tone] }}>{t(`demo.${kind}`)}</span>
            </button>
          </Card>
        ))}
      </motion.div>
      </Reveal>
    </Page>
  );
}
