/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'ink-blue': '#1F3A5F',      // primary - dark text/backgrounds
        'royal-blue': '#4169E1',    // secondary - light backgrounds
        'teal-accent': '#00C2A8',   // accent - buttons, CTAs, AI highlights
        'slate-muted': '#5F6D7D',   // secondary text
        'coral': '#FF7A59',         // urgent tags only
        'amber': '#FFC700',         // hot/urgent tags only
      }
    },
  },
  plugins: [],
}