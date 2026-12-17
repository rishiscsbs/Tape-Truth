/** Motion primitives: bottom sheet, shared-layout expanding card. */
import { AnimatePresence, motion, useDragControls, type PanInfo } from "framer-motion";
import { X } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { t } from "../i18n";

const SPRING = { type: "spring", stiffness: 380, damping: 34 } as const;

/** Bottom sheet: slides up, drag the handle (or the sheet) down to close. Render inside <AnimatePresence>. */
export function Sheet({ onClose, label, children }: { onClose: () => void; label: string; children: ReactNode }) {
  const drag = useDragControls();
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && closeRef.current();
    addEventListener("keydown", esc);
    document.documentElement.style.overflow = "hidden";
    return () => {
      removeEventListener("keydown", esc);
      document.documentElement.style.overflow = "";
    };
  }, []);
  const end = (_: unknown, i: PanInfo) => (i.offset.y > 120 || i.velocity.y > 600) && onClose();
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center" data-noswipe>
      <motion.div className="absolute inset-0 bg-[#0b0418]/70 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
      <motion.div
        role="dialog" aria-modal="true" aria-label={label}
        className="glass relative max-h-[92dvh] w-full max-w-xl overflow-y-auto !rounded-b-none bg-night-900/95 px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-4"
        initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={SPRING}
        drag="y" dragListener={false} dragControls={drag} dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0.05, bottom: 0.9 }} onDragEnd={end}
      >
        <div className="-mx-5 -mt-4 flex cursor-grab touch-none justify-center pb-4 pt-4 active:cursor-grabbing" onPointerDown={(e) => drag.start(e)}>
          <span className="h-1.5 w-12 rounded-full bg-gradient-to-r from-violet via-hot to-blaze" />
        </div>
        {children}
      </motion.div>
    </div>,
    document.body,
  );
}

/** A card that grows into a full-screen view with a shared-layout animation. */
export function Expandable({ className = "", children, full }: { className?: string; children: ReactNode; full?: ReactNode }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, [open]);
  return (
    <>
      <motion.div layoutId={id} transition={SPRING} className={`glass cursor-zoom-in ${className}`} onClick={() => setOpen(true)} style={{ visibility: open ? "hidden" : "visible" }}>
        {children}
      </motion.div>
      {createPortal(
        <AnimatePresence>
          {open && (
            <div className="fixed inset-0 z-[60] grid place-items-center p-3" data-noswipe>
              <motion.div className="absolute inset-0 bg-[#0b0418]/80 backdrop-blur" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
              <motion.div layoutId={id} transition={SPRING} className={`glass relative max-h-[94dvh] w-full max-w-3xl overflow-y-auto bg-night-900/90 ${className}`}>
                <button className="icon-btn absolute right-3 top-3 z-10" aria-label={t("common.back")} onClick={() => setOpen(false)}><X /></button>
                {full ?? children}
              </motion.div>
            </div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  );
}
