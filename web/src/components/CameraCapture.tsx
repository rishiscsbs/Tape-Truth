import { AnimatePresence, motion } from "framer-motion";
import { Aperture } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { t } from "../i18n";
import { shutterSound } from "../lib/feedback";
import { canvasBlob } from "../lib/image";
import { getSettings } from "../lib/settings";
import { Card, GlowButton, toast } from "./ui";

const TORCH_SETTLE_MS = 250; // lamp on and exposure settled, inside the 300 ms pair limit (FR-5)
type State = "starting" | "ready" | "busy" | "noCam" | "noTorch" | "insecure";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function grab(video: HTMLVideoElement) {
  const c = document.createElement("canvas");
  c.width = video.videoWidth;
  c.height = video.videoHeight;
  c.getContext("2d")!.drawImage(video, 0, 0);
  return c;
}

/** Rear camera; takes the flash-off then flash-on pair in one tap. */
export default function CameraCapture({ disabled, onPair, onUpload }: { disabled: boolean; onPair: (a: Blob, f: Blob) => void; onUpload: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const track = useRef<MediaStreamTrack>();
  const [state, setState] = useState<State>("starting");
  const [flash, setFlash] = useState(0);

  useEffect(() => {
    let stream: MediaStream | undefined;
    let live = true;
    const stop = () => stream?.getTracks().forEach((x) => x.stop());
    (async () => {
      if (!window.isSecureContext || !navigator.mediaDevices) return setState("insecure");
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1440 } },
        });
        if (!live) return stop();
        track.current = stream.getVideoTracks()[0];
        video.current!.srcObject = stream;
        await video.current!.play();
        await wait(300); // Chrome reports torch support only once the camera is running
        if (!live) return;
        if ((track.current.getCapabilities?.() as { torch?: boolean } | undefined)?.torch) return setState("ready");
        stop();
        setState("noTorch");
      } catch {
        if (live) setState("noCam");
      }
    })();
    return () => {
      live = false;
      stop();
    };
  }, []);

  const torch = (on: boolean) => track.current!.applyConstraints({ advanced: [{ torch: on } as MediaTrackConstraintSet] });

  const capture = async () => {
    setState("busy");
    const snap = () => {
      shutterSound();
      setFlash((n) => n + 1);
    };
    try {
      const a = grab(video.current!);
      await torch(true);
      await wait(TORCH_SETTLE_MS);
      const f = grab(video.current!);
      snap();
      await torch(false);
      onPair(await canvasBlob(a), await canvasBlob(f));
    } catch {
      torch(false).catch(() => undefined);
      toast(t("err.generic"), "red");
    }
    setState("ready");
  };

  if (state === "noCam" || state === "noTorch" || state === "insecure")
    return (
      <Card glow="amber" className="p-5 text-center">
        <p className="mb-5 text-lg">{t(state === "noCam" ? "scan.noCam" : state === "noTorch" ? "scan.noTorch" : "scan.needHttps")}</p>
        <GlowButton tone="amber" onClick={onUpload}>{t("scan.useUpload")}</GlowButton>
      </Card>
    );

  return (
    <div>
      <div className="relative overflow-hidden rounded-3xl border border-white/15 bg-black shadow-[0_14px_40px_#000a]">
        <video ref={video} playsInline muted className="h-[44dvh] w-full object-contain" />
        <div aria-hidden className="pointer-events-none absolute inset-[12%] rounded-2xl border-2 border-dashed border-white/50" />
        <p className="absolute inset-x-3 top-3 rounded-xl bg-black/70 px-3 py-2 text-center font-semibold">
          {state === "starting" ? t("scan.starting") : state === "busy" ? t("scan.hold") : t("scan.aim", { d: getSettings().targetM })}
        </p>
        <AnimatePresence>
          {flash > 0 && <motion.div key={flash} className="absolute inset-0 bg-white" initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 0.5 }} />}
        </AnimatePresence>
      </div>
      <GlowButton className="mt-4 w-full" disabled={disabled || state !== "ready"} onClick={capture}><Aperture />{t("scan.capture")}</GlowButton>
    </div>
  );
}
