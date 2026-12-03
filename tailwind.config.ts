import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class", '[data-theme="dark"]'],
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        page: "var(--page)",
        surface: "var(--surface)",
        "surface-2": "var(--surface-2)",
        "surface-3": "var(--surface-3)",
        ink: "var(--ink)",
        "ink-2": "var(--ink-2)",
        muted: "var(--muted)",
        brand: "var(--brand)",
        tosca: "var(--tosca)",
        merah: "var(--merah)",
        jingga: "var(--jingga)",
        biru: "var(--biru)",
        good: "var(--good)",
        warn: "var(--warn)",
        serious: "var(--serious)",
        crit: "var(--crit)",
        "txt-good": "var(--txt-good)",
        "txt-bad": "var(--txt-bad)",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "Nunito Sans", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "IBM Plex Mono", "ui-monospace", "monospace"],
      },
      borderRadius: {
        card: "var(--radius)",
        smcard: "var(--radius-sm)",
        ctl: "var(--radius-ctl)",
      },
    },
  },
  plugins: [],
};

export default config;
