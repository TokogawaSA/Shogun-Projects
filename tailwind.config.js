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
        // Dynamic neutral charcoal/graphite scale driven by CSS custom properties.
        // Automatically flips cleanly between Dark (.dark) and Light (:root).
        slate: {
          50: 'rgb(var(--slate-50) / <alpha-value>)',
          100: 'rgb(var(--slate-100) / <alpha-value>)',
          200: 'rgb(var(--slate-200) / <alpha-value>)',
          300: 'rgb(var(--slate-300) / <alpha-value>)',
          400: 'rgb(var(--slate-400) / <alpha-value>)',
          500: 'rgb(var(--slate-500) / <alpha-value>)',
          600: 'rgb(var(--slate-600) / <alpha-value>)',
          700: 'rgb(var(--slate-700) / <alpha-value>)',
          800: 'rgb(var(--slate-800) / <alpha-value>)',
          900: 'rgb(var(--slate-900) / <alpha-value>)',
          950: 'rgb(var(--slate-950) / <alpha-value>)',
        },
        // NU-SUITE Logo Neutral Charcoal Brand Scale (#676767 anchor)
        brand: {
          50: '#f5f5f5',
          100: '#e5e5e5',
          200: '#d4d4d4',
          300: '#a3a3a3',
          400: '#7a7a7a',
          500: '#676767',
          600: '#525252',
          700: '#3f3f46',
          800: '#27272a',
          900: '#18181b',
          950: '#0a0a0b',
        },
        // NU-SUITE Electric Lime Subtle Accent (#7AF400 logo border/outline)
        accent: {
          DEFAULT: '#7AF400',
          hover: '#6CE000',
          muted: 'rgb(var(--accent-text) / <alpha-value>)',
          glow: 'rgba(122, 244, 0, 0.14)',
        },
      },
      boxShadow: {
        'subtle': '0 1px 3px 0 rgba(0, 0, 0, 0.08), 0 1px 2px -1px rgba(0, 0, 0, 0.06)',
        'card': '0 2px 8px 0 rgba(0, 0, 0, 0.08), 0 1px 2px 0 rgba(0, 0, 0, 0.04)',
        'elevated': '0 12px 30px -6px rgba(0, 0, 0, 0.18), 0 8px 12px -6px rgba(0, 0, 0, 0.10)',
        'lime-glow': '0 0 0 1px rgba(122, 244, 0, 0.35), 0 0 16px rgba(122, 244, 0, 0.10)',
      },
    },
  },
  plugins: [],
};
