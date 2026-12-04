/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Chilli red-orange: the VV Foods primary
        brand: {
          50: '#fff5f1', 100: '#ffe8df', 200: '#ffcdbb', 300: '#ffa98a', 400: '#fb7a4f',
          500: '#f15a29', 600: '#de4316', 700: '#b93410', 800: '#932c14', 900: '#772815', 950: '#401108',
        },
        // Turmeric accent
        saffron: {
          50: '#fffaeb', 100: '#fff0c6', 200: '#ffe088', 300: '#ffcb4a', 400: '#ffb520',
          500: '#f99307', 600: '#dd6c02', 700: '#b74a06', 800: '#94390c', 900: '#7a300d',
        },
        ink: { DEFAULT: '#1c1917', soft: '#44403c', muted: '#78716c' },
        cream: '#faf8f5',
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(28,25,23,.04), 0 2px 12px rgba(28,25,23,.06)',
        lift: '0 10px 30px -10px rgba(28,25,23,.25)',
      },
      borderRadius: { '4xl': '2rem' },
    },
  },
  plugins: [],
};
