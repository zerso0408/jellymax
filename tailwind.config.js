/** @type {import('tailwindcss').Config} */

module.exports = {
  darkMode: "class",
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./components/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      // The app's accent as `accent-50` to `accent-950`, from the same file
      // as Colors.primary and the rest of constants/Colors.ts.
      colors: { accent: require("./constants/accentPalette.json") },
    },
  },
  plugins: [],
};
