/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        cmbel: { green: '#14532d', dark: '#052e16', light: '#dcfce7' },
      },
    },
  },
  plugins: [],
};
