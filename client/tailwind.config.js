/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: ['class', '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        theme: {
          page: 'var(--bg-page)',
          card: 'var(--bg-card)',
          'card-hover': 'var(--bg-card-hover)',
          subtle: 'var(--bg-subtle)',
          inverse: 'var(--bg-inverse)',
          border: 'var(--border)',
          primary: 'var(--text-primary)',
          secondary: 'var(--text-secondary)',
          muted: 'var(--text-muted)',
          accent: 'var(--accent)',
          'accent-hover': 'var(--accent-hover)',
          'accent-soft': 'var(--accent-soft)',
          'accent-contrast': 'var(--accent-contrast)',
          'accent-text': 'var(--accent-text)',
          danger: 'var(--danger)',
          'danger-hover': 'var(--danger-hover)',
          'danger-soft': 'var(--danger-soft)',
          'on-accent': 'var(--on-accent)',
          highlight: 'var(--highlight)',
        },
        accent: {
          DEFAULT: 'var(--accent)',
          hover: 'var(--accent-hover)',
          soft: 'var(--accent-soft)',
          contrast: 'var(--accent-contrast)',
          text: 'var(--accent-text)',
        },
        danger: {
          DEFAULT: 'var(--danger)',
          hover: 'var(--danger-hover)',
          soft: 'var(--danger-soft)',
        },
        charcoal: {
          DEFAULT: 'var(--bg-page)',
          card: 'var(--bg-card)',
          hover: 'var(--bg-card-hover)',
          surface: 'var(--bg-card)',
          light: 'var(--bg-card-hover)',
        },
        silver: {
          DEFAULT: 'var(--text-secondary)',
          muted: 'var(--text-muted)',
          dim: 'var(--border)',
        },
        red: {
          DEFAULT: 'var(--danger)',
          hover: 'var(--danger-hover)',
          muted: 'var(--danger)',
          subtle: 'var(--danger-soft)',
        },
        page: 'var(--text-primary)',
        primary: 'var(--text-primary)',
        secondary: 'var(--text-secondary)',
        muted: 'var(--text-muted)',
        border: 'var(--border)',
        card: 'var(--bg-card)',
        subtle: 'var(--bg-subtle)',
      },
      fontFamily: {
        serif: ['"Playfair Display"', 'Cormorant Garamond', 'Georgia', 'serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 4px 16px rgba(0,0,0,0.06)',
        'card-hover': '0 8px 24px rgba(0,0,0,0.1)',
        glow: '0 0 16px var(--accent-soft)',
      },
      backgroundImage: {
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
      },
      animation: {
        'fade-in': 'fadeIn 0.4s ease-out',
        'slide-up': 'slideUp 0.4s ease-out',
        'pulse-accent': 'pulseAccent 2s ease-in-out infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(16px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        pulseAccent: {
          '0%, 100%': { boxShadow: '0 0 0 0 var(--accent-soft)' },
          '50%': { boxShadow: '0 0 0 6px transparent' },
        },
      },
    },
  },
  plugins: [],
}
