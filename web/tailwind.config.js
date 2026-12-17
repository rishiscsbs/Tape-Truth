/** @type {import("tailwindcss").Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Ink ramp: a highway at night. Surfaces stay neutral; colour lives in verdicts and the night scenes.
        night: { 950: "#07080d", 900: "#0b0d14", 800: "#11141c", 700: "#1a1e28", 600: "#232836" },
        fg: { DEFAULT: "#eef0f5", 2: "#a3a9b8", 3: "#7a8296" },
        accent: "#6ea8ff",
        // Verdict colours, toned to sit inside the ramp
        neon: "#e5484d",
        amber: "#e0a13a",
        go: "#4cc38a",
      },
      // Overpass descends from US highway sign lettering; Tamil / Hindi fall back to system fonts.
      fontFamily: { sans: ['"Overpass Variable"', "system-ui", "sans-serif"] },
    },
  },
};
