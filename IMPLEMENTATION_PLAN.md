# OBSIDRAX — Codebase Audit, Architecture Review & Implementation Plan

> **Scope & Purpose:** This document provides an independent technical audit of all uploaded OBSIDRAX / legacy `givemedollars` files, flags critical security, compliance, and specification defects verified directly in the code, presents architectural recommendations (including where to improve upon the initial stack proposal), and lays out a phased implementation roadmap.

---

## 1. Complete Inventory of Analyzed Files

| Artifact | Path / Contents | Role & Current State |
| :--- | :--- | :--- |
| **Member UI Prototype** | `obsidrax_premium_dashboard.html` (1,002 lines, ~164 KB total, ~72 KB inline CSS) | Client-side single-file SPA with no API calls (all state in memory). Contains login + 8-step signup wizard (with interactive 3D wallet card), splash/celebration animations, dark/midnight theme, and final informational-only pages (`Parrot Lab`, `Team Network`, `Promo Centre`, `Team Rewards`, `Lucky Draw`) plus disabled deposit/withdrawal stubs. |
| **Admin Console Prototype** | `obsidrax-admin.html` (1,376 lines, ~204 KB total, ~55 KB inline CSS) | Client-side single-file admin dashboard with deterministic seeded mock data (`38` users, `204` transactions, `6` promo codes, `3` giveaways, `8` support tickets, `4` announcements, audit log, `3` admin team members). Supports `12` sections across `6` nav groups, `3` RBAC roles (`Owner`, `Finance`, `Support`), light/dark themes, `Ctrl+K` command palette, SVG charts, and CSV/JSON exports. `Parrot Lab` and `Team Network` are strictly read-only informational views. |
| **Legacy Archive** | `project.zip` (~1.48 MB) | Contains two distinct sub-projects:<br>1. `givemedollars/admin/` — small static HTML/CSS/JS e-commerce-style template stub (`dashboard`, `users`, `products`, `orders`, `settings`) using `alert()` placeholders; not connected to any backend.<br>2. `givemedollars/walletboard/` — PHP + MySQL member app ("Wallerboard") implementing real DB mutations for wallets, bank-transfer deposits with receipt uploads, investment plans, daily profit crediting, withdrawals, and 4-level referral commissions, plus 13 bundled receipt PNGs in `uploads/transaction_photos/`. |
| **Workspace Placeholder** | `index.htm` (0 bytes) | Empty placeholder file in the project root. |
| **Environment File** | `.env.local` (1,502 bytes) | Environment config from another project (`GSS Collection` / `appName=jewellerycalc`, DB `/gss_collection`). Configures **NextAuth** (`NEXTAUTH_SECRET`, `NEXTAUTH_URL`), **MongoDB Atlas** (`MONGODB_URI` on replica set `atlas-oi643h-shard-0`), bootstrap owner credentials (`ADMIN_EMAIL`, `ADMIN_PASSWORD`), and **Cloudinary** (`CLOUDINARY_*`, `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`). |

### 1.1 `.env.local` Security & Architecture Findings

Inspecting `.env.local` revealed both the exact target deployment stack and several urgent security risks:

1. **Live Credentials Exposed in Plaintext:** `.env.local` contains active-looking secrets for `MONGODB_URI`, `NEXTAUTH_SECRET`, `ADMIN_PASSWORD`, and `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET`. Never commit `.env.local` to git (enforce via `.gitignore`), and rotate every secret before production use.
2. **Cross-Project Database Collision Risk:** `MONGODB_URI` currently points to `/gss_collection` (`GSS Collection` store) using `authSource=admin`. OBSIDRAX **must** use its own isolated database (e.g., `/obsidrax`) and a dedicated least-privilege database user (`readWrite` on `obsidrax` only) so OBSIDRAX seeds/migrations can never touch or overwrite `gss_collection`.
3. **Cloudinary Access Control for Private Documents:** `.env.local` uses Cloudinary for `gss/products` (public product photos). For OBSIDRAX, any sensitive upload (such as future receipt proofs or KYC files) **must** use `type: 'authenticated'` (or `'private'`) with server-signed expiring URLs—never public URLs.
4. **Deployment Stack Alignment (Next.js on Vercel):** `NEXTAUTH_*` and `NEXT_PUBLIC_*` confirm a **Next.js App Router + NextAuth + MongoDB Atlas (Mongoose) + Cloudinary + Vercel** architecture. The implementation therefore uses a unified Next.js App Router codebase at the project root (next to `.env.local`) rather than separate Vite + Express servers, while retaining clean `src/lib/` + `src/components/` boundaries, build-time Tailwind CSS v4, Zod validation, server-side RBAC, and the Phase 5 compliance gate.
5. **Bootstrap Admin Hygiene:** Using `ADMIN_EMAIL` / `ADMIN_PASSWORD` is acceptable **only** when `0` admin users exist in the database, must immediately store an `Argon2`/`bcrypt` hash with `mustChangePassword: true`, and `ADMIN_PASSWORD` must be deleted from Vercel once the owner account is initialized.

---

## 2. Critical Findings: Security, Code Defects & Business-Model Gate

### 2.1 Urgent Security Vulnerabilities in Legacy PHP (`project.zip`)

Every finding below was verified directly in `givemedollars/walletboard/`:

| Severity | Finding | Exact Evidence in Code | Impact & Immediate Action |
| :--- | :--- | :--- | :--- |
| **CRITICAL** | **Authentication Backdoor** | `auth.php:100`: `if ($username === 'admin' \|\| password_verify($password, $row['password']))` | Any attacker entering `admin` as the username logs in with **any password**. Take any live deployment offline or patch immediately. |
| **CRITICAL** | **Unauthenticated Profit Cron** | `process_daily_earnings.php` has no CLI check, session check, or secret token. | Anyone hitting the URL executes `UPDATE wallets SET balance = balance + ...`. Furthermore, it lacks `FOR UPDATE` row locking on `investment_profits`, allowing concurrent requests to double-credit profits. |
| **CRITICAL** | **Withdrawal Race & Missing Balance Hold** | `pages/withdraw.php` fetches `$current_balance` outside any transaction, has no `beginTransaction()` or `FOR UPDATE`, and never deducts/locks wallet balance when creating a `pending` request. | Users can submit unlimited overlapping withdrawal requests against the same wallet balance. |
| **HIGH** | **Hardcoded DB Credentials** | `config/Database.php` + **11** inline `new PDO("mysql:host=localhost;dbname=walletboard", "root", "")` calls across `deposit.php` (3), `investment.php` (3), `referral.php` (1), `withdraw.php` (3), `process_daily_earnings.php` (1) (**12** total). | Root DB access with empty password; credentials are duplicated across presentation pages. |
| **HIGH** | **Forced Error & SQL Disclosure** | `.htaccess` enables `php_flag display_errors on`; `deposit.php`, `investment.php`, `withdraw.php`, and `process_daily_earnings.php` force `display_errors = 1` and echo `$e->getMessage()`. | Leaks internal paths, SQL schema, and stack traces to end users. |
| **HIGH** | **Missing CSRF on `quick_invest`** | `pages/investment.php:75-105` processes `$_POST['quick_invest']` with no CSRF validation (unlike `submit_investment` at line 114). | Allows cross-site request forgery to drain wallet balance into investments. |
| **HIGH** | **Investment Balance Race & Broken Profit Schedule** | `pages/investment.php:176` queries `wallets.balance` inside a transaction without `FOR UPDATE`; lines `226-232` only insert a single `+1 day` row ("for testing") instead of the full schedule. | Concurrent investments can overdraw balances; multi-day schedules are incomplete. |
| **HIGH** | **Insecure File Uploads & Potential PII Exposure** | `pages/deposit.php:62-88` checks file extension only (`jpg/jpeg/png/gif/pdf`), performs no MIME/magic-byte validation (`finfo`/`getimagesize`) or server-side size check, saves predictable names (`deposit_<time>_<uid>.<ext>`) inside public `uploads/transaction_photos/`. | Risk of malicious uploads and enumerable receipt URLs. **Important:** `project.zip` includes 13 receipt PNGs—if these are real payment proofs, remove them from archives and scrub repository history immediately. |
| **MEDIUM** | **Broken Wiring & Stubs** | • `auth.php:234` calls `processReferralCommission()` with 5 arguments without `require_once 'includes/referral-functions.php'` (whose signature takes 4 arguments).<br>• `investment.php` inserts `transactions.transaction_id`, while `referral-functions.php` inserts `transactions.reference_id`.<br>• `index.php` `$allowed_pages` omits `'referral'`, while `pages/investment.php` uses a broken relative include path (`../includes/referral-functions.php`).<br>• 5 files are 0 bytes (`app-download.php`, `data.php`, `help.php`, `settings.php`, `summary.php`); `wallets.php`, `report.php`, and `dashboard.php` are static/stub placeholders. | Legacy PHP codebase is partially broken and **should not be ported line-by-line**—only domain concepts and valid UI patterns should be migrated cleanly. |

---

### 2.2 Front-End-Only Security & Layering Issues in New Mockups

1. **Client-Side-Only Enforcement (`obsidrax-admin.html`, `obsidrax_premium_dashboard.html`):**
   - Admin RBAC (`can()`, `guard()`), demo logins (`admin`/`admin123`, `demo`/`demo123`), OTP (`OTP_CODE = '123456'`), referral code (`REFOK = c => c === '1'`), and 2FA toggle (`Demo setting`) exist only in browser JS. All security boundaries must be rebuilt server-side.
   - Manual wallet adjustments (`adjust()`) and transaction settlements (`settle()`) in a real financial system require server-side double-entry ledger entries, idempotency keys, and dual-approval (maker-checker) controls for manual credits.
2. **Duplicate / Shadowed Code in `obsidrax_premium_dashboard.html`:**
   - The file contains **5 stacked CSS override sections** and **multiple overridden `P.*` page definitions** (`P.dashboard` defined 4 times; `P.investment` and `P.referral` defined 3 times; `P.deposit` and `P.withdraw` defined twice).
   - It also contains conflicting copy across layers (`12%` vs `11/4/3/2/1%` referral rates; `1,000 PKR` vs `350 PKR` minimum plan amounts). During migration, treat the final block (lines `966–999` + `Parrot Lab` / `Team Network` specs) as the visual reference and discard shadowed blocks.

---

### 2.3 Specification Bugs in the Parrot Tiers

Observed identically in `PLANS` (`obsidrax_premium_dashboard.html:565-570`) and `PARROTS` (`obsidrax-admin.html:1292-1297`):

| Tier | Configured Range (PKR) | Sample Daily Rate | Cycle | Defect |
| :--- | :--- | :--- | :--- | :--- |
| **Parrot 01** | `350 – 9,950` | `5.0%` | `30 days` (`150%`) | — |
| **Parrot 02** | `10,550 – 49,550` | `6.5%` | `30 days` (`195%`) | **Gap:** `9,951 – 10,549 PKR` fits no tier. |
| **Parrot 03** | `50,000 – 350,000` | `7.5%` | `30 days` (`225%`) | **Gap:** `49,551 – 49,999 PKR` fits no tier. |
| **Parrot 04** | `350,000 – 1,555,550` | `8.5%` | `30 days` (`255%`) | **Overlap:** Exactly `350,000 PKR` satisfies both Parrot 03 and Parrot 04. |

If tier ranges are ever used in simulation or product logic, make bounds contiguous and half-open (`[min, max)`) or distinct (`350–9,999`, `10,000–49,999`, `50,000–349,999`, `350,000–1,555,550`).

---

### 2.4 Business Model & Regulatory Compliance Gate (Mandatory Hold)

- **Observed Pattern:** Fixed guaranteed returns of **5% to 8.5% per day for 30 days (`150%–255%` monthly)** combined with **4-level (`12/6/3/2%`)** or **5-level (`11/4/3/2/1%`)** referral commissions on downline deposits—with **no underlying external revenue-generating product or service**—follows the structure of a **Ponzi / pyramid / deceptive MLM scheme**.
- **Jurisdiction & Law:** The PKR currency and Pakistani bank workflows (`HBL`, `UBL`, `MCB`, `Allied Bank`, `Bank Alfalah`, `Standard Chartered`, `Faysal Bank`) place real-money operations under Pakistan's **SECP Companies (Prohibition of Unlawful Activities) Regulations, 2026** and **Section 301 / Section 512(2) of the Companies Act, 2017**, which prohibit Ponzi schemes, pyramid schemes, deceptive MLM, and unauthorized deposit-taking (including online platforms), regardless of `"demo only"` disclaimers in the UI.
- **Hard Boundary in This Plan:**
  - **Held Back:** This plan **excludes** building a live fixed daily-ROI crediting job (`150%–255%`) or multi-level deposit-commission payout engine.
  - **Allowed Modes:**
    1. **Mode A — Informational / Simulation Showcase Only:** `Parrot Lab` and `Team Network` remain strictly informational/read-only (as implemented in `obsidrax-admin.html`) or clearly sandboxed virtual-credit simulations with **no real money**, no payment collection, and no real payouts.
    2. **Mode B — Licensed Real-Money Platform:** Only build live wallets, deposits, and withdrawals (Phase 5) after confirming the actual licensed revenue-generating business model (e.g., merchant services, SaaS fees, regulated EMI/escrow) and obtaining legal clearance—replacing fixed-yield and deposit-MLM payouts entirely.

---

## 3. Architectural Analysis & Best Recommendations

Before starting implementation, here are three critical architectural improvements over the initial draft defaults:

### 3.1 Database Choice: MongoDB Atlas (Aligned with `.env.local`) vs. PostgreSQL
- **Stack Alignment:** Because `.env.local` provisions **MongoDB Atlas** (`atlas-oi643h-shard-0` replica set) and **Next.js + NextAuth**, the implemented codebase uses **Mongoose** with serverless connection caching (`globalThis`) and explicit database-name isolation (blocking writes to `gss_collection`).
- **Financial Ledger Caveat:** If real-money modules (Phase 5) are ever cleared legally, MongoDB Atlas replica-set multi-document ACID transactions, integer paisa fields (`Math.round`), unique `idempotencyKey` indexes, and an immutable append-only `LedgerEntry` collection are mandatory—or migrate the financial ledger service to PostgreSQL (`BIGINT` + `SELECT ... FOR UPDATE`).

### 3.2 Tailwind CSS Strategy: Vite Build-Time vs. Tailwind CDN
- **Critical Observation:** Loading `<script src="https://cdn.tailwindcss.com/3.4.17">` inside a **Vite + React** app introduces unnecessary runtime JS compilation, FOUC (flash of unstyled content), and CSP friction (`unsafe-inline`), only to be removed later.
- **Recommendation:**
  - **In Vite + React apps (`apps/web`, `apps/admin`):** Install `tailwindcss` directly into the Vite build from **Phase 1** (`@tailwindcss/vite` or `postcss` + `tailwindcss`). Keep CSS custom properties (`--bg`, `--card`, `--primary`, `--text`, `--border`, etc.) in `packages/ui` mapped to Tailwind theme colors so light/dark theming matches `obsidrax-admin.html` with zero runtime overhead.
  - **Only use Tailwind CDN (`3.4.17` pinned)** if creating standalone, no-build static HTML prototypes—never inside a Vite app. When using CDN for static prototypes, keep class names as full literal strings (lookup maps like `{ ok: 'bg-emerald-500/15 text-emerald-700' }`, never `` `bg-${color}-100` ``) so classes port cleanly to a static build.

### 3.3 Monorepo & Clean Adapter Boundary
Use a `pnpm` workspace monorepo with strict API contracts (`packages/shared`) so frontend phases can build and test completely against an in-memory `MockAdapter` before connecting the real backend in Phase 4:

```text
obsidrax/
├── apps/
│   ├── web/                  # Member web/mobile-first app + public landing (React + Vite + Tailwind)
│   └── admin/                # Admin operations console (React + Vite + Tailwind)
├── packages/
│   ├── ui/                   # Design tokens (light/dark CSS vars), Button, Card, DataTable, Drawer,
│   │                         # Dialog, Toast, Badge, FormField, CommandPalette, SVG Charts
│   ├── shared/               # Zod schemas, TypeScript DTOs, RBAC permission map, paisa formatters
│   └── api-client/           # Typed REST client + MockAdapter (Phases 1–3) / HttpAdapter (Phase 4+)
├── server/                   # Node.js + TypeScript + Fastify/Express + PostgreSQL (Prisma/Drizzle)
└── docs/                     # OpenAPI spec, ERD, security runbook, compliance sign-off
```

---

## 4. Target Security & Engineering Baseline (Non-Negotiable Across All Phases)

1. **Zero Direct DB Access from Clients:** Both `apps/web` and `apps/admin` talk exclusively to `server/` over HTTPS JSON APIs.
2. **Authentication & Sessions:** Password hashing with **Argon2id** (`argon2`); `httpOnly`, `Secure`, `SameSite=Lax` cookie sessions or short-lived JWT + opaque refresh-token rotation with revocation; mandatory **real TOTP 2FA** (`speakeasy` / `otplib`) for all admin roles; real **server-side hashed OTP** (short TTL, max 5 attempts, per-IP/account rate limits) for member verification.
3. **Server-Side RBAC:** Re-implement `owner`, `finance`, and `support` permissions on every API route middleware—never trust client UI visibility.
4. **Input Validation & HTTP Hardening:** Validate all request bodies, params, and query strings with **Zod**; enforce `helmet`, strict `CORS` allowlists, rate limiting (auth, OTP, upload, admin actions), CSRF protection on cookie-auth mutations, and generic safe error responses (no stack traces or SQL errors exposed).
5. **Currency & Ledger Integrity:** Store all monetary values as **integer paisa** (`1 PKR = 100 paisa`, `BIGINT`)—never floating point. Represent balance changes via an immutable double-entry ledger with `idempotency_key` constraints.
6. **Private Media Uploads:** Validate uploads by MIME magic bytes (`file-type`), size cap (`<= 5 MB`), and re-encoding/stripping EXIF; generate UUID filenames; store in private object storage (S3/R2/MinIO); serve to authorized admins via short-lived **signed URLs** (never a public `uploads/` folder).
7. **Immutable Audit Trail:** Log every admin mutation, login, role change, approval/rejection, and export to an append-only `audit_logs` table with actor ID, IP, user-agent, target ID, before/after state, and timestamp.
8. **Clean Production Build:** Zero hardcoded demo passwords (`admin123`, `demo123`), zero hardcoded OTPs (`123456`), and zero PII/receipt images committed in git.

---

## 5. Phased Implementation Plan

### Phase 0 — Decisions, Hygiene & Legacy Cleanup
- [ ] **Decision Gate:** Confirm whether OBSIDRAX is **Mode A (Informational / Portfolio / Sandbox Demo)** or **Mode B (Live Licensed Platform)** and define the real revenue-producing product if Mode B.
- [ ] **Legacy Security Hygiene:** Ensure `givemedollars/walletboard` is not deployed publicly; inspect and purge the 13 receipt PNGs in `project.zip` if they contain real user data; delete or replace the empty `index.htm` placeholder when initializing the new repo.
- [ ] **Spec Consolidation:** Reconcile discrepancies between `obsidrax_premium_dashboard.html` and `obsidrax-admin.html` (remove shadowed code concepts, confirm `Parrot Lab` and `Team Network` remain informational-only, and fix the `9,951–10,549` / `49,551–49,999` / `350,000` tier range overlaps if used in simulation).
- **Exit Criteria:** Signed-off product mode decision, finalized feature scope, and clean git repository with zero legacy credentials or test receipts.

---

### Phase 1 — Monorepo Foundation, Design Tokens & Shared UI Kit
- [ ] Initialize workspace (`pnpm-workspace.yaml`), TypeScript configs, ESLint/Prettier, and Vite + React apps (`apps/web`, `apps/admin`).
- [ ] Configure build-time Tailwind CSS with OBSIDRAX CSS variables (`--bg`, `--card`, `--light`, `--border`, `--text`, `--gray`, `--primary`, `--ok-*`, `--wait-*`, `--bad-*`, `--info-*`) supporting both **Light** and **Dark** themes (`html.dark` / `[data-theme="dark"]`).
- [ ] Build `packages/ui` matching the UX quality of `obsidrax-admin.html`:
  - `AppShell` (responsive sticky sidebar with animated indicator + mobile drawer + sticky glass topbar),
  - `DataTable` (sortable headers, bulk checkboxes, pagination, mobile stacked-card fallback),
  - `Drawer`, `ModalDialog`, `Toast`, `Badge`, `StatusChip`, `SegmentedControl`, `FormField`, `CommandPalette` (`Ctrl+K`),
  - Accessible SVG chart primitives (`Sparkline`, `GroupedBarChart` with table-view toggle, `DonutChart`, `OutcomeStack`).
- [ ] Build `packages/shared` (Zod schemas, `formatPaisa()`, RBAC capability map) and `packages/api-client` with a deterministic `MockAdapter` seeded like `obsidrax-admin.html`.
- **Exit Criteria:** Both apps boot with shared tokens/UI kit, theme toggle, responsive shells, and passing component unit tests.

---

### Phase 2 — Admin Console (`apps/admin`, Mock-Backed)
Port all **12 sections** from `obsidrax-admin.html` into modular React routes backed by `packages/api-client` (`MockAdapter`):
1. **Batch 1 (Core Admin & Neutral Operations):**
   - `Users` (search, status filters, sorting, bulk activate/suspend/delete, user detail drawer, internal notes),
   - `Support tickets` (split inbox, priority/status filters, threaded replies, canned responses, `Ctrl+Enter` send),
   - `Announcements` (live preview composer, audience & pin controls, publish/unpublish),
   - `Promo codes` (create/duplicate/pause/redemption history + live eligibility tester),
   - `Giveaways` (free-entry policy enforcement, entrant drawer, animated random winner draw + replacement),
   - `Audit log` (searchable/filterable action history + CSV export),
   - `Settings` (5 tabs: General, Limits & fees, Security/TOTP 2FA setup UI, Team & RBAC matrix, Appearance & export).
2. **Batch 2 (Reference / Informational Modules):**
   - `Parrot Lab` (read-only tier cards + comparison table, clearly labeled `Information only`),
   - `Team Network` (read-only 5-level rate display + visual hierarchy tree + level table, clearly labeled `Information only`).
3. **Batch 3 (Operational Views):**
   - `Dashboard` (KPI cards with sparklines, net flow chart, pending queue, quick actions, settings summary),
   - `Analytics` (period toggle, bank share donut, outcome stacks, top depositors),
   - `Transactions` (Deposits/Withdrawals queue, receipt preview drawer, approve/payout-ref/reject flows).
- **Exit Criteria:** All 12 admin routes functional with `Owner`/`Finance`/`Support` preview roles, keyboard navigation, responsive mobile layouts, and zero console errors.

---

### Phase 3 — Member Web & Mobile-First App (`apps/web`, Mock-Backed)
Port the non-shadowed final member experience from `obsidrax_premium_dashboard.html`:
- [ ] **Public & Auth Flows:** Landing overview, Login, and Multi-step Signup wizard (username check, profile, email/phone OTP input, password strength meter, terms acceptance, interactive wallet card).
- [ ] **Member Shell & Core Screens:**
  - Command Dashboard (core summary, metric tiles, 9-tile function grid, announcements banner),
  - Activity / Transaction History (type & date-range filters),
  - Wallet Overview & Analytics / Summary,
  - Promo Centre (code entry & validation against `MockAdapter`),
  - Team Leader Milestones & Free Lucky Draw entry preview (no paid entry),
  - Informational `Parrot Lab` & `Team Network` views (strictly display/simulation only),
  - Profile, Light/Dark Appearance & Motion settings, and Help / FAQ + Support ticket submission.
- [ ] *(Deposit & Withdrawal screens remain disabled/sandboxed until Phase 5 gate is cleared.)*
- **Exit Criteria:** Complete member navigation, responsive mobile-first layout (`390px` up to desktop), and end-to-end mock flows verified.

---

### Phase 4 — Real Backend (`server/`) for Neutral Modules & Mock Swap
Implement the Node.js + TypeScript API and database schema for all non-monetary / neutral features:
- [ ] **Auth & Session Service:** Argon2id password hashing, `httpOnly` refresh-token rotation, rate-limited email/SMS OTP verification (hashed OTP in DB/Redis with TTL), and mandatory TOTP 2FA for admins.
- [ ] **RBAC & Admin Audit Middleware:** Enforce `owner`, `finance`, `support` permissions server-side and automatically write `audit_logs` on every privileged mutation.
- [ ] **Neutral Domain APIs + Zod Validation:**
  - Users profile & status management (excluding direct balance mutation until Phase 5),
  - Support tickets & replies,
  - Announcements (published + pinned filtering for `apps/web`),
  - Promo codes (atomic `used_count < limit` enforcement and per-user redemption checks),
  - Free giveaways (cryptographically random winner selection via `crypto.randomInt` + audit recording),
  - Platform settings & informational tier/network config endpoints.
- [ ] Swap `packages/api-client` from `MockAdapter` to `HttpAdapter` for all neutral modules.
- **Exit Criteria:** API integration tests pass against PostgreSQL; both React apps run live against `server/` for all neutral features with zero demo credentials in code.

---

### Phase 5 — Financial & Wallet Modules (GATED — Blocked Pending Phase 0 Decision)

> **Gate Condition:** Do **not** implement real-money processing in this phase until the product model is confirmed as legally compliant (either sandbox simulation with virtual credits in Mode A, or a licensed real-money product with legal sign-off in Mode B). **Fixed high-yield daily payouts (`5%–8.5%/day`) and multi-level deposit commissions (`11/4/3/2/1%` or `12/6/3/2%`) remain excluded for real funds.**

If cleared for a compliant real-money or sandbox ledger:
1. **Double-Entry Ledger Schema:** `wallets` (`balance_paisa BIGINT CHECK >= 0`, `held_paisa BIGINT CHECK >= 0`) + immutable `ledger_entries` (`debit_account`, `credit_account`, `amount_paisa`, `idempotency_key UNIQUE`, `reference_type`, `reference_id`).
2. **Deposits & Receipt Storage:** Upload receipts via pre-signed URLs to private object storage with magic-byte validation (`<= 5 MB`); admin approval runs inside a serializable/row-locked DB transaction (`SELECT ... FOR UPDATE`) with idempotency protection and fee computation in integer paisa.
3. **Withdrawals:** Atomic reservation (`balance_paisa -= amt`, `held_paisa += amt`) inside `SELECT ... FOR UPDATE` at request time; admin payout settles `held_paisa` with external bank reference, or rejection atomically returns `held_paisa` to `balance_paisa`.
4. **Dual-Approval Manual Adjustments:** Any manual admin credit/debit above threshold requires a second Finance/Owner approval and mandatory audit reason.

---

### Phase 6 — Testing, Hardening, Production Build & Launch
- [ ] **Automated Tests:**
  - `server`: Unit + integration tests (Vitest/Supertest) covering auth, OTP rate limits, RBAC denial paths (`403`), upload validation, promo redemption concurrency, and (if enabled) ledger invariants / withdrawal race tests.
  - `apps/web` & `apps/admin`: Playwright end-to-end tests across desktop (`1280×800`) and mobile (`390×844`) viewports in both light and dark themes.
- [ ] **Asset & Build Hardening:** Verify production Vite builds output purged static CSS (no Tailwind CDN script), self-host or pin/SRI external fonts/icons, configure strict CSP, `HSTS`, `X-Content-Type-Options`, and CORS allowlists.
- [ ] **Deployment & Observability:** CI/CD pipeline (`lint`, `typecheck`, `test`, `build`), automated DB backups, structured JSON logging (Pino) with PII redaction, error tracking, and health-check monitoring.

---

## 6. Immediate Next Question to Unblock Phase 0 & Phase 5

Before starting Phase 1 implementation, confirm:
1. **Target Mode:** Is OBSIDRAX a **UI demo / portfolio / sandbox project** (Mode A — no real money) or a **live production platform** (Mode B — if so, what legitimate, licensed business/service backs user balances and revenue)?
2. **Stack Preferences:** Confirm whether you prefer **PostgreSQL + Prisma/Drizzle** (recommended for wallet/ledger safety) vs. **MongoDB Atlas + Mongoose**, and **Email OTP** vs. **SMS OTP** for member verification.

---

## 7. Current Implementation & Verification Status

Implemented as a unified **Next.js 16 App Router + Tailwind CSS v4 + NextAuth v4 + Mongoose + Zod** application in this workspace:

- **Completed Production Scope:**
  - App routes: `/` (landing overview), `/login` (NextAuth + TOTP), `/signup` (3-step wizard with live username check + 3D interactive wallet card, **OTP removed**), `/dashboard` (complete member console with mobile bottom nav, slide-out drawer, All Wallets, Deposit with Cloudinary receipt upload, Withdraw with atomic balance hold, History, Report, Summary, Promo Centre check/redeem, Lucky Draw, Parrot Lab calculator showcase, Team Network referral tracker, Support, Settings, Help), `/admin` (full 12-section admin console with live financial charts, bank donuts, deposit/withdrawal review drawer & authenticated receipt viewer, owner wallet adjustment tool, confetti giveaway draws, TOTP 2FA, team RBAC, audit logs, settings).
  - Real backend API routes under `src/app/api/**` backed by MongoDB Atlas (`/obsidrax`, isolated from `gss_collection`) with an automatic sandbox fallback when unconfigured:
    - Integer-paisa ACID wallet & double-entry `LedgerEntry` (`Wallet`, `DepositRequest`, `WithdrawalRequest`, `LedgerEntry` inside MongoDB multi-document sessions with `idempotencyKey` uniqueness and atomic balance holds).
    - Cloudinary `type: "authenticated"` upload signing (`/api/uploads/sign`) and RBAC-verified private receipt proxy (`/api/uploads/view`).
    - Direct registration (no OTP challenge endpoints), `bcryptjs` password hashing, rate limiting, same-origin CSRF guards, server-side RBAC (`owner`, `finance`, `support`, `member`), and RFC 6238 TOTP 2FA for admins.
- **Excluded Per Compliance Policy:**
  - Automated fixed high-yield daily ROI payout jobs (`5%–8.5%/day` / `process_daily_earnings`) and automated multi-level deposit commission payouts (`11/4/3/2/1%`) remain intentionally excluded; `Parrot Lab` and `Team Network` function strictly as informational previews and direct-invite trackers.
