import { motion } from "framer-motion";
import { RotateCw, ShieldAlert, ShieldCheck } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";
import { formatDate, t } from "../i18n";
import { verifyLink, type RecordDetail } from "../lib/api";
import { HEX, TONE, TONE_INK } from "./ui";

/** Inspection badge: verdict on the front, verification QR on the back. */
export function FlipBadge({ record }: { record: RecordDetail }) {
  const [back, setBack] = useState(false);
  const c = HEX[TONE[record.verdict]];
  const ok = record.integrity.valid;
  const face = "absolute inset-0 flex flex-col items-center justify-center rounded-2xl border-2 p-4 text-center [backface-visibility:hidden]";
  const style = { borderColor: c + "66", background: "#f4f1ec" };
  return (
    <button onClick={() => setBack(!back)} aria-label={t("res.flip")} className="block h-80 w-full [perspective:1100px]">
      <motion.div className="relative h-full w-full [transform-style:preserve-3d]" animate={{ rotateY: back ? 180 : 0 }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}>
        <div className={face} style={style} aria-hidden={back}>
          {ok ? <ShieldCheck className="icon-lg" /> : <ShieldAlert className="icon-lg" />}
          <p className="mt-3 font-mono text-2xl font-medium tracking-wider">{record.plate}</p>
          <p className="mt-1 font-display text-4xl" style={{ color: TONE_INK[TONE[record.verdict]] }}>{t(`v.${record.verdict}`)}</p>
          <p className="mt-2 text-fg-2">{formatDate(record.captured_at)}</p>
          <p className="mt-1 font-medium" style={{ color: ok ? TONE_INK.green : TONE_INK.red }}>{t(ok ? "res.sigOk" : "res.sigBad")}</p>
          <p className="mt-3 flex items-center gap-2 text-sm text-fg-2"><RotateCw />{t("res.flip")}</p>
        </div>
        <div className={face} style={{ ...style, transform: "rotateY(180deg)" }} aria-hidden={!back}>
          <div className="rounded-2xl bg-white p-3"><QRCodeSVG value={verifyLink(record.id)} size={190} title={t("res.qr")} /></div>
          <p className="mt-4 text-lg font-medium">{t("res.qr")}</p>
        </div>
      </motion.div>
    </button>
  );
}
