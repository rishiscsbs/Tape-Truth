/** @type {import("tailwindcss").Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Ink on a dusty-blue sky, cream cards, one burnt-orange action.
        ink: { DEFAULT: "#1c1c1c", 2: "#2e3439", 3: "#41474d" },
        cream: { DEFAULT: "#f4f1ec", 2: "#ebe6dd", 3: "#e1dacd" },
        accent: "#e0603a",
        // Legacy role names used across the operate screens, mapped onto the same world.
        night: { 950: "#1c1c1c", 900: "#f4f1ec", 800: "#f4f1ec", 700: "#ebe6dd", 600: "#e1dacd" },
        fg: { DEFAULT: "#1c1c1c", 2: "#2e3439", 3: "#41474d" },
        neon: "#a33f2c",
        amber: "#b5832b",
        ochre: "#7a5714",
        go: "#6f8f6a",
      },
      fontFamily: {
        sans: ['"Inter Variable"', "Inter", "system-ui", "sans-serif"],
        display: ['"Instrument Serif"', "Georgia", "serif"],
        mono: ['"JetBrains Mono Variable"', "ui-monospace", "monospace"],
      },
    },
  },
};
