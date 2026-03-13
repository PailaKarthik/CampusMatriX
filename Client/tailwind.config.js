/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      /* Font Families */
      fontFamily: {
        syne: ["Syne", "sans-serif"],
        "dm-sans": ["DM Sans", "sans-serif"],
        outfit: ["Outfit", "sans-serif"],
      },

      /* Color Tokens - Design System */
      colors: {
        page: "rgb(5, 13, 26)",           // --bg
        panel: "rgb(12, 22, 40)",         // --panel
        surface: "rgb(15, 23, 42)",       // --surface
        border: "rgb(30, 41, 59)",        // --border
        subtle: "rgb(51, 65, 85)",        // --subtle
        "text-primary": "rgb(226, 232, 240)",   // --text
        "text-muted": "rgb(100, 116, 139)",     // --text-muted
        "text-dim": "rgb(148, 163, 184)",       // --text-dim
      },

      /* Background Colors */
      backgroundColor: {
        page: "rgb(5, 13, 26)",
        panel: "rgb(12, 22, 40)",
        surface: "rgb(15, 23, 42)",
        "blue-primary": "rgb(37, 99, 235)",
        "blue-dim": "rgb(30, 58, 95)",
      },

      /* Text Colors */
      textColor: {
        primary: "rgb(226, 232, 240)",
        muted: "rgb(100, 116, 139)",
        dim: "rgb(148, 163, 184)",
      },

      /* Border Colors */
      borderColor: {
        divider: "rgb(30, 41, 59)",
        subtle: "rgb(51, 65, 85)",
      },

      /* Spacing */
      spacing: {
        xs: "0.25rem",
        sm: "0.5rem",
        md: "1rem",
        lg: "1.5rem",
        xl: "2rem",
        "2xl": "2.5rem",
        "3xl": "3rem",
      },

      /* Ring Colors */
      ringColor: {
        primary: "rgb(37, 99, 235)",
      },
    },
  },
  plugins: [],
}
