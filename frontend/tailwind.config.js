/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        noc: {
          bg: "#f2f4f8",
          surface: "#ffffff",
          card: "#ffffff",
          hover: "#eef1f6",
          border: "#e3e7f0",
          borderLight: "#edf0f6",
          tonal: "#cfd7e8",
          pill: "#ffffff",
          cyan: "#2574db",
          emerald: "#0e9f77",
          amber: "#c97a12",
          rose: "#d9385a",
          violet: "#6b5ce7",
        }
      },
      fontFamily: {
        mono: ['"JetBrains Mono"', '"Cascadia Code"', 'Consolas', 'ui-monospace', 'monospace'],
        sans: ['Inter', '"Segoe UI Variable"', '"Segoe UI"', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
      }
    },
  },
  plugins: [],
}
