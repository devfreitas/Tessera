/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx,html}'],
  theme: {
    extend: {
      colors: {
        tera: {
          bg: '#14161b',
          panel: '#1e2128',
          line: '#2f343e',
          text: '#e8e9ec',
          accent: '#f5b942',
        },
        tessera: {
          bg: '#17181D',
          surface: '#222329',
          surfaceAlt: '#292A30',
          gold: '#C5A36A',
          goldHover: '#D4B47D',
          text: '#F0ECE5',
          muted: '#99969A',
          border: '#35343A',
        },
      },
      fontFamily: {
        sans: ['Manrope', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"Geist Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
        serif: ['"Cormorant Garamond"', 'Georgia', 'serif'],
      },
    },
  },
  plugins: [],
};