# KodNest Premium Build System

**Design System v1.0**

## Design Philosophy

**Calm. Intentional. Coherent. Confident.**

- Calm: No visual noise, no unnecessary motion  
- Intentional: Every element has purpose; nothing decorative  
- Coherent: One mind designed it; no visual drift  
- Confident: Strong typography, clear hierarchy, generous whitespace  

**Avoid:** Flashy, loud, playful, hackathon-style, gradients, glassmorphism, neon colors, animation noise.

## Color System

Palette stays tight: background, primary text, brand accent, plus muted semantic green and amber. Borders and secondary text use alpha on primary text—no extra hues.

| Token | Hex | Usage |
|-------|-----|-------|
| `--color-bg` | `#F7F6F3` | Page background |
| `--color-text` | `#111111` | Primary text |
| `--color-accent` | `#8B0000` | Primary actions, emphasis |
| `--color-success` | `#2D5A27` | Success |
| `--color-warning` | `#8B6914` | Warning |
| `--color-surface` | `#FFFFFF` | Elevated surfaces (top bar, cards) |

## Typography

- **Headings:** Serif (`Source Serif 4`, Georgia stack), large sizes from tokens, generous letter-spacing.  
- **Body:** System sans stack, 16–18px equivalent, line-height 1.65–1.8, max width 720px for long copy.  

## Spacing

Only: **8, 16, 24, 40, 64px** (`--space-xs` through `--space-xl`).

## Global layout

Every page: **Top Bar → Context Header → Primary (70%) + Secondary (30%) → Proof Footer.** The Job Notification Tracker route shell currently uses a **simplified page** (sticky app header + main outlet) until those regions are composed per screen in a later step.

## Files in this package

| File | Role |
|------|------|
| `tokens.css` | CSS custom properties only |
| `kodnest-premium.css` | Layout + components (import after tokens) |
| `app-routes.css` | App shell: primary navigation, outlet, hamburger layout |
| `src/main.js` | Client-side routing for the shell only (no data or product logic) |
| `index.html` | SPA entry for the routed app |
| `preview.html` | Static layout reference (no client routing) |
| `package.json`, `vite.config.js` | Dev server and SPA build so `/dashboard` paths resolve |

## Job Notification Tracker — route shell

Run `npm install` then `npm run dev` and use the URL Vite prints. Paths such as `/dashboard` need the dev or preview server.

| Path | Placeholder title |
|------|-------------------|
| `/` | Home |
| `/dashboard` | Dashboard |
| `/saved` | Saved |
| `/digest` | Digest |
| `/settings` | Settings |
| `/proof` | Proof |

Primary navigation: **Dashboard · Saved · Digest · Settings · Proof**. The active link uses the accent color with a **2px bottom border** in the accent color. From **800px width downward**, links collapse behind a **hamburger** menu; **Escape** closes it.

## Interaction

Transitions: **150–200ms**, `ease-in-out`, no bounce or parallax. Shared **4px** radius and consistent hover (primary: slight opacity; secondary: light tint; quiet: border darkens).

---

*KodNest Premium Build System — one system, no drift.*
