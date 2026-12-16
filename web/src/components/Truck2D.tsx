/** Flat truck rear used while 3D loads and where WebGL is missing. `glow` is 0 to 1. */
export function Truck2D({ glow = 0.9, className = "" }: { glow?: number; className?: string }) {
  const tape = { stroke: "#ff2a2a", strokeWidth: 5, fill: "none", opacity: 0.1 + glow * 0.9 };
  return (
    <svg viewBox="0 0 200 190" className={className} aria-hidden style={{ filter: glow > 0.05 ? `drop-shadow(0 0 ${glow * 10}px #ff5a5a)` : undefined }}>
      <rect x="40" y="18" width="120" height="122" rx="3" fill="#1b2744" />
      <path d="M100 26v106M91 32v94M109 32v94" stroke="#0b1120" strokeWidth="3" />
      <rect x="46" y="142" width="108" height="12" fill="#2a3550" />
      <rect x="48" y="152" width="24" height="26" rx="4" fill="#070a12" />
      <rect x="128" y="152" width="24" height="26" rx="4" fill="#070a12" />
      <rect x="84" y="144" width="32" height="8" fill="#b7a23c" />
      <rect x="43" y="21" width="114" height="116" {...tape} />
      <rect x="43" y="21" width="114" height="116" {...tape} stroke="#fff" strokeDasharray="11.5 11.5" />
    </svg>
  );
}
