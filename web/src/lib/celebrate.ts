/** Confetti burst in the brand colours (lazy-loaded). */
export async function confettiBurst() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const { default: confetti } = await import("canvas-confetti");
  const colors = ["#7c3aed", "#ec4899", "#f97316", "#06b6d4", "#84cc16", "#22e58b"];
  const base = { colors, disableForReducedMotion: true, zIndex: 95, ticks: 220 };
  confetti({ ...base, particleCount: 90, spread: 75, startVelocity: 48, origin: { y: 0.35 } });
  setTimeout(() => {
    confetti({ ...base, particleCount: 50, angle: 60, spread: 60, origin: { x: 0, y: 0.6 } });
    confetti({ ...base, particleCount: 50, angle: 120, spread: 60, origin: { x: 1, y: 0.6 } });
  }, 220);
}
