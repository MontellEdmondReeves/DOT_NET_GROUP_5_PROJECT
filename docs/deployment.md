# Hosting & Deployment Architecture

## 1. Deployment Layout

```
[ Browser ]
    |
    +---> Static Frontend (Azure Static Web Apps / Cloudflare Pages / Netlify)
    |       https://app.livestockhealth.rw
    |       Serves Vite dist/ (HTML, JS, CSS, self-hosted fonts)
    |
    +---> API Backend (Azure App Service / Render / IIS on Windows Server)
            https://api.livestockhealth.rw  (or same-site proxy /api -> API)
            |
            v
      Managed SQL Server (Azure SQL Database with TDE enabled by default)
      Private VNet / Firewall restricted to API outbound IPs only (never public)
```

## 2. Cross-Origin Cookies & HTTPS

- **Option A — Same-site (Recommended):** Host frontend at `https://livestockhealth.rw` and proxy `/api/*` to the API (or use `api.livestockhealth.rw` + `app.livestockhealth.rw` with `SameSite=Lax` or `SameSite=None`).
- **Option B — Separate domains:** Set `Auth__CookieSameSite=None` in API environment variables (`appsettings.Production.json` defaults to `None`). The backend enforces `CookieSecurePolicy.Always`, `HttpOnly=true`, `UseHsts()`, and `UseHttpsRedirection()` outside Development.
- Set `FrontendOrigins__0=https://app.livestockhealth.rw` so CORS allows `AllowCredentials()` only for the real frontend origin.
- Set `VITE_API_BASE_URL` (or reverse-proxy `/api` on static host, e.g. `_redirects` / `staticwebapp.config.json`) so `/api/*` calls reach the hosted API.

## 3. Environment Configuration & Secrets

Never commit production connection strings or secrets to Git. Configure via host environment variables or Key Vault / User Secrets:

- `ASPNETCORE_ENVIRONMENT=Production`
- `ConnectionStrings__DefaultConnection=Server=...;Database=Livestock_Health_DB;User Id=...;Password=...;Encrypt=True;TrustServerCertificate=False;`
- `FrontendOrigins__0=https://app.livestockhealth.rw`
- `Auth__CookieSameSite=None` (or `Lax` if using a same-origin `/api` proxy)

## 4. Data at Rest

- Enable **Transparent Data Encryption (TDE)** on Azure SQL / SQL Server to encrypt database files and backups at rest.
- Consider **Always Encrypted** for sensitive columns such as `Users.phone` and `Users.mfa_secret` in production.

## 5. Deployment Checklist

- [ ] Run `Livestock_Health_DB.sql`, `UpgradeAppointmentDuration.sql`, `UpgradeVeterinarianVerification.sql`, and `UpgradeSecurityAndIndexes.sql` on the managed SQL database.
- [ ] Configure `ConnectionStrings__DefaultConnection` and `FrontendOrigins__0` in API host environment variables (not in `appsettings.json`).
- [ ] Verify HTTPS certificate is active on both frontend and API (`UseHsts`, `UseHttpsRedirection`).
- [ ] Verify login + 2FA challenge + `X-Requested-With` CSRF header work end-to-end across hosted origins.
- [ ] Build frontend (`npm run build`) and deploy `dist/` with SPA fallback (`index.html` on 404).
- [ ] Confirm database firewall blocks public IPs and only accepts connections from the API server.
