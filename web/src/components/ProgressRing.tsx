/** Animated ring that fills to `value` (0..1). */
import { motion, useReducedMotion } from "framer-motion";
import type { ReactNode } from "react";

export function ProgressRing({ value, color, size = 132, children }: { value: number; color: string; size?: number; children?: ReactNode }) {
  const still = useReducedMotion();
  const v = Math.max(0, Math.min(1, value));
  return (
    <div className="relative mx-auto grid place-items-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx="50" cy="50" r="44" fill="none" stroke="#1c1c1c1a" strokeWidth="8" />
        <motion.circle
          cx="50" cy="50" r="44" fill="none" stroke={color} strokeWidth="8" strokeLinecap="round"
          initial={{ pathLength: still ? v : 0 }} animate={{ pathLength: v }} transition={{ duration: 1.4, delay: 0.35, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <div className="relative text-center">{children}</div>
    </div>
  );
}
