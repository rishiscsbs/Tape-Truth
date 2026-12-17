/**
 * The world every screen sits in: a dusty-blue sky with painted clouds at the edges,
 * then a warm film grade, grain and a soft vignette laid over everything.
 * Clouds are SVG shapes roughened by turbulence so the edges read as brushwork, not vectors.
 */
import { useId } from "react";

type Blob = [cx: number, cy: number, rx: number, ry: number];

// Cloud silhouettes in a 600x300 box: a flat-ish base, billows on top.
const SHAPES: Blob[][] = [
  [[300, 205, 250, 55], [190, 165, 110, 80], [320, 130, 130, 100], [450, 170, 100, 70], [250, 110, 70, 60]],
  [[300, 210, 270, 45], [160, 175, 100, 60], [290, 145, 120, 85], [420, 160, 120, 75], [370, 105, 70, 55]],
  [[300, 200, 230, 50], [220, 150, 120, 85], [370, 140, 110, 90], [300, 95, 80, 60]],
];

function Cloud({ shape, seed, className, flip }: { shape: number; seed: number; className: string; flip?: boolean }) {
  const id = useId().replace(/:/g, "");
  const blobs = SHAPES[shape];
  return (
    <svg viewBox="0 0 600 300" aria-hidden className={`absolute ${className}`} style={flip ? { transform: "scaleX(-1)" } : undefined}>
      <defs>
        <filter id={`p${id}`} x="-20%" y="-30%" width="140%" height="160%">
          <feTurbulence type="fractalNoise" baseFrequency="0.013" numOctaves={4} seed={seed} />
          <feDisplacementMap in="SourceGraphic" scale={70} xChannelSelector="R" yChannelSelector="G" />
          <feGaussianBlur stdDeviation={5} />
        </filter>
        <filter id={`s${id}`} x="-20%" y="-30%" width="140%" height="160%">
          <feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves={3} seed={seed + 7} />
          <feDisplacementMap in="SourceGraphic" scale={50} xChannelSelector="R" yChannelSelector="G" />
          <feGaussianBlur stdDeviation={9} />
        </filter>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fffaf1" />
          <stop offset="0.55" stopColor="#eef0ee" />
          <stop offset="1" stopColor="#a9b9c5" />
        </linearGradient>
      </defs>
      {/* body with soft underside, then a warm highlight on the billow tops */}
      <g filter={`url(#p${id})`} fill={`url(#g${id})`}>
        {blobs.map(([cx, cy, rx, ry], i) => <ellipse key={i} cx={cx} cy={cy} rx={rx} ry={ry} />)}
      </g>
      <g filter={`url(#s${id})`} fill="#fff6e8" opacity={0.7}>
        {blobs.slice(1).map(([cx, cy, rx, ry], i) => <ellipse key={i} cx={cx - rx * 0.12} cy={cy - ry * 0.35} rx={rx * 0.6} ry={ry * 0.45} />)}
      </g>
    </svg>
  );
}

/** Painted clouds, kept to the edges so the centre stays calm for content. */
export function Sky() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="sky-far absolute inset-0">
        <Cloud shape={1} seed={3} className="-left-[12%] top-[2%] w-[70vw] opacity-70 lg:w-[38vw]" />
        <Cloud shape={2} seed={11} className="-right-[14%] top-[34%] w-[60vw] opacity-60 lg:w-[30vw]" flip />
      </div>
      <div className="sky-near absolute inset-0">
        <Cloud shape={0} seed={5} className="-right-[22%] -top-[4%] w-[95vw] lg:-right-[8%] lg:w-[44vw]" />
        <Cloud shape={2} seed={19} className="-bottom-[6%] -left-[24%] w-[100vw] lg:-left-[10%] lg:w-[46vw]" />
        <Cloud shape={1} seed={23} className="-bottom-[10%] -right-[20%] w-[80vw] opacity-90 lg:w-[36vw]" flip />
      </div>
    </div>
  );
}

/** Film grade over everything: warm highlights, grain, vignette. Never catches pointer events. */
export function Grade() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[80]">
      <div className="absolute inset-0 grade-warm" />
      <div className="absolute inset-0 grade-grain" />
      <div className="absolute inset-0 grade-vignette" />
    </div>
  );
}
