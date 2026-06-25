import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Brand: deep "steel/navy" + a confident accent. Trustworthy, logistics-grade.
        brand: {
          50: "#eef4fb",
          100: "#d6e4f5",
          200: "#aecaeb",
          300: "#7ea8dd",
          400: "#4f84cb",
          500: "#2f66b3",
          600: "#234f8f",
          700: "#1d3f72",
          800: "#1a345d",
          900: "#152844",
          950: "#0d1929",
        },
        // Triage states (also used as semantic status colors throughout the app).
        accept: {
          50: "#ecfdf3",
          100: "#d1fadf",
          500: "#16a34a",
          600: "#15803d",
          700: "#166534",
        },
        counter: {
          50: "#fffbeb",
          100: "#fef3c7",
          500: "#d97706",
          600: "#b45309",
          700: "#92400e",
        },
        decline: {
          50: "#fef2f2",
          100: "#fee2e2",
          500: "#dc2626",
          600: "#b91c1c",
          700: "#991b1b",
        },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
