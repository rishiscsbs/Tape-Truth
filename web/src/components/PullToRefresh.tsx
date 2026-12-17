/** Elastic pull-to-refresh for touch screens: pull down at the top of the page, release to reload. */
import { useDrag } from "@use-gesture/react";
import { animate, motion, useMotionValue, useTransform } from "framer-motion";
import { RefreshCw } from "lucide-react";
import { useState, type ReactNode } from "react";

const TRIGGER = 80;

export function PullToRefresh({ onRefresh, children }: { onRefresh: () => Promise<unknown> | void; children: ReactNode }) {
  const y = useMotionValue(0);
  const [busy, setBusy] = useState(false);
  const rotate = useTransform(y, [0, TRIGGER], [0, 270]);
  const opacity = useTransform(y, [0, TRIGGER * 0.4, TRIGGER], [0, 0.6, 1]);
  const scale = useTransform(y, [0, TRIGGER], [0.5, 1]);

  const bind = useDrag(
    ({ movement: [, my], last, cancel, event }) => {
      if (busy || scrollY > 2 || (event.target as Element).closest?.("[role=dialog],.leaflet-container")) return cancel();
      const pull = Math.max(0, my) ** 0.82; // rubber band
      if (!last) return y.set(pull);
      if (pull >= TRIGGER) {
        navigator.vibrate?.(15);
        setBusy(true);
        animate(y, 60, { type: "spring", stiffness: 300, damping: 25 });
        Promise.resolve(onRefresh()).finally(() => {
          setBusy(false);
          animate(y, 0, { type: "spring", stiffness: 260, damping: 18 });
        });
      } else animate(y, 0, { type: "spring", stiffness: 500, damping: 16 });
    },
    { axis: "y", filterTaps: true, pointer: { touch: true } },
  );

  return (
    <div {...bind()} style={{ touchAction: "pan-y" }} className="relative">
      <motion.div aria-hidden className="pointer-events-none absolute inset-x-0 -top-2 flex justify-center" style={{ opacity, y: useTransform(y, (v) => v * 0.5 - 30) }}>
        <motion.span className="grid h-11 w-11 place-items-center rounded-full bg-gradient-to-br from-violet via-hot to-blaze text-white shadow-[0_0_24px_#ec489988]" style={{ scale }}>
          <motion.span style={{ rotate }} animate={busy ? { rotate: 360 } : undefined} transition={busy ? { repeat: Infinity, duration: 0.8, ease: "linear" } : undefined}><RefreshCw size={22} /></motion.span>
        </motion.span>
      </motion.div>
      <motion.div style={{ y }}>{children}</motion.div>
    </div>
  );
}
