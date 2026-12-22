// Paleta editorial da Home V6: petróleo escuro, verde de ação e creme.

export const theme = {
  colors: {
    // Institutional Anchor (Deep Navy)
    secondary: '#102e37',      // Headers, Text, Institutional Backgrounds
    secondaryLight: '#1b4d54',
    secondaryDark: '#071f2c',

    // Action & Highlights (Bright Teal)
    primary: '#006e65',        // CTAs, links
    primaryLight: '#17816b',
    primaryDark: '#00574f',

    // Backgrounds - Pure & Clean
    background: '#fbfaf6',     // Creme da Home V6
    surface: '#FFFFFF',        // Cards
    surfaceLight: '#f3f5ef',   // Section Backgrounds
    surfaceHighlight: '#e5eee7', // Hover/Pressed states

    // Text
    text: {
      primary: '#102e37',      // Deep Navy for headings
      secondary: '#506469',    // Slate 500 for body
      tertiary: '#6f8284',     // Slate 400 for captions
      inverse: '#FFFFFF',      // White text on Navy/Teal
      disabled: '#c3cfca',
      onPrimary: '#FFFFFF',    // White on teal
    },

    // Borders
    border: '#d8dfda',         // Slate 200
    borderLight: '#e7ece6',    // Slate 100

    // Semantic
    success: '#10B981',        // Green - distinct from Teal
    error: '#EF4444',          // Red
    warning: '#F59E0B',        // Amber
    info: '#3B82F6',           // Blue
    verified: '#006e65',       // Teal for verificatio
    accent: '#FF5A4D',         // Coral (Legacy/Accent)

    // Gradientes & Overlays
    gradients: {
      institutional: ['#11323b', '#1b4d54'],           // Navy deep — headers, perfil
      action: ['#006e65', '#00786e'],                  // Teal CTA gradient
      overlay: ['transparent', 'rgba(16,46,55, 0.8)'], // Image overlay (dark)
      primary: ['#006e65', '#00574f'],                 // Teal
      warm: ['#006e65', '#11323b'],                    // Teal → Navy (hero)
      aurora: ['#11323b', '#17424a', '#1b4d54'],       // Aurora: Navy → Mid Blue → Teal
      card: ['transparent', 'rgba(0,0,0,0.5)'],        // Card image bottom overlay
      hero: ['rgba(16,46,55,0.7)', 'rgba(16,46,55,0.4)', 'rgba(0,110,101,0.15)'], // Hero 3-stop
      heroOverlay: ['rgba(6,31,45,0.18)', 'rgba(6,31,45,0.48)', 'rgba(6,31,45,0.88)'],
      shimmer: ['transparent', 'rgba(255,255,255,0.62)', 'transparent'],
    },

    // Backdrop / Glass tokens
    glass: {
      light: 'rgba(255,255,255,0.12)',
      dark: 'rgba(0,0,0,0.35)',
      primary: 'rgba(0,110,101,0.12)',
    }
  },

  typography: {
    fontFamily: {
      regular: 'System',
      medium: 'System',
      bold: 'System',
      heavy: 'System',
    },
    // Authority Scale - Fixed Hierarchy
    sizes: {
      heroXL: 32,    // Massive Hero
      hero: 28,      // Page Titles
      title: 24,     // Section Headers
      heading: 20,   // Card Titles
      subheading: 18,// Subsections
      body: 16,      // Standard Text
      caption: 14,   // Secondary Info
      small: 12,     // Badges/Metadata
      tiny: 10,
    },
    weights: {
      regular: '400' as const,
      medium: '500' as const,
      semibold: '600' as const,
      bold: '700' as const,
      heavy: '800' as const,
    },
    lineHeights: {
      tight: 1.2,
      normal: 1.5,
      relaxed: 1.6,
      balanced: 1.4,
    },
    letterSpacing: {
      tight: -0.5,
      normal: 0,
      wide: 0.3,
    }
  },

  spacing: {
    xxs: 4,
    xs: 8,
    sm: 12,
    md: 16,
    lg: 24,
    xl: 32,
    xxl: 48,
    xxxl: 64,
    section: 40, // Consistent section spacing
    cardGap: 24, // Wider gap for cleaner look
  },

  borderRadius: {
    xs: 4,
    sm: 6,
    md: 12,
    lg: 16,     // Standard Card Radius
    xl: 24,
    xxl: 32,
    full: 9999,
  },

  // Premium Soft Shadows
  shadows: {
    none: {
      shadowColor: 'transparent',
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0,
      shadowRadius: 0,
      elevation: 0,
    },
    xs: {
      shadowColor: '#506469',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 2,
      elevation: 1,
    },
    small: {
      shadowColor: '#506469',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 2,
      elevation: 2,
    },
    medium: { // Card Default
      shadowColor: '#102e37',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.08, // Increased slightly for visibility on white
      shadowRadius: 12,
      elevation: 4,
    },
    large: { // Floating Elements
      shadowColor: '#102e37',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.12,
      shadowRadius: 24,
      elevation: 8,
    },
    button: { // Teal Glow
      shadowColor: '#006e65',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.25,
      shadowRadius: 12,
      elevation: 6,
    },
    elevated: {
      shadowColor: '#102e37',
      shadowOffset: { width: 0, height: 12 },
      shadowOpacity: 0.15,
      shadowRadius: 20,
      elevation: 10,
    },
    glow: {
      shadowColor: '#006e65',
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0.5,
      shadowRadius: 20,
      elevation: 0,
    },
    neon: {
      shadowColor: '#006e65',
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0.6,
      shadowRadius: 10,
      elevation: 0,
    }
  },
} as const;

export type Theme = typeof theme;
