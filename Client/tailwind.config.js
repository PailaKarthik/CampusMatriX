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
        page: "rgb(13, 19, 37)",           // --bg
        panel: "rgb(20, 29, 52)",         // --panel
        surface: "rgb(24, 36, 63)",       // --surface
        border: "rgb(51, 66, 99)",        // --border
        subtle: "rgb(80, 100, 140)",        // --subtle
        "blue-primary": "rgb(54, 91, 234)",
        "text-primary": "rgb(242, 245, 255)",   // --text
        "text-muted": "rgb(174, 187, 214)",     // --text-muted
        "text-dim": "rgb(197, 209, 235)",       // --text-dim
      },

      /* Background Colors */
      backgroundColor: {
        page: "rgb(13, 19, 37)",
        panel: "rgb(20, 29, 52)",
        surface: "rgb(24, 36, 63)",
        "blue-primary": "rgb(54, 91, 234)",
        "blue-dim": "rgb(38, 54, 92)",
      },

      /* Text Colors */
      textColor: {
        primary: "rgb(242, 245, 255)",
        muted: "rgb(174, 187, 214)",
        dim: "rgb(197, 209, 235)",
      },

      /* Border Colors */
      borderColor: {
        divider: "rgb(51, 66, 99)",
        subtle: "rgb(80, 100, 140)",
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
        primary: "rgb(54, 91, 234)",
      },
    },
  },
  plugins: [],
}
