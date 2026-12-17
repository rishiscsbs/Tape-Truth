import { useReducedMotion } from "framer-motion";
import { Eye, EyeOff } from "lucide-react";
import { lazy, useState } from "react";
import { useParams } from "react-router-dom";
import { Lazy3D } from "../components/Lazy3D";
import { Truck2D } from "../components/Truck2D";
import { Card, Chip, HEX, LoadError, Page, Skeletons } from "../components/ui";
import { t, useLang } from "../i18n";
import { api, useLoad, type Analysis } from "../lib/api";
import { goodTapeM, MAX_M, MIN_M, tapeGlow } from "../lib/night";

const NightScene = lazy(() => import("../three/NightScene"));

/** Flat version for phones without WebGL. */
function Flat({ distance, visible, good }: { distance: number; visible: number; good: number | null }) {
  const size = `${Math.min(95, 900 / distance)}%`;
  return (
    <div className="flex h-full items-center justify-around bg-gradient-to-b from-[#04060c] to-[#111827]">
      {(good ? [good, visible] : [visible]).map((v, i) => (
        <div key={i} className="grid h-full flex-1 place-items-center"><div style={{ height: size }}><Truck2D className="h-full" glow={Math.min(1, tapeGlow(v, distance) / 1.5)} /></div></div>
      ))}
    </div>
  );
}

function Status({ name, visible, distance }: { name: string; visible: number; distance: number }) {
  const seen = distance <= visible;
  const c = seen ? HEX.green : HEX.red;
  const Icon = seen ? Eye : EyeOff;
  return (
    <div className="flex-1 rounded-2xl border p-3 text-center" style={{ borderColor: c + "88", background: c + "18" }}>
      <p className="flex items-center justify-center gap-2 font-medium"><Icon className="text-fg-2" />{name}</p>
      <p className="mt-1 text-sm leading-snug text-fg">{t(seen ? "night.seen" : "night.unseen")}</p>
    </div>
  );
}

function View({ result, visible }: { result: Analysis; visible: number }) {
  const still = !!useReducedMotion();
  const [distance, setDistance] = useState(30);
  const [compare, setCompare] = useState(true);
  const good = goodTapeM(result);
  const d = Math.max(MIN_M, distance);
  const props = { distance: d, visible, good: compare ? good : null };
  const mark = Math.min(100, (visible / MAX_M) * 100);
  return (
    <>
      <div className="relative -mx-4 h-[40dvh] min-h-64 overflow-hidden bg-[#04060c] sm:mx-0 sm:rounded-2xl">
        <Lazy3D fallback={<Flat {...props} />}><NightScene {...props} still={still} /></Lazy3D>
        {compare && <div className="pointer-events-none absolute inset-x-0 top-3 flex justify-around text-sm font-medium text-cream"><span className="rounded-lg bg-black/60 px-2 py-1">{t("night.good")}</span><span className="rounded-lg bg-black/60 px-2 py-1">{t("night.this")}</span></div>}
      </div>
      <Card className="mt-4 p-5">
        <div className="flex items-baseline justify-between"><label htmlFor="dist" className="font-medium text-fg-2">{t("night.distance")}</label><output htmlFor="dist" className="font-display text-5xl leading-none tabular-nums">{distance} m</output></div>
        <div className="relative mt-3">
          <input id="dist" type="range" min={0} max={MAX_M} value={distance} onChange={(e) => setDistance(+e.target.value)} className="range h-11 w-full" style={{ background: `linear-gradient(90deg, #6f8f6a66 ${mark}%, #a33f2c66 ${mark}%) center / 100% 10px no-repeat` }} />
          <p className="mt-1 text-center font-medium text-neon">{t("night.beyond", { m: visible })} ({t("common.indicative")})</p>
        </div>
      </Card>
      <div className="mt-4 flex gap-3" aria-live="polite">
        {compare && <Status name={t("night.good")} visible={good} distance={distance} />}
        <Status name={t("night.this")} visible={visible} distance={distance} />
      </div>
      <div className="mt-4 text-center"><Chip active={compare} onClick={() => setCompare(!compare)}>{t("night.compare")}</Chip></div>
      <p className="mt-4 text-center text-fg-3">{t("night.note")}</p>
    </>
  );
}

export default function Night() {
  useLang();
  const id = useParams().id!;
  const { data, error, reload } = useLoad(() => api.record(id), [id]);
  return (
    <Page back title={t("night.title")}>
      {error ? <LoadError error={error} retry={reload} /> : !data ? <Skeletons /> : data.result.visibility_m === null ? <p className="text-lg">{t("night.none")}</p> : <View result={data.result} visible={data.result.visibility_m} />}
    </Page>
  );
}
