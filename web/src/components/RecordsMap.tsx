import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { formatDate, t } from "../i18n";
import type { RecordSummary } from "../lib/api";
import { HEX, TONE } from "./ui";

export default function RecordsMap({ records }: { records: RecordSummary[] }) {
  const el = useRef<HTMLDivElement>(null);
  const nav = useNavigate();
  useEffect(() => {
    const map = L.map(el.current!);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "&copy; OpenStreetMap" }).addTo(map);
    const points = records.map((r) => {
      const at: L.LatLngTuple = [r.lat!, r.lon!];
      const c = HEX[TONE[r.verdict]];
      const label = document.createElement("span");
      label.textContent = `${r.plate} · ${t(`v.${r.verdict}`)} · ${formatDate(r.captured_at)}`;
      L.circleMarker(at, { radius: 12, color: "#fff", weight: 2, fillColor: c, fillOpacity: 0.95 }).bindTooltip(label).on("click", () => nav(`/result/${r.id}`)).addTo(map);
      return at;
    });
    map.fitBounds(L.latLngBounds(points), { padding: [40, 40], maxZoom: 14 });
    return () => void map.remove();
  }, [records, nav]);
  return <div ref={el} className="dark-map relative z-0 h-[60dvh] overflow-hidden rounded-3xl border border-[var(--line)]" />;
}
