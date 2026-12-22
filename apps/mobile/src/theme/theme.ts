// VAMO Editorial Design System — Coastal Atelier & Luxury Travel
// Warm Ivory Linen canvas + Deep Abyssal Lagoon ink + Aegean Emerald actions
// Paired with Libre Caslon Display (VamoDisplay) & DM Sans (VamoSans)

export const theme = {
  colors: {
    // Institutional Anchor (Deep Abyssal Lagoon)
    secondary: '#0F2D36',
    secondaryLight: '#1C4652',
    secondaryDark: '#091E24',

    // Primary Action & Brand Accent (Deep Aegean Emerald — WCAG AA+ > 6:1 on white)
    primary: '#0B6E66',
    primaryLight: '#179187',
    primaryDark: '#07524C',

    // Editorial Accent Tokens
    mint: '#A9F0DA',           // Luminous seafoam accent on dark lagoon surfaces
    terracotta: '#C86446',     // Warm sun-baked terracotta for editorial highlights
    gold: '#C78A28',           // Burnished brass for star ratings
    sage: '#E6F0EB',           // Botanical sage wash for manifesto & concierge cards

    // Backgrounds — Warm Print-Editorial Paper Surfaces
    background: '#FBF9F4',     // Warm Ivory Linen (canvas)
    surface: '#FFFFFF',        // Crisp Archival Card Paper
    surfaceLight: '#F3EFE6',   // Warm Travertine Sand (chips, stats, panels)
    surfaceHighlight: '#E9E3D5', // Warm Stone hover/pressed state

    // Text
    text: {
      primary: '#0F2D36',      // Deep Abyssal Lagoon ink
      secondary: '#4A6066',    // Muted Slate-Sea body copy
      tertiary: '#768A8F',     // Weathered Stone captions & metadata
      inverse: '#FBF9F4',      // Warm Ivory on dark surfaces
      disabled: '#C4BFB3',
      onPrimary: '#FFFFFF',
    },

    // Borders
    border: '#E5DFD2',         // Warm Sand hairline
    borderLight: '#EFEAE0',    // Ultra-subtle linen divider

    // Semantic
    success: '#0E7A5F',        // Botanical Emerald
    error: '#C9443A',          // Editorial Crimson
    warning: '#C78A28',        // Burnished Brass
    info: '#25638A',           // Coastal Slate Blue
    verified: '#0B6E66',       // Deep Aegean verification
    accent: '#C86446',         // Warm Terracotta

    // Gradients & Overlays
    gradients: {
      institutional: ['#0F2D36', '#091E24'],
      action: ['#0B6E66', '#085650'],
      overlay: ['transparent', 'rgba(9, 30, 36, 0.84)'],
      primary: ['#0B6E66', '#07524C'],
      warm: ['#0B6E66', '#0F2D36'],
      aurora: ['#0F2D36', '#143D48', '#0B6E66'],
      card: ['transparent', 'rgba(9, 30, 36, 0.58)'],
      hero: ['rgba(9, 30, 36, 0.90)', 'rgba(9, 30, 36, 0.62)', 'rgba(9, 30, 36, 0.22)'],
      heroOverlay: ['rgba(9, 30, 36, 0.16)', 'rgba(9, 30, 36, 0.48)', 'rgba(9, 30, 36, 0.88)'],
      shimmer: ['transparent', 'rgba(255, 255, 255, 0.62)', 'transparent'],
    },

    // Backdrop / Glass tokens
    glass: {
      light: 'rgba(251, 249, 244, 0.14)',
      dark: 'rgba(9, 30, 36, 0.48)',
      primary: 'rgba(11, 110, 102, 0.10)',
    },
  },

  typography: {
    fontFamily: {
      display: 'VamoDisplay',
      sans: 'VamoSans',
      regular: 'VamoSans',
      medium: 'VamoSans',
      bold: 'VamoSans',
      heavy: 'VamoSans',
    },
    // Editorial Typographic Scale
    sizes: {
      heroXL: 40,
      hero: 32,
      title: 26,
      heading: 20,
      subheading: 18,
      body: 15,
      caption: 13.5,
      small: 12,
      tiny: 10.5,
    },
    weights: {
      regular: '400' as const,
      medium: '500' as const,
      semibold: '600' as const,
      bold: '700' as const,
      heavy: '800' as const,
    },
    lineHeights: {
      tight: 1.15,
      normal: 1.5,
      relaxed: 1.65,
      balanced: 1.4,
    },
    letterSpacing: {
      tight: -0.6,
      normal: 0,
      wide: 0.4,
      eyebrow: 1.6,
    },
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
    section: 44,
    cardGap: 24,
  },

  layout: {
    maxContentWidth: 1360,
    maxDetailWidth: 960,
    maxNarrowWidth: 880,
    desktopBreakpoint: 920,
  },

  borderRadius: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 18,
    xl: 22,
    xxl: 30,
    full: 9999,
  },

  // Museum-Grade Warm Tinted Shadows
  shadows: {
    none: {
      shadowColor: 'transparent',
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0,
      shadowRadius: 0,
      elevation: 0,
    },
    xs: {
      shadowColor: '#0F2D36',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.04,
      shadowRadius: 3,
      elevation: 1,
    },
    small: {
      shadowColor: '#0F2D36',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 6,
      elevation: 2,
    },
    medium: {
      shadowColor: '#0F2D36',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.07,
      shadowRadius: 16,
      elevation: 4,
    },
    large: {
      shadowColor: '#0F2D36',
      shadowOffset: { width: 0, height: 12 },
      shadowOpacity: 0.11,
      shadowRadius: 28,
      elevation: 8,
    },
    button: {
      shadowColor: '#07524C',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.22,
      shadowRadius: 14,
      elevation: 5,
    },
    elevated: {
      shadowColor: '#091E24',
      shadowOffset: { width: 0, height: 16 },
      shadowOpacity: 0.14,
      shadowRadius: 32,
      elevation: 10,
    },
    glow: {
      shadowColor: '#0B6E66',
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0.35,
      shadowRadius: 20,
      elevation: 0,
    },
    neon: {
      shadowColor: '#0B6E66',
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0.4,
      shadowRadius: 10,
      elevation: 0,
    },
  },
} as const;

export type Theme = typeof theme;
