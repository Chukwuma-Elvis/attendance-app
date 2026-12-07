import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "-apple-system", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      colors: {
        canvas: "#F8FAFC",
        surface: "#FFFFFF",
        ink: {
          DEFAULT: "#0F172A",
          muted: "#475569",
          subtle: "#64748B",
        },
        line: {
          DEFAULT: "#E2E8F0",
          strong: "#CBD5E1",
        },
        brand: {
          DEFAULT: "#0F766E",
          hover: "#115E59",
          active: "#134E4A",
          soft: "#F0FDFA",
          border: "#99F6E4",
        },
        signal: {
          ok: "#10B981",
          okText: "#047857",
          warn: "#B45309",
          danger: "#B91C1C",
        },
      },
    },
  },
  plugins: [],
};
export default config;
