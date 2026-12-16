import { animate, useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";

export function CountUp({ to, format = (v) => String(Math.round(v)) }: { to: number; format?: (v: number) => string }) {
  const still = useReducedMotion();
  const [v, setV] = useState(still ? to : 0);
  useEffect(() => {
    if (still) return setV(to);
    const c = animate(0, to, { duration: 1.3, delay: 0.35, ease: "easeOut", onUpdate: setV });
    return () => c.stop();
  }, [to, still]);
  return <span className="tabular-nums">{format(v)}</span>;
}
