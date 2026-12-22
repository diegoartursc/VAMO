# VAMO — Editorial Design System Master File

> **Direction:** Coastal Atelier & Luxury Travel Magazine (Kinfolk / Condé Nast Traveler meets effortless interactive itinerary marketplace).
> **Single Source of Truth in Code:** `apps/mobile/src/theme/theme.ts`

---

## Color Palette

| Role | Token | Hex | Usage |
|------|-------|-----|-------|
| Canvas (Ivory Linen) | `colors.background` | `#FBF9F4` | Page background across traveler screens |
| Card Paper | `colors.surface` | `#FFFFFF` | Elevated editorial cards & sheets |
| Travertine Sand | `colors.surfaceLight` | `#F3EFE6` | Summary panels, stats bars, subtle chips |
| Botanical Sage | `colors.sage` | `#E6F0EB` | Manifesto & concierge quiz highlights |
| Abyssal Lagoon | `colors.secondary` | `#0F2D36` | Primary ink, mastheads, purchase dossier |
| Aegean Emerald | `colors.primary` | `#0B6E66` | Primary CTAs, active tabs, verified badges (WCAG AA+ > 6:1 on white) |
| Luminous Seafoam | `colors.mint` | `#A9F0DA` | Italic serif accents & highlights on dark lagoon surfaces |
| Sun-Baked Terracotta | `colors.terracotta` | `#C86446` | Warm editorial accents & favorites |
| Burnished Brass | `colors.gold` | `#C78A28` | Star ratings |
| Sand Hairline | `colors.border` | `#E5DFD2` | Subtle structural borders |

---

## Typography

- **Display / Editorial Serif (`VamoDisplay`):** Libre Caslon Display (`apps/mobile/assets/editorial/display.ttf`) — Hero titles, section headlines, itinerary titles, masthead titles.
- **UI & Body Sans (`VamoSans`):** DM Sans (`apps/mobile/assets/editorial/sans.ttf`) — Controls, metadata, chips, body copy, tabular prices.
- Loaded globally at `apps/mobile/app/_layout.tsx` so every screen and deep link renders with zero system-font fallback drift.

---

## Layout & Responsive Shell

- **Desktop / Wide Web (`>= 920px`):** `EditorialTopNav` masthead bar across all primary traveler tabs (`Home`, `Itineraries`, `Favorites`, `My Itineraries`, `Cart`, `Profile`, `Itinerary Detail`). Mobile bottom tab bar is hidden.
- **Max Content Containers:**
  - Discovery / Home / Browse Grid: `1360px` centered
  - Itinerary Detail Dossier: `960px` centered on ivory canvas
  - Browse Grid Breakpoints: 1 col (`< 720px`), 2 cols (`720–1079px`), 3 cols (`>= 1080px`)
- **Mobile (`< 920px`):** Warm ivory bottom tab bar with soft emerald active pill capsules.

---

## Anti-Patterns (Forbidden)

- Raw emojis used as UI icons (use Lucide via `Icons.tsx` or `Ionicons`)
- Low-contrast neon cyan buttons with white text
- Full-bleed edge-to-edge stretched cards on 1440px desktop viewports
- Hardcoded legacy navy `#1A3263` or bright `#28C9BF` overriding `theme.ts`
