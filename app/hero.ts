import { heroui } from "@heroui/theme";

// The look of the whole app. Components use these names, never hex values.
// Colours on category cards are set by .on-color in globals.css.
const INK = "#241019";
const DUSK = "#3b2a63";

export default heroui({
  themes: {
    light: {
      colors: {
        foreground: INK,
        focus: "#7d5a9c",
        primary: {
          50: "#f1eefb",
          100: "#ded8f3",
          200: "#c0b5e4",
          300: "#9d8ccf",
          400: "#7460ab",
          500: DUSK,
          600: "#322354",
          700: "#281c44",
          800: "#1e1533",
          900: "#150e24",
          DEFAULT: DUSK,
          foreground: "#ffffff",
        },
        secondary: { DEFAULT: "#ffe08a", foreground: INK },
        success: { DEFAULT: "#1f6b4a", foreground: "#ffffff" },
        danger: { DEFAULT: "#c22f45", foreground: "#ffffff" },
      },
    },
  },
});
