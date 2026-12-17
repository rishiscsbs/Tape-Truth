import { useReducedMotion } from "framer-motion";
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { getLang, t } from "../i18n";
import { HEX, TONE } from "./ui";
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
  const tick = { fill: "#cbd5e1", fontSize: 13 };
  return (
    <div className="h-72" role="img" aria-label={`${t("fleet.chart")}: ${data.map((d) => `${day(d.time)} ${d.ri}%`).join(", ")}`}>
      <ResponsiveContainer>
        <AreaChart data={data} margin={{ top: 14, right: 16, left: -8, bottom: 0 }} accessibilityLayer={false}>
          <defs><linearGradient id="ri" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={HEX.blue} stopOpacity={0.45} /><stop offset="1" stopColor={HEX.blue} stopOpacity={0} /></linearGradient></defs>
          <CartesianGrid stroke="#ffffff14" vertical={false} />
          <XAxis dataKey="time" type="number" scale="time" domain={["dataMin", "dataMax"]} padding={{ left: 14, right: 14 }} tickFormatter={day} tick={tick} tickLine={false} axisLine={false} minTickGap={30} />
          <YAxis unit="%" domain={[0, (m: number) => Math.max(100, m)]} tick={tick} tickLine={false} axisLine={false} width={56} />
          <Tooltip
            cursor={{ stroke: "#ffffff55" }}
            content={({ active, payload }) => {
              const d = active ? (payload?.[0]?.payload as Point | undefined) : undefined;
              return d ? <div className="rounded-xl border border-[var(--line-strong)] bg-night-800 px-3 py-2 font-semibold"><p className="text-fg-2">{day(d.time)}</p><p>{d.ri}% · {t(`v.${d.verdict}`)}</p></div> : null;
            }}
          />
          {limit && <ReferenceLine y={limit.pass} stroke={HEX.green} strokeDasharray="5 5" label={{ value: t("fleet.pass"), fill: HEX.green, position: "insideBottomRight", fontSize: 13 }} />}
          {limit && <ReferenceLine y={limit.fail} stroke={HEX.red} strokeDasharray="5 5" label={{ value: t("fleet.fail"), fill: HEX.red, position: "insideBottomRight", fontSize: 13 }} />}
          <Area
            dataKey="ri" stroke={HEX.blue} strokeWidth={3} fill="none" isAnimationActive={!still} animationDuration={1300}
            dot={({ cx, cy, payload, index }) => <circle key={index} cx={cx} cy={cy} r={7} fill={HEX[TONE[(payload as Point).verdict]]} stroke="#0a0f1e" strokeWidth={2} />}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
