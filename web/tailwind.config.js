/** @type {import("tailwindcss").Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        night: { 950: "#05070f", 900: "#0a0f1e", 800: "#121a30" },
        neon: "#ff3b3b",
        amber: "#ffb020",
        go: "#22e58b",
      },
      // Overpass descends from US highway sign lettering; Tamil / Hindi fall back to system fonts.
      fontFamily: { sans: ['"Overpass Variable"', "system-ui", "sans-serif"] },
    },
  },
};
