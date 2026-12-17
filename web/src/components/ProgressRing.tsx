/** Animated ring that fills to `value` (0..1). */
import { motion, useReducedMotion } from "framer-motion";
import { useId, type ReactNode } from "react";

export function ProgressRing({ value, color, size = 132, children }: { value: number; color: string; size?: number; children?: ReactNode }) {
  const still = useReducedMotion();
  const id = useId();
  const v = Math.max(0, Math.min(1, value));
  return (
    <div className="relative mx-auto grid place-items-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#7c3aed" />
            <stop offset="1" stopColor={color} />
          </linearGradient>
        </defs>
        <circle cx="50" cy="50" r="44" fill="none" stroke="#ffffff1a" strokeWidth="8" />
        <motion.circle
          cx="50" cy="50" r="44" fill="none" stroke={`url(#${CSS.escape(id)})`} strokeWidth="8" strokeLinecap="round"
          style={{ filter: `drop-shadow(0 0 6px ${color})` }}
          initial={{ pathLength: still ? v : 0 }} animate={{ pathLength: v }} transition={{ duration: 1.4, delay: 0.35, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <div className="relative text-center">{children}</div>
    </div>
  );
}
