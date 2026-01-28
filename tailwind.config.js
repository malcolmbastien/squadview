/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        primary: '#3b82f6',
        'background-light': '#f1f5f9',
        'background-dark': '#0f172a',
        // Category-based colors (left border on cards)
        'category-demand': '#fbbf24',      // Yellow/Amber - Sources of Demand
        'category-team': '#8b5cf6',        // Purple - Teams/Units
        'category-ritual': '#3b82f6',      // Blue - Rituals/Meetings
        'category-work-item': '#f97316',   // Orange - Work Items
        'category-board': '#10b981',       // Green - Delivery Boards
      },
      fontFamily: {
        display: ['Inter', 'sans-serif'],
        sans: ['Inter', 'sans-serif'],
      },
    },
  },
  plugins: [],
}