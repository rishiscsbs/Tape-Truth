import { motion } from "framer-motion";
import { RotateCw, ShieldAlert, ShieldCheck } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";
import { formatDate, t } from "../i18n";
import { verifyLink, type RecordDetail } from "../lib/api";
import { HEX, TONE } from "./ui";

/** Inspection badge: verdict on the front, verification QR on the back. */
export function FlipBadge({ record }: { record: RecordDetail }) {
  const [back, setBack] = useState(false);
  const c = HEX[TONE[record.verdict]];
  const ok = record.integrity.valid;
  const face = "absolute inset-0 flex flex-col items-center justify-center rounded-3xl border-2 p-4 text-center [backface-visibility:hidden]";
  const style = { borderColor: c, background: `linear-gradient(150deg, ${c}40, #0a0f1e 55%)`, boxShadow: `0 16px 40px #000a, 0 0 34px ${c}55` };
  return (
    <button onClick={() => setBack(!back)} aria-label={t("res.flip")} className="block h-80 w-full [perspective:1100px]">
      <motion.div className="relative h-full w-full [transform-style:preserve-3d]" animate={{ rotateY: back ? 180 : 0 }} transition={{ type: "spring", stiffness: 110, damping: 15 }}>
        <div className={face} style={style} aria-hidden={back}>
          {ok ? <ShieldCheck size={64} color={c} /> : <ShieldAlert size={64} color={HEX.red} />}
          <p className="mt-3 text-3xl font-extrabold tracking-widest">{record.plate}</p>
          <p className="mt-1 text-2xl font-extrabold" style={{ color: c }}>{t(`v.${record.verdict}`)}</p>
          <p className="mt-2 text-slate-300">{formatDate(record.captured_at)}</p>
          <p className="mt-1 font-bold" style={{ color: ok ? HEX.green : HEX.red }}>{t(ok ? "res.sigOk" : "res.sigBad")}</p>
          <p className="mt-3 flex items-center gap-2 text-sm text-slate-300"><RotateCw size={16} />{t("res.flip")}</p>
        </div>
        <div className={face} style={{ ...style, transform: "rotateY(180deg)" }} aria-hidden={!back}>
          <div className="rounded-2xl bg-white p-3"><QRCodeSVG value={verifyLink(record.id)} size={190} title={t("res.qr")} /></div>
          <p className="mt-4 text-lg font-bold">{t("res.qr")}</p>
        </div>
      </motion.div>
    </button>
  );
}
