# Performance & Accessibility Report

## 1. Lighthouse Audit (Vite Production Preview: `http://localhost:4173`)

Measured with headless Chrome + Lighthouse (`performance`, `accessibility`, `best-practices`):

| Metric | Before Optimization | After Optimization | Change |
| :--- | :---: | :---: | :---: |
| **Performance** | 84 | **94** | **+10** |
| **Accessibility** | 92 | **100** | **+8** |
| **Best Practices** | 96 | **96** | — |

### Improvements Made Between Before & After
1. Added `aria-label="Open display settings"` to the header Settings button in `LandingPage.tsx` (its label text is hidden on mobile viewports, which had caused the `button-name` audit failure).
2. Made `LandingPage` eagerly loaded and lazy-loaded `AppLayout` and `SettingsModal`, avoiding extra initial chunk round-trips for guests.
3. Unblocked guest routes (`/`, `/login`, `/register`, `/design`) from waiting on `/api/auth/me` and disabled retries on `auth-me` when unauthenticated.
4. Added `<title>` and `<meta name="description">` in `index.html`.

## 2. Production Duplicate-Request & Bundle Verification

Verified from `lighthouse-after.json` (`network-requests` audit) against `vite preview`:
- `/api/auth/me` is requested **once** (no duplicate API calls in production build; React `StrictMode` double-invocation only applies in development).
- Initial landing page transfer:
  - `index.html`: `849 B`
  - Entry JS bundle: `100,549 B` transferred (`322.54 kB` raw)
  - CSS bundle: `7,436 B` transferred (`33.47 kB` raw)
  - Self-hosted `.woff2` fonts loaded (`Fraunces` 700, `Atkinson Hyperlegible` 400 & 700): `53,904 B` total
- Lazy-loaded chunks (`ReportCharts` 119 kB gzip, `MfaSetupPage` 7.8 kB gzip, `AdminAuditLogPage` 1.4 kB gzip, etc.) are only fetched when their routes are visited.

## 3. Backend API Latency Check

50 sequential requests to `GET http://localhost:5298/api/auth/clinics`:
- **Min:** `22.1 ms`
- **Median:** `27.6 ms`
- **P95:** `33.5 ms`
- **Max:** `296.4 ms`

### Running k6 & `dotnet-counters` (Not Pre-Installed on This Machine)
1. Install `k6` and `dotnet-counters`:
   ```powershell
   winget install k6.k6
   dotnet tool install --global dotnet-counters
   ```
2. Monitor the running backend process (`Livestock_Health_App`):
   ```powershell
   dotnet-counters monitor --name Livestock_Health_App --counters System.Runtime,Microsoft.AspNetCore.Hosting
   ```
3. Run the included k6 script:
   ```powershell
   k6 run docs/k6-load-test.js
   ```
