/** Flat truck rear used while 3D loads and where WebGL is missing. `glow` is 0 to 1; `mono` paints it black and white. */
export function Truck2D({ glow = 0.9, mono, className = "" }: { glow?: number; mono?: boolean; className?: string }) {
  const tape = { stroke: "#e2412f", strokeWidth: 5, fill: "none", opacity: 0.1 + glow * 0.9 };
  const [body, seam, bumper, tyre, plate] = mono ? ["#e6e4df", "#1c1c1c", "#4a4a4a", "#141414", "#cfcfcf"] : ["#1b2744", "#0b1120", "#2a3550", "#070a12", "#b7a23c"];
  return (
    <svg viewBox="0 0 200 190" className={className} aria-hidden style={{ filter: glow > 0.05 ? `drop-shadow(0 0 ${glow * 8}px rgba(226,65,47,${0.25 + glow * 0.4}))` : undefined }}>
      <rect x="40" y="18" width="120" height="122" rx="3" fill={body} stroke={mono ? "#1c1c1c" : "none"} strokeOpacity="0.25" />
      <path d="M100 26v106M91 32v94M109 32v94" stroke={seam} strokeWidth="3" />
      <rect x="46" y="142" width="108" height="12" fill={bumper} />
      <rect x="48" y="152" width="24" height="26" rx="4" fill={tyre} />
      <rect x="128" y="152" width="24" height="26" rx="4" fill={tyre} />
      <rect x="84" y="144" width="32" height="8" fill={plate} />
      <rect x="43" y="21" width="114" height="116" {...tape} />
      <rect x="43" y="21" width="114" height="116" {...tape} stroke="#fff" strokeDasharray="11.5 11.5" />
    </svg>
  );
}
