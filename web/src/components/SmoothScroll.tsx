/** Lenis smooth scrolling for wheel/trackpad; native on touch and with reduced motion. */
import { useReducedMotion } from "framer-motion";
import Lenis from "lenis";
import { useEffect } from "react";
import { useLocation } from "react-router-dom";

let lenis: Lenis | null = null;

export function SmoothScroll() {
  const still = useReducedMotion();
  const { pathname } = useLocation();
  useEffect(() => {
    if (still) return;
    lenis = new Lenis({ lerp: 0.11, smoothWheel: true, prevent: (n) => !!n.closest?.("[role=dialog],.leaflet-container") });
    let raf = requestAnimationFrame(function loop(t) {
      lenis?.raf(t);
      raf = requestAnimationFrame(loop);
    });
    return () => {
      cancelAnimationFrame(raf);
      lenis?.destroy();
      lenis = null;
    };
  }, [still]);
  useEffect(() => {
    lenis ? lenis.scrollTo(0, { immediate: true }) : scrollTo(0, 0);
  }, [pathname]);
  return null;
}
