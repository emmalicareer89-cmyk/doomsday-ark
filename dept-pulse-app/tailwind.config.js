export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ark: {
          bg: '#0a0a0f',
          card: '#1a1a24',
          accent: '#ff6b35',
          text: '#e8e8ed',
          dim: '#8a8a95',
        },
      },
      fontFamily: {
        sans: ['system-ui', 'PingFang SC', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
