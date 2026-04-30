/** @type {import('tailwindcss').Config} */
const config = {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        page: '#0a0a0a',
        card: '#111111',
        'card-hover': '#161616',
        border: 'rgba(255,255,255,0.06)',
        'border-hover': 'rgba(255,255,255,0.12)',
        primary: '#16a34a',
        highlight: '#4ade80',
        'muted-accent': '#166534',
        critical: '#ef4444',
        warning: '#f97316',
        info: '#3b82f6',
        success: '#22c55e',
        text: {
          primary: '#f9fafb',
          secondary: '#9ca3af',
          muted: '#4b5563',
        },
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        data: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        modal: '0 1px 3px rgba(0, 0, 0, 0.32)',
      },
      keyframes: {
        'pulse-live': {
          '0%, 100%': { opacity: '1', transform: 'scale(1)' },
          '50%': { opacity: '0.45', transform: 'scale(1.2)' },
        },
        shimmer: {
          '0%': { transform: 'translateX(-100%)' },
          '100%': { transform: 'translateX(100%)' },
        },
      },
      animation: {
        'pulse-live': 'pulse-live 1.8s ease-in-out infinite',
        shimmer: 'shimmer 1.25s linear infinite',
      },
      transitionDuration: {
        150: '150ms',
      },
    },
  },
  plugins: [],
};

export default config;
