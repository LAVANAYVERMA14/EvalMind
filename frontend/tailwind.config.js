/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#0B1220',
          900: '#111B2E',
          800: '#172338',
          700: '#20314D',
        },
        teal: {
          500: '#14B8A6',
          400: '#2DD4BF',
          600: '#0D9488',
        },
        indigoAccent: '#6366F1',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
