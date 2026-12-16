import { AnimatePresence, motion } from "framer-motion";
import { Camera, CircleHelp, ImagePlus, LoaderCircle, ScanLine, Zap, ZapOff } from "lucide-react";
import { useEffect, useState, type ChangeEvent } from "react";
import { useNavigate } from "react-router-dom";
import CameraCapture from "../components/CameraCapture";
import { Onboarding } from "../components/Onboarding";
import { Card, Chip, GlowButton, Page, toast } from "../components/ui";
import { t, useLang } from "../i18n";
import type { Zone } from "../lib/api";
import { prepareScan } from "../lib/flow";
import { shrink } from "../lib/image";
import { getSettings } from "../lib/settings";

// Same rule as PLATE_REGEX in api/config.py
const PLATE = /^(?:[A-Z]{2}\d{1,2}[A-Z]{0,3}\d{4}|\d{2}BH\d{4}[A-Z]{1,2})$/;
const ZONES: Zone[] = ["rear", "side", "front"];

function PhotoInput({ on, photo, onPhoto }: { on: boolean; photo: Blob | null; onPhoto: (b: Blob) => void }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (!photo) return;
    const u = URL.createObjectURL(photo);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [photo]);
  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      onPhoto(await shrink(file));
    } catch {
      toast(t("scan.badImage"), "red");
    }
  };
  const Icon = on ? Zap : ZapOff;
  return (
    <label className="glass relative flex aspect-[3/4] cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden p-3 text-center focus-within:outline focus-within:outline-[3px] focus-within:outline-[#6ea8ff]">
      {photo && url && <motion.img initial={{ opacity: 0, scale: 1.1 }} animate={{ opacity: 1, scale: 1 }} src={url} alt="" className="absolute inset-0 h-full w-full object-cover" />}
      {!photo && <><ImagePlus size={40} className="text-slate-400" /><span className="text-slate-300">{t("scan.pick")}</span></>}
      <span className={`absolute inset-x-2 bottom-2 flex items-center justify-center gap-2 rounded-xl px-2 py-2.5 font-bold ${on ? "bg-amber text-night-950" : "bg-night-800"}`}>
        <Icon size={20} />{t(on ? "scan.photoF" : "scan.photoA")}
      </span>
      <input type="file" accept="image/*" className="sr-only" onChange={pick} aria-label={t(on ? "scan.photoF" : "scan.photoA")} />
    </label>
  );
}

export default function Scan() {
  useLang();
  const nav = useNavigate();
  const [help, setHelp] = useState(!getSettings().onboarded);
  const [plate, setPlate] = useState("");
  const [touched, setTouched] = useState(false);
  const [zone, setZone] = useState<Zone>("rear");
  const [mode, setMode] = useState<"camera" | "upload">("camera");
  const [a, setA] = useState<Blob | null>(null);
  const [f, setF] = useState<Blob | null>(null);
  const [busy, setBusy] = useState(false);
  const clean = plate.replace(/[\s-]/g, "");
  const valid = PLATE.test(clean);

  const go = async (fa: Blob, ff: Blob) => {
    setBusy(true);
    await prepareScan(fa, ff, clean, zone);
    nav("/analyze");
  };

  return (
    <Page title={t("scan.title")} action={<button className="icon-btn" aria-label={t("scan.help")} onClick={() => setHelp(true)}><CircleHelp /></button>}>
      <AnimatePresence>{help && <Onboarding onClose={() => setHelp(false)} />}</AnimatePresence>
      <Card className="mb-5 space-y-5 p-5">
        <div>
          <label className="label" htmlFor="plate">{t("scan.plate")}</label>
          <input
            id="plate" value={plate} maxLength={14} autoCapitalize="characters" autoComplete="off" spellCheck={false} placeholder="TN 01 AB 1234"
            className="field border-2 text-center text-2xl font-extrabold tracking-widest" style={{ borderColor: valid ? "#22e58b" : touched ? "#ff3b3b" : undefined }}
            onChange={(e) => setPlate(e.target.value.toUpperCase())} onBlur={() => setTouched(plate !== "")}
            aria-invalid={touched && !valid} aria-describedby="plate-hint"
          />
          <p id="plate-hint" className={`mt-2 ${touched && !valid ? "text-neon" : "text-slate-400"}`}>{!valid && t("scan.plateBad")}</p>
        </div>
        <div role="group" aria-label={t("scan.zone")}>
          <p className="label">{t("scan.zone")}</p>
          <div className="flex gap-2">{ZONES.map((z) => <Chip key={z} className="flex-1" active={z === zone} onClick={() => setZone(z)}>{t(`zone.${z}`)}</Chip>)}</div>
        </div>
      </Card>

      <div className="mb-4 grid grid-cols-2 gap-1 rounded-2xl border border-white/10 bg-black/30 p-1">
        {(["camera", "upload"] as const).map((m) => (
          <button key={m} aria-pressed={mode === m} onClick={() => setMode(m)} className="relative flex min-h-12 items-center justify-center gap-2 font-bold">
            {mode === m && <motion.span layoutId="mode" className="absolute inset-0 rounded-xl bg-white/15" />}
            <span className="relative flex items-center gap-2">{m === "camera" ? <Camera size={20} /> : <ImagePlus size={20} />}{t(`scan.${m}`)}</span>
          </button>
        ))}
      </div>

      {mode === "camera" ? (
        !help && <CameraCapture disabled={!valid || busy} onPair={go} onUpload={() => setMode("upload")} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3">
            <PhotoInput on={false} photo={a} onPhoto={setA} />
            <PhotoInput on photo={f} onPhoto={setF} />
          </div>
          <GlowButton className="mt-5 w-full" disabled={!a || !f || !valid || busy} onClick={() => go(a!, f!)}>
            {busy ? <LoaderCircle className="animate-spin" /> : <ScanLine />}{t("scan.analyze")}
          </GlowButton>
        </>
      )}
    </Page>
  );
}
