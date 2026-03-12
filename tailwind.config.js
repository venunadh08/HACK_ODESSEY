/** @type {import('tailwindcss').Config} */
import defaultTheme from 'tailwindcss/defaultTheme';

export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        heading: ['Oswald', ...defaultTheme.fontFamily.sans],
        body: ['Roboto', ...defaultTheme.fontFamily.sans],
        sans: ['Roboto', ...defaultTheme.fontFamily.sans], // Default for general text
      },
      colors: {
        'gfg-dark-bg': '#0F1E3A',        // Deep indigo blue background
        'gfg-card-bg': '#FFFFFF',       // Clean white cards

        'gfg-blue': '#38BDF8',          // Bright aqua blue (primary)
        'gfg-red-hover': '#0EA5E9',     // Strong blue hover

        'gfg-gold': '#60A5FA',          // Soft secondary blue
        'gfg-gold-hover': '#93C5FD',    // Light hover blue

        'gfg-text-light': '#F8FAFC',    // Light text on dark bg
        'gfg-text-dark': '#0F172A',     // Dark text on white cards

        'gfg-border': '#BAE6FD',        // Light aqua border

        'gfg-gradient-start': '#38BDF8',
        'gfg-gradient-end': '#1E3A8A',

      }
    },
  },
  plugins: [],
}