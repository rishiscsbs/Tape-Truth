import { motion } from "framer-motion";
import { LoaderCircle } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Hero, HeroNotes } from "../components/hero/Hero";
import { Truck2D } from "../components/Truck2D";
import { rise, stagger, toast, TONE_INK, type Tone } from "../components/ui";
import { t, useLang } from "../i18n";
import { prepareDemo, type DemoKind } from "../lib/flow";

const DEMOS: [DemoKind, Tone, number][] = [["good", "green", 1], ["faded", "amber", 0.35], ["fake", "red", 0.02]];

export default function Home() {
  useLang();
  const nav = useNavigate();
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
    <main className="pb-32 lg:pb-24">
      <Hero />
      <div className="mx-auto mt-12 max-w-5xl space-y-16 px-4 lg:px-8">
        <HeroNotes />
        <motion.section variants={stagger} initial="hidden" animate="show" aria-labelledby="demo-title">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-2">
            <h2 id="demo-title" className="font-display text-4xl leading-none">{t("home.demo")}</h2>
            <p className="font-mono text-xs uppercase tracking-[0.14em] text-ink-2">{t("home.demoHint")}</p>
          </div>
          <div className="grid grid-cols-3 gap-3 lg:gap-6">
            {DEMOS.map(([kind, tone, glow]) => (
              <motion.button
                key={kind} variants={rise} disabled={!!busy} onClick={() => demo(kind)}
                className="card-float lift flex flex-col items-center px-2 pb-4 pt-4 disabled:opacity-60 lg:pb-6"
              >
                <span className="relative h-20 lg:h-32">
                  <Truck2D glow={glow} mono className="h-full" />
                  {busy === kind && <LoaderCircle className="absolute inset-0 m-auto animate-spin" />}
                </span>
                <span className="mt-3 text-center font-mono text-xs uppercase leading-tight tracking-[0.12em]" style={{ color: TONE_INK[tone] }}>{t(`demo.${kind}`)}</span>
              </motion.button>
            ))}
          </div>
        </motion.section>
      </div>
    </main>
  );
}
