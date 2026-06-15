import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
      },
      colors: {
        surface: {
          DEFAULT: "rgba(255,255,255,0.05)",
          hover:   "rgba(255,255,255,0.08)",
          strong:  "rgba(255,255,255,0.10)",
        },
      },
      backgroundImage: {
        "glass":       "linear-gradient(180deg, rgba(255,255,255,0.07) 0%, rgba(255,255,255,0.03) 100%)",
        "glass-hover": "linear-gradient(180deg, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0.06) 100%)",
        "indigo-purple": "linear-gradient(135deg, rgba(99,102,241,0.15), rgba(168,85,247,0.10))",
      },
      boxShadow: {
        "glass": "0 40px 80px rgba(0,0,0,0.6), inset 0 0 0 0.5px rgba(255,255,255,0.05)",
        "glass-hover": "0 40px 80px rgba(0,0,0,0.7), inset 0 0 0 0.5px rgba(255,255,255,0.12)",
        "glow-emerald": "0 0 20px rgba(110,231,183,0.15)",
      },
      borderColor: {
        "glass":       "rgba(255,255,255,0.10)",
        "glass-hover": "rgba(255,255,255,0.22)",
      },
    },
  },
  plugins: [],
};

export default config;
