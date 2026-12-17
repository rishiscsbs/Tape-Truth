/** @type {import("tailwindcss").Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        night: { 950: "#0b0418", 900: "#140a2a", 800: "#1d1038" },
        neon: "#ff3b6b",
        amber: "#ffb020",
        go: "#22e58b",
        violet: { DEFAULT: "#7c3aed" },
        hot: "#ec4899",
        blaze: "#f97316",
        aqua: "#06b6d4",
        lime: { DEFAULT: "#84cc16" },
      },
      // Overpass descends from US highway sign lettering; Tamil / Hindi fall back to system fonts.
      fontFamily: { sans: ['"Overpass Variable"', "system-ui", "sans-serif"] },
    },
  },
};
