import { motion, useReducedMotion } from "framer-motion";
import { CircleAlert, CircleCheck, ExternalLink, FileDown, LoaderCircle, Moon, Save, ScanLine, TriangleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { CountUp } from "../components/CountUp";
import { FlipBadge } from "../components/FlipBadge";
import { ProgressRing } from "../components/ProgressRing";
import { confettiBurst } from "../lib/celebrate";
import { HeatmapCompare } from "../components/HeatmapCompare";
import { Card, errorText, GlowButton, HEX, LoadError, Page, rise, Skeletons, stagger, toast, TONE } from "../components/ui";
import { reasonText, t, useLang } from "../i18n";
import { api, downloadPdf, useLoad, verifyLink, type ApiError, type RecordDetail } from "../lib/api";
import { vibrateFor } from "../lib/feedback";
import { isDemo } from "../lib/flow";

const CONF_TONE = { HIGH: "green", MEDIUM: "amber", LOW: "red" } as const;
const GOOD_REASONS = new Set(["ri_ok"]);

function View({ rec, fresh }: { rec: RecordDetail; fresh: boolean }) {
  const nav = useNavigate();
  const still = useReducedMotion();
  const [saving, setSaving] = useState(false);
  const r = rec.result;
  const tone = TONE[rec.verdict];
  const c = HEX[tone];

  useEffect(() => {
    if (fresh) vibrateFor(rec.verdict);
    if (rec.verdict === "PASS") {
      const id = setTimeout(() => void confettiBurst(), 450);
      return () => clearTimeout(id);
    }
  }, [fresh, rec.verdict]);
  const fail = rec.verdict === "FAIL";

  const pdf = async () => {
    setSaving(true);
    await downloadPdf(rec.id, rec.plate).catch((e) => toast(errorText(e as ApiError), "red"));
    setSaving(false);
  };

  return (
    <motion.div className="space-y-5" variants={stagger} initial="hidden" animate="show">
      <motion.section
        className="glass px-5 pb-6 pt-8 text-center" variants={rise} style={{ "--glow": c + "44" } as never}
        animate={still ? undefined : { boxShadow: [`0 14px 34px #0008, 0 0 20px ${c}33`, `0 14px 34px #0008, 0 0 ${fail ? 90 : 64}px ${c}${fail ? "aa" : "77"}`, `0 14px 34px #0008, 0 0 20px ${c}33`], opacity: 1, y: 0, x: fail ? [0, -14, 12, -10, 8, -5, 3, 0] : 0 }}
        transition={{ boxShadow: { duration: fail ? 1.2 : 2.6, repeat: Infinity }, x: { delay: 0.55, duration: 0.6 }, default: { duration: 0.3 } }}
      >
        <motion.p
          className="mx-auto w-fit rounded-2xl border-[5px] px-6 pb-1 pt-2 text-5xl font-black uppercase tracking-wider"
          style={{ color: c, borderColor: c, textShadow: `0 0 26px ${c}99` }}
          initial={still ? false : { scale: 3.2, opacity: 0, rotate: -22 }} animate={{ scale: 1, opacity: 1, rotate: -5 }}
          transition={{ type: "spring", stiffness: 380, damping: 17, delay: 0.15 }}
        >
          {t(`v.${rec.verdict}`)}
        </motion.p>
        {r.ri_tape === null || r.visibility_m === null ? (
          <p className="mt-7 text-xl text-slate-300">{t("res.noTape")}</p>
        ) : (
          <div className="mt-7 grid grid-cols-2 divide-x divide-white/15">
            <div className="px-2">
              <ProgressRing value={r.ri_tape} color={c}><p className="text-4xl font-black"><CountUp to={r.ri_tape * 100} />%</p></ProgressRing>
              <p className="mt-2 leading-snug text-slate-300">{t("res.ri")}</p>
            </div>
            <div className="flex flex-col justify-center px-2">
              <p className="grad-text whitespace-nowrap text-5xl font-black"><CountUp to={r.visibility_m} format={(v) => t("res.metres", { m: Math.round(v) })} /></p>
              <p className="mt-1 leading-snug text-slate-300">{t("res.visible")} ({t("common.indicative")})</p>
            </div>
          </div>
        )}
        {rec.confidence && (
          <p className="mx-auto mt-6 w-fit rounded-full border px-4 py-1.5 font-bold" style={{ color: HEX[CONF_TONE[rec.confidence]], borderColor: HEX[CONF_TONE[rec.confidence]] + "88" }}>
            {t("res.confidence")}: {t(`conf.${rec.confidence}`)}
          </p>
        )}
      </motion.section>

      {r.counterfeit && (
        <motion.div role="alert" variants={rise} className="flex gap-4 rounded-3xl border-2 border-neon bg-neon/15 p-5 shadow-[0_0_34px_#ff3b3b55]">
          <motion.span animate={still ? undefined : { scale: [1, 1.2, 1] }} transition={{ duration: 1.1, repeat: Infinity }}><TriangleAlert size={38} color={HEX.red} /></motion.span>
          <div><h2 className="text-xl font-extrabold">{t("res.fakeT")}</h2><p className="mt-1 text-slate-200">{t("res.fakeD")}</p></div>
        </motion.div>
      )}

      <motion.section variants={rise} initial="hidden" whileInView="show" viewport={{ once: true, amount: 0.15 }}>
        <h2 className="mb-3 text-xl font-bold">{t("res.why")}</h2>
        <ul className="flex flex-wrap gap-2">
          {r.reasons.map((x, i) => {
            const good = GOOD_REASONS.has(x.code);
            const k = HEX[good ? "green" : rec.verdict === "MARGINAL" ? "amber" : "red"];
            return (
              <motion.li key={x.code} initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.6 + i * 0.12, type: "spring" }} className="flex min-h-11 items-center gap-2 rounded-full border px-4 py-2 font-semibold" style={{ borderColor: k + "88", background: k + "1f" }}>
                {good ? <CircleCheck size={20} color={k} /> : <CircleAlert size={20} color={k} />}{reasonText(x)}
              </motion.li>
            );
          })}
        </ul>
        {r.coverage && r.ri_p10 !== null && (
          <dl className="mt-4 grid grid-cols-3 gap-3 text-center">
            {([["res.worst", `${Math.round(r.ri_p10 * 100)}%`], ["res.length", `${r.coverage.length_m.toFixed(2)} m`], ["res.gaps", r.coverage.gaps.length]] as const).map(([k, v]) => (
              <div key={k} className="glass flex flex-col-reverse justify-end p-3"><dt className="text-sm leading-tight text-slate-300">{t(k)}</dt><dd className="text-2xl font-extrabold">{v}</dd></div>
            ))}
          </dl>
        )}
      </motion.section>

      <motion.section variants={rise} initial="hidden" whileInView="show" viewport={{ once: true, amount: 0.15 }}>
        <h2 className="text-xl font-bold">{t("res.map")}</h2>
        <p className="mb-3 text-slate-400">{t("res.mapHint")}</p>
        <HeatmapCompare record={rec} />
      </motion.section>

      <motion.div variants={rise} initial="hidden" whileInView="show" viewport={{ once: true, amount: 0.15 }}><FlipBadge record={rec} /></motion.div>

      <motion.div variants={rise} initial="hidden" whileInView="show" viewport={{ once: true, amount: 0.15 }} className="grid grid-cols-2 gap-3">
        {fresh && <GlowButton tone="green" className="col-span-2" onClick={() => (toast(t("res.saved")), nav("/records"))}><Save />{t("res.save")}</GlowButton>}
        {r.visibility_m !== null && <GlowButton tone="blue" className="col-span-2" onClick={() => nav(`/night/${rec.id}`)}><Moon />{t("res.night")}</GlowButton>}
        <GlowButton ghost className="!px-3" onClick={pdf} disabled={saving}>{saving ? <LoaderCircle className="animate-spin" /> : <FileDown />}{t("res.pdf")}</GlowButton>
        <GlowButton ghost className="!px-3" onClick={() => nav("/scan")}><ScanLine />{t("res.again")}</GlowButton>
        <a href={verifyLink(rec.id)} target="_blank" rel="noreferrer" className="btn-ghost col-span-2"><ExternalLink />{t("res.verifyOpen")}</a>
      </motion.div>
      <p className="text-center text-slate-400">{t("res.note")}</p>
    </motion.div>
  );
}

export default function Result() {
  useLang();
  const id = useParams().id!;
  const fresh = !!(useLocation().state as { fresh?: boolean } | null)?.fresh;
  const { data, error, reload } = useLoad(() => api.record(id), [id]);
  if (error) return <Page back title={t("rec.title")}><LoadError error={error} retry={reload} /></Page>;
  if (!data) return <Page><Skeletons /></Page>;
  return (
    <Page back title={data.plate} action={isDemo(data.plate) && <Card className="!rounded-full px-3 py-1 font-bold">{t("common.demo")}</Card>}>
      <View rec={data} fresh={fresh} />
    </Page>
  );
}
