import type { Config } from 'tailwindcss';

/**
 * Design tokens mirror SN-DOC-SUITE/04-UI-UX-DESIGN/DESIGN-SYSTEM.md:
 * dark-first surface, ember gradient call to action, violet headline accent,
 * and the four category gradients.
 */
const config: Config = {
  content: ['./app/**/*.{ts,tsx,mdx}', './components/**/*.{ts,tsx}', './modules/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        surface: {
          base: '#0A0A0F',
          raised: '#12121A',
          overlay: '#1A1A24',
          line: '#26262F',
        },
        ink: {
          primary: '#F5F5F7',
          secondary: '#A1A1AE',
          muted: '#8A8A96',
        },
        line: {
          strong: '#61616D',
        },
        ember: {
          from: '#FF8A3D',
          to: '#FF5A1F',
        },
        violet: {
          accent: '#A78BFA',
        },
        category: {
          design: '#FF4D9D',
          code: '#FF7A2F',
          growth: '#2FD4E8',
          practical: '#8B5CF6',
        },
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
        script: ['var(--font-script)', 'cursive'],
      },
      backgroundImage: {
        'ember-gradient': 'linear-gradient(135deg, #FF8A3D 0%, #FF5A1F 100%)',
        'category-design': 'linear-gradient(160deg, #FF4D9D 0%, #B31E6B 100%)',
        'category-code': 'linear-gradient(160deg, #FF7A2F 0%, #C2410C 100%)',
        'category-growth': 'linear-gradient(160deg, #2FD4E8 0%, #0E7490 100%)',
        'category-practical': 'linear-gradient(160deg, #8B5CF6 0%, #5B21B6 100%)',
        'surface-glow':
          'radial-gradient(60% 50% at 50% 0%, rgba(255,90,31,0.16) 0%, rgba(10,10,15,0) 70%)',
        // Home page category tiles (SN-UIS-001 §3.1 revamp requested by the Product Owner,
        // 12 December 2026): six saturated tiles with a white icon and label.
        'tile-pink': 'linear-gradient(135deg, #FF6AC1 0%, #C31B74 100%)',
        'tile-orange': 'linear-gradient(135deg, #FFA53D 0%, #F05A0B 100%)',
        'tile-blue': 'linear-gradient(135deg, #38C6F4 0%, #0E7CC4 100%)',
        'tile-violet': 'linear-gradient(135deg, #A855F7 0%, #6D28D9 100%)',
        'tile-green': 'linear-gradient(135deg, #34D399 0%, #0E9F5B 100%)',
        'tile-yellow': 'linear-gradient(135deg, #F7C948 0%, #D98C08 100%)',
        'headline-accent': 'linear-gradient(95deg, #C084FC 0%, #FF8A3D 55%, #F5B920 100%)',
        'newsletter': 'linear-gradient(95deg, #6D28D9 0%, #B01E8F 45%, #FF7A18 100%)',
      },
      borderRadius: {
        card: '1.25rem',
      },
      maxWidth: {
        page: '80rem',
      },
    },
  },
  plugins: [],
};

export default config;
