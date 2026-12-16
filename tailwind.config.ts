import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    screens: {
      xs: "481px",
      sm: "640px",
      md: "768px",
      lg: "1024px",
      xl: "1280px",
      "2xl": "1536px",
    },
    extend: {
      colors: {
        // Zuhi Hijabs palette — derived from the logo (plum wordmark, magenta drape, berry swirl, sunflower centre)
        zuhi: {
          plum: "#663a8b",
          deep: "#2d1238",
          magenta: "#b1276f",
          berry: "#8d2560",
          rose: "#e8a3c7",
          blush: "#fbeef5",
          pearl: "#fffafc",
          gold: "#f0e86c",
          champagne: "#e9c99a",
        },
        // Legacy "emerald/green/lime/teal" utility classes remapped to Zuhi tones so existing markup re-themes without edits
        emerald: { 50:"#fcf2f8",100:"#f8e1ef",200:"#f0c4de",300:"#e49bc6",400:"#d06ea8",500:"#b1276f",600:"#9a2363",700:"#7b2d8e",800:"#5e2170",900:"#3f1650",950:"#260b31" },
        green:   { 50:"#fcf2f8",100:"#f8e1ef",200:"#f0c4de",300:"#e49bc6",400:"#d06ea8",500:"#b1276f",600:"#9a2363",700:"#7b2d8e",800:"#5e2170",900:"#3f1650",950:"#260b31" },
        lime:    { 50:"#fff6fb",100:"#fde7f3",200:"#fbcfe6",300:"#f6a8d1",400:"#ec78b5",500:"#c2287a",600:"#a01f64",700:"#7f1a50",800:"#601440",900:"#430e2d",950:"#2a081c" },
        teal:    { 50:"#f7f1fb",100:"#ede0f5",200:"#dcc2eb",300:"#c49bdc",400:"#a873c8",500:"#8a4fae",600:"#7b2d8e",700:"#5e2170",800:"#47195a",900:"#311040",950:"#1e0828" },
        brand: {
          dark: "#7b2d8e",
          forest: "#8a3a9e",
          lime: "#c2287a",
          accent: "#c2287a",
          light: "#f8edf5",
          subtle: "#f8f4f9",
        },
        forest: {
          950: "#220928",
          900: "#7b2d8e",
          850: "#531762",
          800: "#8a3a9e",
          700: "#621b74",
          600: "#77218d",
          500: "#9329ae",
          400: "#b14cca",
          300: "#c2287a",
          200: "#e363a7",
          100: "#f8edf5",
          50: "#f8f4f9",
        },
        cream: {
          50: "#fdf7f9",
          100: "#f2ecf4",
          200: "#e9dfeb",
          300: "#dfdccf",
        },
        sage: {
          50: "#f3ecf5",
          100: "#ede3ef",
          200: "#e0cfe4",
          300: "#cdb3d3",
        },
      },
      fontFamily: {
        serif: ["var(--font-playfair)", "Georgia", "Cambria", "serif"],
        sans: ["var(--font-inter)", "system-ui", "-apple-system", "sans-serif"],
        outfit: ["'Outfit'", "system-ui", "-apple-system", "sans-serif"],
        jakarta: ["'Plus Jakarta Sans'", "system-ui", "-apple-system", "sans-serif"],
        handwriting: ["var(--font-caveat)", "cursive"],
        script: ["var(--font-script)", "var(--font-caveat)", "cursive"],
      },
      spacing: {
        "4.5": "1.125rem",
      },
      boxShadow: {
        subtle: "0 2px 10px rgba(123,45,142, 0.04)",
        card: "0 4px 20px -2px rgba(123,45,142, 0.06)",
        "card-hover": "0 12px 30px -4px rgba(123,45,142, 0.12)",
        dropdown: "0 10px 40px -10px rgba(123,45,142, 0.15)",
      },
      animation: {
        "fade-in": "fadeIn 0.6s ease-out forwards",
        "fade-up": "fadeUp 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards",
        "marquee": "marquee 35s linear infinite",
        "float": "float 3.6s ease-in-out infinite",
        "pulse-glow": "pulseGlow 3.6s ease-in-out infinite",
        "slide-in-right": "slideInRight 0.52s cubic-bezier(0.22, 1, 0.36, 1) forwards",
        "spin-slow": "spin 8s linear infinite",
        "spin-reverse": "spinReverse 8s linear infinite",
        "heart-spin": "heartSpin 4.5s ease-in-out infinite",
        "shimmer": "shimmer 3.2s linear infinite",
        "drape": "drape 9s ease-in-out infinite",
        "petal-fall": "petalFall linear infinite",
        "bloom": "bloom 6s ease-in-out infinite",
        "gradient-x": "gradientX 12s ease infinite",
        "wiggle": "wiggle 2.4s ease-in-out infinite",
      },
      keyframes: {
        shimmer: { "0%": { backgroundPosition: "-200% 0" }, "100%": { backgroundPosition: "200% 0" } },
        drape: { "0%,100%": { transform: "translate3d(0,0,0) rotate(0deg)" }, "50%": { transform: "translate3d(0,-10px,0) rotate(1.5deg)" } },
        petalFall: {
          "0%": { transform: "translate3d(0,-10vh,0) rotate(0deg)", opacity: "0" },
          "10%": { opacity: "0.9" },
          "90%": { opacity: "0.8" },
          "100%": { transform: "translate3d(var(--drift,40px),110vh,0) rotate(540deg)", opacity: "0" },
        },
        bloom: { "0%,100%": { transform: "scale(1) rotate(0deg)" }, "50%": { transform: "scale(1.08) rotate(20deg)" } },
        gradientX: { "0%,100%": { backgroundPosition: "0% 50%" }, "50%": { backgroundPosition: "100% 50%" } },
        wiggle: { "0%,100%": { transform: "rotate(0deg)" }, "15%": { transform: "rotate(-12deg)" }, "30%": { transform: "rotate(10deg)" }, "45%": { transform: "rotate(-6deg)" }, "60%": { transform: "rotate(0deg)" } },
        spinReverse: {
          "0%": { transform: "rotate(360deg)" },
          "100%": { transform: "rotate(0deg)" },
        },
        heartSpin: {
          "0%": { transform: "rotate(0deg) scale(1)" },
          "50%": { transform: "rotate(180deg) scale(1.2)" },
          "100%": { transform: "rotate(360deg) scale(1)" },
        },
        slideInRight: {
          "0%": { opacity: "0", transform: "translateX(90px) scale(0.95)" },
          "100%": { opacity: "1", transform: "translateX(0) scale(1)" },
        },
        fadeIn: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        fadeUp: {
          "0%": { opacity: "0", transform: "translateY(24px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        marquee: {
          "0%": { transform: "translateX(0%)" },
          "100%": { transform: "translateX(-50%)" },
        },
        float: {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-8px)" },
        },
        pulseGlow: {
          "0%, 100%": { transform: "scale(1)", opacity: "0.35" },
          "50%": { transform: "scale(1.1)", opacity: "0.6" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
