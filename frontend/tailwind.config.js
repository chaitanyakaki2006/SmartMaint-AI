/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#060c18',
          900: '#0a1222',
          850: '#0e182d',
          800: '#132039',
          700: '#1b2d4d',
        },
        cyan: {
          450: '#16c8e8',
        },
      },
      fontFamily: {
        sans: ['Inter', 'Segoe UI', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'Consolas', 'monospace'],
      },
      boxShadow: {
        panel: '0 8px 30px rgba(3, 8, 20, 0.45)',
        glow: '0 0 24px rgba(56, 189, 248, 0.14)',
      },
    },
  },
  plugins: [],
};
