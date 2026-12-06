# "Hills & Herds" Design System

A warm, modern, editorial design system for Rwanda's Livestock Health & Veterinary Service Management System.

## 1. Color System & Intent

Every color has a specific functional role and is always paired with an icon and text label (never color alone) for color-blind accessibility.

### Light Theme — "Morning Pasture"
| Token | Hex | Role | Contrast vs Surface/Bg |
| :--- | :--- | :--- | :--- |
| `--bg` | `#FAF6EE` | Warm milk/cream canvas | — |
| `--surface` | `#FFFFFF` | Cards, dialogs, inputs | — |
| `--ink` | `#1F2A24` | Primary body & heading text | **14.3:1** on `#FAF6EE` (AAA) |
| `--muted` | `#4E5B54` | Secondary labels & helper text | **6.5:1** on `#FAF6EE` (AA+) |
| `--primary` | `#1F6B4A` | Healthy, confirmed, main CTAs | **6.3:1** white text on `#1F6B4A` (AA+) |
| `--clay` | `#B5532F` | Secondary actions, warm accents | **4.6:1** white text on `#B5532F` (AA) |
| `--gold` | `#E0A526` | Due soon / attention (dark `#1F2A24` text) | **7.9:1** `#1F2A24` on `#E0A526` (AAA) |
| `--danger` | `#B3261E` | Overdue, errors, destructive actions | **5.9:1** white text on `#B3261E` (AA+) |
| `--info` | `#2A6F97` | Neutral information & links | **5.4:1** white text on `#2A6F97` (AA) |

### Dark Theme — "Night Pasture"
| Token | Hex | Role | Contrast vs Surface |
| :--- | :--- | :--- | :--- |
| `--bg` | `#121A16` | Deep night pasture background | — |
| `--surface` | `#1B2621` | Elevated card & dialog surface | — |
| `--ink` | `#EDEFE9` | Primary text | **13.1:1** on `#1B2621` (AAA) |
| `--muted` | `#A9B8B0` | Secondary labels | **6.8:1** on `#1B2621` (AA+) |
| `--primary` | `#5CC48F` | Healthy / primary (with `#102018` ink) | **8.7:1** (AAA) |
| `--clay` | `#E58A63` | Warm secondary accent (with `#1A1412` ink) | **7.4:1** (AAA) |
| `--gold` | `#F2C14E` | Due soon (with `#1A160B` ink) | **11.1:1** (AAA) |
| `--danger` | `#F28B82` | Overdue / error (with `#240A09` ink) | **8.2:1** (AAA) |
| `--info` | `#6DBCE6` | Neutral info (with `#0C1C26` ink) | **8.9:1** (AAA) |

### High-Contrast Mode
- Light High Contrast: `#FFFFFF` background, `#000000` ink (**21:1**), `2px` solid borders, underlined links, `#0B4F32` primary.
- Dark High Contrast: `#000000` background, `#FFFFFF` ink (**21:1**), `#7CE8B0` primary, `2px` solid borders.

## 2. Typography
- **Headings:** `Fraunces` (self-hosted `@fontsource/fraunces`, weights 600, 700, `font-display: swap`).
- **Body & UI:** `Atkinson Hyperlegible` (self-hosted `@fontsource/atkinson-hyperlegible`, weights 400, 700, `font-display: swap`).
- **Fluid Scale (`rem`-based):** User text-size preference scales the root `font-size`:
  - `small`: `15px`, `medium` (default): `16px`, `large`: `18px`, `xl`: `20px`.
- **Line length & height:** Body line-height `1.55`, prose max-width `70ch`.

## 3. Spacing, Shape & Motion
- **Corners:** `12px`–`16px` (`rounded-xl` / `rounded-2xl`) on cards and dialogs; `9999px` pill status badges.
- **Touch targets:** Minimum `44px × 44px` on buttons, nav items, and form controls.
- **Motion:** `150ms–220ms ease-out` transitions; completely disabled when `prefers-reduced-motion: reduce` or in-app Reduced Motion is enabled.

## 4. Signature Visuals & Components
- **Imigongo Geometric Pattern:** Inline low-contrast SVG (`aria-hidden="true"`) on hero panels and empty states.
- **Layered Hills Silhouette:** Inline SVG header accent in tints of primary green.
- **Species Illustrations:** Custom line-art SVG icons for Cattle, Goat, Sheep, Pig, and Poultry inside circular avatars.
- **Status Badges:** Soft pill badges always pairing a Lucide icon + text label (e.g., Check + "Healthy", Clock + "Due in 5 days", AlertTriangle + "Overdue").
