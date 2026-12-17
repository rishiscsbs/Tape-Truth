/** Small editorial pieces around the hero: star mark, rotating text badge, live coordinates. */
import { useEffect, useId, useState } from "react";
import { t } from "../../i18n";
import { getSettings } from "../../lib/settings";

/** Four-point star, drawn rather than typed so it renders the same everywhere. */
export function Star({ size = 14, className = "" }: { size?: number; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" width={size} height={size} className={className}>
      <path d="M12 0c.6 6.6 4.4 10.8 12 12-7.6 1.2-11.4 5.4-12 12-.6-6.6-4.4-10.8-12-12C7.6 10.8 11.4 6.6 12 0Z" fill="currentColor" />
    </svg>
  );
}

/** Circular text that turns slowly, with a star at its centre. */
export function Badge({ text, size = 104 }: { text: string; size?: number }) {
  const id = useId().replace(/:/g, "");
  return (
    <div aria-hidden className="relative" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className="badge-spin absolute inset-0 h-full w-full">
        <defs><path id={id} d="M50 50m-38 0a38 38 0 1 1 76 0a38 38 0 1 1-76 0" /></defs>
        <text className="font-mono uppercase" style={{ fontSize: 7.4, letterSpacing: "0.18em" }} fill="currentColor">
          <textPath href={`#${id}`}>{text.repeat(2)}</textPath>
        </text>
      </svg>
      <Star size={16} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" />
    </div>
  );
}

const fmt = (v: number, pos: string, neg: string) => `${Math.abs(v).toFixed(4)}° ${v >= 0 ? pos : neg}`;

/** The phone's real position when location is on in Settings; otherwise says it is off. */
export function Coords({ className = "" }: { className?: string }) {
  const [pos, setPos] = useState<[number, number] | null>(null);
  useEffect(() => {
    if (!getSettings().gps) return;
    navigator.geolocation?.getCurrentPosition((p) => setPos([p.coords.latitude, p.coords.longitude]), () => undefined, { maximumAge: 600_000 });
  }, []);
  return (
    <p className={`font-mono text-xs uppercase leading-5 tracking-[0.14em] tabular-nums ${className}`}>
      {pos ? <>{fmt(pos[0], "N", "S")}<br />{fmt(pos[1], "E", "W")}</> : t("hero.locOff")}
    </p>
  );
}
