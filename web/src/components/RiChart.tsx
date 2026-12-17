import { useReducedMotion } from "framer-motion";
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { getLang, t } from "../i18n";
import { HEX, TONE, TONE_INK } from "./ui";
import type { RecordDetail } from "../lib/api";

interface Point {
  time: number;
  ri: number;
  verdict: RecordDetail["verdict"];
}

/** Pass / fail levels the server used, when a scan's reasons report them. */
function thresholds(records: RecordDetail[]) {
  const p = records.flatMap((r) => r.result.reasons).findLast((x) => typeof x.params.t_pass === "number")?.params;
  return p ? { pass: Number(p.t_pass) * 100, fail: Number(p.t_fail) * 100 } : null;
}

const day = (v: number) => new Date(v).toLocaleDateString(`${getLang()}-IN`, { day: "numeric", month: "short" });

export default function RiChart({ records }: { records: RecordDetail[] }) {
  const still = useReducedMotion();
  const data: Point[] = records.filter((r) => r.result.ri_tape !== null).map((r) => ({ time: +new Date(r.captured_at), ri: Math.round(r.result.ri_tape! * 100), verdict: r.verdict }));
  const limit = thresholds(records);
  const tick = { fill: "#555b61", fontSize: 12 };
  return (
    <div className="h-72" role="img" aria-label={`${t("fleet.chart")}: ${data.map((d) => `${day(d.time)} ${d.ri}%`).join(", ")}`}>
      <ResponsiveContainer>
        <AreaChart data={data} margin={{ top: 14, right: 16, left: -8, bottom: 0 }} accessibilityLayer={false}>
                    <CartesianGrid stroke="#1c1c1c14" vertical={false} />
          <XAxis dataKey="time" type="number" scale="time" domain={["dataMin", "dataMax"]} padding={{ left: 14, right: 14 }} tickFormatter={day} tick={tick} tickLine={false} axisLine={false} minTickGap={30} />
          <YAxis unit="%" domain={[0, (m: number) => Math.max(100, m)]} tick={tick} tickLine={false} axisLine={false} width={56} />
          <Tooltip
            cursor={{ stroke: "#1c1c1c33" }}
            content={({ active, payload }) => {
              const d = active ? (payload?.[0]?.payload as Point | undefined) : undefined;
              return d ? <div className="rounded-lg border border-[var(--line-strong)] bg-night-700 px-3 py-2"><p className="text-fg-2">{day(d.time)}</p><p>{d.ri}% · {t(`v.${d.verdict}`)}</p></div> : null;
            }}
          />
          {limit && <ReferenceLine y={limit.pass} stroke={HEX.green} strokeDasharray="4 4" strokeOpacity={0.6} label={{ value: t("fleet.pass"), fill: TONE_INK.green, position: "insideBottomRight", fontSize: 12 }} />}
          {limit && <ReferenceLine y={limit.fail} stroke={HEX.red} strokeDasharray="4 4" strokeOpacity={0.6} label={{ value: t("fleet.fail"), fill: TONE_INK.red, position: "insideBottomRight", fontSize: 12 }} />}
          <Area
            dataKey="ri" stroke={HEX.blue} strokeWidth={2} fill="none" isAnimationActive={!still} animationDuration={1300}
            dot={({ cx, cy, payload, index }) => <circle key={index} cx={cx} cy={cy} r={5} fill={HEX[TONE[(payload as Point).verdict]]} stroke="#f4f1ec" strokeWidth={2} />}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
