/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/popup/**/*.{html,js}",
    "./src/ui/**/*.js",
    "./src/content/**/*.js",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          purple: "#a78bfa",
          "purple-dark": "#7c3aed",
          "purple-light": "#ede9fe",
          bg: "#fafafa",
        },
      },
    },
  },
  plugins: [],
};
