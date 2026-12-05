import type { Config } from "tailwindcss";

// Couleurs pilotées par des variables CSS (RGB séparées par des espaces) : le thème clair/sombre
// change uniquement les variables, et les classes restent utilisables avec l'opacité (bg-primary/20).
const v = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: v("bg"),
        surface: v("surface"),
        "surface-2": v("surface-2"),
        text: v("text"),
        muted: v("muted"),
        border: v("border"),
        primary: v("primary"),   // remplissages, focus
        accent: v("accent"),     // texte et liens (contraste AA)
        "primary-d": v("accent"),
        peach: v("peach"),
        rose: v("rose"),
        mauve: v("mauve"),
        ink: v("ink"),
        sky: v("blue"),
        lime: v("cyan"),
        success: v("success"),
        danger: v("danger"),
        warn: v("warn"),
      },
      fontFamily: {
        display: ["var(--display)"],
        body: ["var(--font)"],
        serif: ["var(--serif)"],
      },
      backgroundImage: {
        sunset: "var(--grad)",   // grandes surfaces décoratives
        brand: "var(--grad-btn)", // boutons et pastilles : texte encre
      },
      boxShadow: {
        soft: "var(--shadow)",
        lift: "var(--shadow-lg)",
        glow: "var(--shadow-glow)",
      },
      borderRadius: {
        card: "var(--radius)",
        "card-lg": "var(--radius-lg)",
      },
    },
  },
  plugins: [],
};

export default config;
