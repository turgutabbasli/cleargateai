/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#060911',
        card: '#0D1322',
        line: '#1C2538',
        ok: '#10B981',
        warn: '#F59E0B',
        bad: '#EF4444',
        ai: '#3B82F6',
      },
      fontFamily: { sans: ['Inter', 'system-ui', 'sans-serif'] },
    },
  },
  plugins: [],
};
