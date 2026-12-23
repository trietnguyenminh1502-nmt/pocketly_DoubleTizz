/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  safelist: [
    {
      pattern: /^(bg|text)-chart-category-(tangerine|blue|purple|cyan|emerald|amber|pink|forest|lime|teal|coral|slate|orange|indigo)(\/15)?$/
    }
  ],
  theme: {
    extend: {
      colors: {
        background: 'rgb(var(--color-background) / <alpha-value>)',
        auth: 'rgb(var(--color-auth-text) / <alpha-value>)',
        'auth-ink': 'rgb(var(--color-auth-ink) / <alpha-value>)',
        'auth-warm': 'rgb(var(--color-auth-warm) / <alpha-value>)',
        'auth-accent': 'rgb(var(--color-auth-accent) / <alpha-value>)',
        success: 'rgb(var(--color-success) / <alpha-value>)',
        'success-bg': 'rgb(var(--color-success-bg) / <alpha-value>)',
        warning: 'rgb(var(--color-warning) / <alpha-value>)',
        'warning-bg': 'rgb(var(--color-warning-bg) / <alpha-value>)',
        'warning-hover': 'rgb(var(--color-warning-hover) / <alpha-value>)',
        danger: 'rgb(var(--color-danger) / <alpha-value>)',
        'danger-soft': 'rgb(var(--color-danger-soft) / <alpha-value>)',
        info: 'rgb(var(--color-info) / <alpha-value>)',
        'info-bg': 'rgb(var(--color-info-bg) / <alpha-value>)',
        'chart-border': 'rgb(var(--color-chart-border) / <alpha-value>)',
        'chart-primary': 'rgb(var(--color-chart-primary) / <alpha-value>)',
        'chart-expense': 'rgb(var(--color-chart-expense) / <alpha-value>)',
        'chart-secondary': 'rgb(var(--color-chart-secondary) / <alpha-value>)',
        'chart-category': {
          tangerine: 'rgb(var(--color-chart-category-tangerine) / <alpha-value>)',
          blue: 'rgb(var(--color-chart-category-blue) / <alpha-value>)',
          purple: 'rgb(var(--color-chart-category-purple) / <alpha-value>)',
          cyan: 'rgb(var(--color-chart-category-cyan) / <alpha-value>)',
          emerald: 'rgb(var(--color-chart-category-emerald) / <alpha-value>)',
          amber: 'rgb(var(--color-chart-category-amber) / <alpha-value>)',
          pink: 'rgb(var(--color-chart-category-pink) / <alpha-value>)',
          forest: 'rgb(var(--color-chart-category-forest) / <alpha-value>)',
          lime: 'rgb(var(--color-chart-category-lime) / <alpha-value>)',
          teal: 'rgb(var(--color-chart-category-teal) / <alpha-value>)',
          coral: 'rgb(var(--color-chart-category-coral) / <alpha-value>)',
          slate: 'rgb(var(--color-chart-category-slate) / <alpha-value>)',
          orange: 'rgb(var(--color-chart-category-orange) / <alpha-value>)',
          indigo: 'rgb(var(--color-chart-category-indigo) / <alpha-value>)'
        },
        'focus-ink': 'rgb(var(--color-focus-ink) / <alpha-value>)',
        'status-neutral': 'rgb(var(--color-status-neutral) / <alpha-value>)',
        'status-neutral-bg': 'rgb(var(--color-status-neutral-bg) / <alpha-value>)',
        brand: 'rgb(var(--color-primary) / <alpha-value>)',
        bg: {
          light: 'rgb(var(--color-background) / <alpha-value>)',
          dark: 'rgb(var(--color-background) / <alpha-value>)'
        },
        surface: {
          DEFAULT: 'rgb(var(--color-surface) / <alpha-value>)',
          light: 'rgb(var(--color-surface) / <alpha-value>)',
          dark: 'rgb(var(--color-surface) / <alpha-value>)'
        },
        border: {
          DEFAULT: 'rgb(var(--color-border) / <alpha-value>)',
          light: 'rgb(var(--color-border) / <alpha-value>)',
          dark: 'rgb(var(--color-border) / <alpha-value>)'
        },
        ink: {
          light: 'rgb(var(--color-ink-light) / <alpha-value>)',
          dark: 'rgb(var(--color-ink-dark) / <alpha-value>)',
          muted: 'rgb(var(--color-text-secondary) / <alpha-value>)'
        },
        primary: {
          DEFAULT: 'rgb(var(--color-primary) / <alpha-value>)',
          hover: 'rgb(var(--color-primary-hover) / <alpha-value>)',
          light: 'rgb(var(--color-primary-light) / <alpha-value>)',
          dark: 'rgb(var(--color-primary-dark) / <alpha-value>)'
        },
        tangerine: {
          DEFAULT: 'rgb(var(--color-tangerine) / <alpha-value>)',
          hover: 'rgb(var(--color-tangerine-hover) / <alpha-value>)',
          light: 'rgb(var(--color-tangerine-light) / <alpha-value>)'
        },
        lime: {
          DEFAULT: 'rgb(var(--color-accent) / <alpha-value>)',
          hover: 'rgb(var(--color-accent-hover) / <alpha-value>)',
          dark: 'rgb(var(--color-lime-dark) / <alpha-value>)'
        },
        accent: {
          DEFAULT: 'rgb(var(--color-accent) / <alpha-value>)',
          hover: 'rgb(var(--color-accent-hover) / <alpha-value>)'
        },
        coral: {
          DEFAULT: 'rgb(var(--color-coral) / <alpha-value>)',
          light: 'rgb(var(--color-coral-light) / <alpha-value>)',
          dark: 'rgb(var(--color-coral-dark) / <alpha-value>)'
        },
        sand: {
          DEFAULT: 'rgb(var(--color-sand) / <alpha-value>)',
          light: 'rgb(var(--color-sand-light) / <alpha-value>)'
        },
        mint: {
          DEFAULT: 'rgb(var(--color-mint) / <alpha-value>)',
          light: 'rgb(var(--color-mint-light) / <alpha-value>)'
        }
      },
      textColor: {
        primary: 'rgb(var(--color-text-primary) / <alpha-value>)',
        secondary: 'rgb(var(--color-text-secondary) / <alpha-value>)'
      },
      borderRadius: {
        card: '12px',
        control: '10px',
        '16': '12px',
        '20': '12px',
        '24': '12px'
      },
      boxShadow: {
        'token-card': 'var(--shadow-soft)',
        'token-overlay': 'var(--shadow-overlay)',
        'auth-button': 'var(--shadow-auth-button)',
        'auth-button-hover': 'var(--shadow-auth-button-hover)',
        'auth-focus': '0 0 0 3px rgb(var(--color-auth-accent) / 0.4)',
        soft: 'var(--shadow-soft)',
        card: 'var(--shadow-card)',
        modal: 'var(--shadow-overlay)'
      },
      fontSize: {
        12: '12px',
        14: '14px',
        16: '16px',
        20: '20px',
        28: '28px',
        36: '36px'
      },
      fontFamily: {
        sans: ['var(--font-sans)'],
        heading: ['var(--font-sans)'],
        body: ['var(--font-sans)'],
        jakarta: ['var(--font-sans)'],
        mono: ['var(--font-mono)']
      }
    }
  },
  plugins: []
};
