# 🐄 Livestock Health & Veterinary Service Management System (ISHYO CARE)

A centralized web application connecting livestock farmers, veterinarians, and administrators to modernize animal health monitoring, medical record-keeping, and veterinary service delivery in Rwanda.

[![.NET 10](https://img.shields.io/badge/.NET-10.0%20Web%20API-512BD4?logo=dotnet)](https://dotnet.microsoft.com/)
[![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-v4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-7.0-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![SQL Server](https://img.shields.io/badge/Database-SQL%20Server-CC2927?logo=microsoftsqlserver)](https://www.microsoft.com/sql-server)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)](https://vite.dev/)

---

## 📋 Table of Contents

- [Overview](#overview)
- [Key Features](#key-features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Database Schema](#database-schema)
- [Getting Started](#getting-started)
- [User Roles](#user-roles)
- [Team](#team)

---

## Overview

Livestock farming plays a vital role in Rwanda's agricultural economy, rural livelihoods, and food security. This platform replaces fragmented, paper-based processes with a centralized digital system for tracking animal health histories, scheduling veterinary consultations, monitoring vaccinations, and generating health reports.

### Objectives

1. **Digitize livestock registration** and maintain centralized animal medical histories.
2. **Connect farmers with veterinarians** through searchable clinic and vet directories.
3. **Streamline appointment scheduling** with status tracking for consultations.
4. **Track vaccinations, diagnoses, and treatments** including next-due dates.
5. **Support administrative oversight** with clinic management, vet verification, and audit logging.
6. **Deliver actionable insights** through livestock health and service analytics.

---

## Key Features

| Module | Capabilities |
| :--- | :--- |
| **Authentication & Security** | Registration, login, BCrypt password hashing, HTTP-only cookie sessions, TOTP Multi-Factor Authentication (QR code setup & verification), rate-limited auth endpoints, and CSRF header protection (`X-Requested-With`) |
| **Farm Management** | Register and manage farms aligned with Rwanda's administrative hierarchy (Province → District → Sector → Cell → Village) |
| **Livestock Tracking** | Register animals with tag numbers, species, breed, sex, date of birth, and full per-animal health history views |
| **Veterinary Directory** | Search and locate veterinarians and veterinary clinics |
| **Appointments** | Request, review, and manage veterinary appointments |
| **Health Records & Vaccinations** | Log diagnoses, treatments, case statuses, vaccination records, and upcoming due dates |
| **Reports & Analytics** | Interactive charts and dashboards powered by Recharts |
| **Admin & Audit Logs** | Manage users, clinics, and inspect system-wide activity via `AuditLogs` |

---

## Tech Stack

### Backend (`Livestock_Health_App`)
- **Framework:** ASP.NET Core Web API (`.NET 10.0`)
- **Data Access:** Microsoft SQL Server via `System.Data.SqlClient`
- **Security:** `BCrypt.Net-Next`, Cookie Authentication, custom TOTP MFA (`TotpService`), Rate Limiting, Security Headers
- **API Docs:** `Microsoft.AspNetCore.OpenApi` & `Swashbuckle.AspNetCore.SwaggerUI`
- **Auditing:** Centralized `AuditService`

### Frontend (`Livestock_Health_Frontend`)
- **Core:** React 19, TypeScript, Vite 8
- **Styling & Icons:** Tailwind CSS v4 (`@tailwindcss/vite`), `lucide-react`, Atkinson Hyperlegible & Fraunces fonts
- **Routing & State:** React Router v7, TanStack React Query v5
- **Forms & Validation:** React Hook Form, Zod, `@hookform/resolvers`
- **Visualization & Utilities:** Recharts, `qrcode.react`
- **Linting:** `oxlint`

### Database
- **RDBMS:** Microsoft SQL Server (`Livestock_Health_DB`)

---

## Project Structure

```text
Livestock_Health_Project/
├── Livestock_Health_Full.sql          # Full SQL Server schema & seed/setup script
├── Livestock_Health_App/              # ASP.NET Core Web API (.NET 10.0)
│   ├── Controllers/                   # API endpoints (Auth, Admin, Animals, Appointments, Dashboard, Farms, Reports, Vaccinations, Vets)
│   ├── Database/                      # Database sql files helpers
│   ├── Services/                      # AuditService & TotpService
│   ├── Properties/                    # launchSettings.json (http://localhost:5298)
│   ├── appsettings.json               # Connection strings & FrontendOrigins
│   ├── Livestock_Health_App.csproj    # Project dependencies
│   └── Program.cs                     # Middleware, Auth, CORS, Rate Limiting, OpenAPI
└── Livestock_Health_Frontend/         # React + Vite + TypeScript SPA
    ├── src/
    │   ├── api/                       # API client
    │   ├── components/                # Layout, charts, UI primitives, modals, badges
    │   ├── hooks/                     # Idle session & user preferences hooks
    │   ├── lib/                       # Validation schemas
    │   ├── pages/                     # Route pages (Dashboard, Animals, Farms, Appointments, Vaccinations, FindVet, Reports, Admin, Auth/MFA)
    │   └── types/                     # TypeScript API types
    ├── package.json                   # Frontend dependencies & scripts
    └── vite.config.ts                 # Vite dev server (port 5173) & /api proxy
```

---

## Database Schema

Defined in `Livestock_Health_Full.sql` for SQL Server (`Livestock_Health_DB`):

- **`Clinics`** — Veterinary clinic profiles and locations
- **`Users`** — Farmer, Veterinarian, and Administrator accounts (including credentials & MFA state)
- **`Farms`** — Registered farms linked to farmers and administrative locations
- **`Animals`** — Livestock profiles linked to farms
- **`Appointments`** — Scheduled consultations between animals/farmers and veterinarians
- **`HealthRecords`** — Diagnoses, treatments, and case statuses
- **`Vaccinations`** — Vaccine logs and next-due tracking
- **`AuditLogs`** — System-wide audit trail for sensitive actions

---

## Getting Started

### Prerequisites

- [.NET 10 SDK](https://dotnet.microsoft.com/download/dotnet/10.0)
- [Node.js](https://nodejs.org/) (with `npm`)
- [Microsoft SQL Server](https://www.microsoft.com/sql-server) (e.g., SQL Server Express or Developer Edition)

### 1. Set Up the Database

1. Open SQL Server Management Studio (SSMS) or `sqlcmd`.
2. Execute `Livestock_Health_Full.sql` to create `Livestock_Health_DB` and its tables.
3. Update the `DefaultConnection` string in `Livestock_Health_App/appsettings.json` (or `appsettings.Development.json`) to match your SQL Server instance:

```json
{
  "ConnectionStrings": {
    "DefaultConnection": "Data Source=YOUR_SERVER\\SQLEXPRESS;Initial Catalog=Livestock_Health_DB;Integrated Security=True;Encrypt=False;TrustServerCertificate=True"
  }
}
```

### 2. Run the Backend API

```bash
cd Livestock_Health_App
dotnet restore
dotnet run
```

- The API starts on **`http://localhost:5298`**.
- In Development mode, Swagger UI is available at **`http://localhost:5298/swagger`**.

### 3. Run the Frontend

In a new terminal:

```bash
cd Livestock_Health_Frontend
npm install
npm run dev
```

- The frontend starts on **`http://localhost:5173`** and automatically proxies `/api` requests to `http://localhost:5298`.

#### Available Frontend Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Type-check with `tsc -b` and build for production |
| `npm run lint` | Run `oxlint` across the frontend codebase |
| `npm run preview` | Preview the production build locally |

---

## User Roles

| Role | Responsibilities |
| :--- | :--- |
| **Farmer** | Register farms and livestock, view animal health histories, find veterinarians, and request appointments |
| **Veterinarian** | Manage appointments, record diagnoses and treatments, log vaccinations, and generate health reports |
| **Administrator** | Manage user accounts, administer clinics, review system reports, and inspect audit logs |

---

## Team

- **MUHETO RUTAYISIRE JESS**
- **MONTELL EDMOND REEVES**
- **MUTABONWA SHARON**
- **NDAGIJIMANA CEDRIC**
- **UWITONZE PACIFIC**
- **INDERE Neree**
