# Spec: Frontend Design Revamp

Derived from: intent.md (2026-12-07) · Status: accepted
Product owner: Tech Lead (User) · Technical sign-off (if high risk): Not applicable (standard UI revamp)
Accepted: 2026-12-07 by Tech Lead (User)
Policies applied: Repo Security Baseline (`AGENTS.md` / `REVIEW.md`), Brand Accent from `app_logo.png`, WCAG AA Contrast, Mobile-First `/check-in`
Supporting skills: frontend-design (`C:\Users\HomePC\.gemini\config\plugins\anthropic-skills\skills\frontend-design\SKILL.md`)

## Summary
Replace the generic Tailwind prototype UI across every route of `attendance-app` (`/`, `/login`, `/check-in`, and all `/admin/*` pages) with a cohesive, crisp utilitarian operations interface grounded in `app_logo.png`. The revamp introduces a disciplined design token system (slate-navy + emerald-teal palette, `IBM Plex Sans` + `IBM Plex Mono` typography with tabular numerals, hairline-bordered surface hierarchy, and custom 1.5px stroke SVG icons) while eliminating all AI-template tells and preserving 100% of existing API contracts, security hardening, and performance optimizations.

## Functional requirements
| ID | Requirement | Acceptance criterion (measurable) |
|---|---|---|
| R1 | Establish unified design tokens in `tailwind.config.ts`, `src/app/globals.css`, and `src/app/layout.tsx` using the 6-color slate/emerald palette derived from `app_logo.png` and `IBM Plex Sans` + `IBM Plex Mono` via `next/font/google`. | `tailwind.config.ts` and `globals.css` define semantic surface, ink, border, accent, and status tokens; `layout.tsx` loads both font families as CSS variables; zero raw default `blue-700` brand remnants remain. |
| R2 | Surface `app_logo.png` as a proper static asset (`public/app-logo.png`) and replace all emoji UI icons (`📱`, `📍`, `🔄`, `🚫`, `🔒`, `⏰`, `🔢`, `🌙`, `⚠️`, `👋`) with a unified inline SVG icon set (`src/components/ui/Icons.tsx`). | `public/app-logo.png` renders in `/login`, `/check-in`, and `/admin` navigation; grep across `src/app/` returns 0 emoji icons in UI chrome or button labels. |
| R3 | Revamp `/login` into a crisp, left-aligned operational sign-in screen with `app_logo.png`, clear error state, and plain active-voice link to `/check-in`. | `/login` uses new tokens, has no emoji or trailing `→` on links, maintains working `/api/login` authentication and redirect to `/admin`. |
| R4 | Revamp `/check-in` and its modular components (`AuthModeTabs`, `CheckActionButtons`, `LocationStatus`, `PINInput`) into a calm, mobile-first operational terminal with a compact dark-slate header strip, hairline-divided workflow sections (no stacked `rounded-2xl` card bubbles), and unified status banners. | `/check-in` preserves biometric WebAuthn, 6-digit PIN, server-side geofence pre-flight (`/api/check-in/location-check`), and `/api/check-in` flows with zero rainbow pastel callouts (`indigo`/`purple`) and zero ALL-CAPS numbered eyebrows. |
| R5 | Revamp the `/admin` shell (`layout.tsx`, `MobileSidebar.tsx`, `LogoutButton.tsx`) with a deep-slate (`#0F172A`) navigation rail on desktop, clean mobile top bar + drawer, brand mark, department/role context, and crisp active-route indicators. | Desktop sidebar is fixed `240px` (`#0F172A`); mobile drawer respects safe-area insets and closes on route selection; `aria-current="page"` and keyboard focus remain intact. |
| R6 | Revamp all `/admin/*` pages (`page.tsx`, `WeeklyAttendanceTable.tsx`, `attendance/page.tsx`, `month-summary/page.tsx`, `CalendarGrid.tsx`, `day-summary/page.tsx`, `infractions/page.tsx`, `employees/page.tsx`, `EmployeeCalendarModal.tsx`, `deductions/page.tsx`, `settings/page.tsx`, `approvals/page.tsx`) to use crisp hairline panels, tabular-aligned dense tables, sentence-case labels, and active-voice microcopy. | Every admin route uses the unified tokens, `tabular-nums` on all numeric/NGN/time columns, ranked list/table layout for Top Deductions (replacing pill clouds), and preserves all interactive controls, filters, modals, and exports. |

## Non-functional requirements
| ID | Category | Requirement | Acceptance criterion |
|---|---|---|---|
| N1 | Security | Zero regressions to PentAGI security hardening (input validation, redacted public GPS/roles, generic 500s, rate limiting, security headers). | `npm test` (`scripts/security-audit-verify.ts`) passes 46/46 assertions; no files under `src/app/api/` or `src/lib/` security modules are weakened or modified. |
| N2 | Accessibility | WCAG AA contrast (≥ 4.5:1 normal text, ≥ 3:1 large text/UI controls), visible `:focus-visible` outlines, and `prefers-reduced-motion` support. | Primary accent (`#0F766E` on white = 5.4:1), muted ink (`#475569` on white = 7.5:1), and status colors meet WCAG AA; `globals.css` includes `prefers-reduced-motion` guard and visible focus rings. |
| N3 | Mobile ergonomics | Mobile `/check-in` and `/admin` remain usable at 375px viewport with zero unintended horizontal overflow, 16px input font-size on coarse pointers (iOS anti-zoom), and safe-area insets. | All pages render cleanly at 375px and 1280px; existing iOS input rule and `.safe-*` utilities remain active. |
| N4 | Performance | Preserve `@tanstack/react-virtual` virtualization, React `memo` boundaries, and `useCachedFetch` caching; zero new heavy runtime dependencies. | No new UI component libraries added to `package.json`; `npm run build` succeeds with zero TypeScript or bundler errors. |

## Design

### Design Token System (Two-Pass `frontend-design` Plan)

**Color Palette (6 named hex values grounded in `app_logo.png`):**
- `canvas` `#F8FAFC` — Cool slate page background
- `surface` `#FFFFFF` — Primary work surfaces (tables, forms, panels) bordered by `1px solid #E2E8F0`
- `ink` `#0F172A` — Deep slate-navy primary text, desktop sidebar rail, and `/check-in` header strip (derived from `app_logo.png` outer ring)
- `ink-muted` `#475569` — Secondary labels, table headers, and metadata (7.5:1 on white)
- `accent` `#0F766E` (hover `#115E59`) — Deep emerald-teal primary actions and active states (derived from `app_logo.png` checkmark, darkened for 5.4:1 WCAG AA contrast with white text)
- `signal` `#10B981` — Verified/on-time indicator on dark surfaces (`#047857` on light surfaces), paired with restrained `#B45309` (warning/late) and `#B91C1C` (error/absent/deduction)

**Typography:**
- **UI & Display:** `IBM Plex Sans` (`400`, `500`, `600`, `700`) via `next/font/google` (`--font-sans`). Sentence case across headings, labels, and table headers (no ALL-CAPS tracked eyebrows).
- **Telemetry & Numerals:** `IBM Plex Mono` (`400`, `500`, `600`) via `next/font/google` (`--font-mono`) for live clock, shift windows, PIN digits, and `tabular-nums` alignment on all NGN amounts and counts.

**Layout Concepts & ASCII Wireframes:**
All content is left-aligned (including `/login` form content and `/check-in` fields) for fast vertical scanning.

1. **Admin Workspace (`/admin/*`, Desktop ≥ 768px):**
```text
+------------------+-----------------------------------------------------+
| [logo] Attendance| Page Title                     [Primary Action]     |
| Dept · Role      | Subtitle / active filter bar                        |
|------------------|-----------------------------------------------------|
| > Dashboard      | +-- Metric Strip (single hairline-divided bar) ---+ |
|   Mark Attendance| | Active: 42 | Absent: 3 | Late: 5 | NGN 45,000     | |
|   Month Summary  | +---------------------------------------------------+ |
|   Infractions    |                                                     |
|   Employees      | +-- Primary Data Table (1px #E2E8F0, 6px radius) --+ |
|   Deductions     | | Employee       | Mon | Tue | Wed | Thu | Fri     | |
|   Venue & Config | |----------------|-----|-----|-----|-----|---------| |
|   Approvals      | | A. Okafor      |  P  |  L  |  P  |  P  |  -      | |
|------------------| +---------------------------------------------------+ |
|   Self Check-In  |                                                     |
|   Sign out       |                                                     |
+------------------+-----------------------------------------------------+
```

2. **Mobile Employee Terminal (`/check-in`, 375px):**
```text
+-----------------------------------+
| [logo] Attendance    08:42:15 AM  |  <- #0F172A header strip
| Main Office · Cutoff 09:00        |
+-----------------------------------+
| Department                        |  <- Flat hairline-divided sections
| [ Operations                  v ] |     on #FFFFFF panel (no bubble stack)
|-----------------------------------|
| Employee                          |
| [ Select your name            v ] |
|-----------------------------------|
| Location      [Refresh location]  |
| [ok] Within venue radius          |
|-----------------------------------|
| Verification  [Biometric | PIN]   |
| [ Check In ]    [ Check Out ]     |
+-----------------------------------+
```

**Design Principles & Two-Pass Self-Critique:**
- *Signature choice:* Deep-slate (`#0F172A`) operational anchor paired with `app_logo.png`, `IBM Plex Mono` live telemetry, and `#0F766E` emerald-teal actions; everything else stays flat, quiet, and hairline-ruled.
- *AI-slop defaults explicitly rejected:* Default `Inter`/`blue-700`, warm cream + terracotta, uniform `rounded-xl shadow-sm` card grids, tracked ALL-CAPS eyebrow labels, emoji UI icons, rainbow pastel callout boxes (`indigo`/`purple`), decorative card hover lifts, and trailing `→` arrows on links/buttons.
- *Copywriting rules:* Sentence case, active voice ("Save changes", "Sign in", "Confirm location", "Check in"), no filler or apologetic errors.

### Components and responsibilities
- `src/components/ui/Icons.tsx`: Crisp, uniform 1.5px stroke inline SVG icons (`16px`–`20px`, `aria-hidden="true"` when paired with text) replacing all emoji/unicode symbols.
- `src/app/layout.tsx`: Loads `IBM Plex Sans` and `IBM Plex Mono` via `next/font/google`, attaches font variables to `<html>`, sets slate `themeColor`.
- `src/app/globals.css` & `tailwind.config.ts`: Defines semantic color tokens, hairline `.panel` / `.metric-strip` / `.data-table` / `.btn-*` / `.input` primitives, `:focus-visible` ring, and `prefers-reduced-motion` rules.
- `src/app/admin/MobileSidebar.tsx` & `src/app/admin/layout.tsx`: Deep-slate desktop rail + mobile top bar/drawer with `public/app-logo.png` and SVG nav icons.
- `src/app/check-in/page.tsx` & `src/app/check-in/components/*`: Streamlined mobile terminal using flat hairline sections and clean status banners.
- `src/app/admin/**/*`: Consistent page headers, single metric strips where appropriate, dense tabular tables, clean modals, and zero pill-cloud clutter.

### Data flow
No changes to API data flow. All client pages continue calling the exact same `/api/*` endpoints and server components continue querying Prisma via `@/lib/db` and `@/lib/deductions`.

### Interfaces and contracts
Not applicable: no backend API endpoints, request/response schemas, or database contracts are modified.

### Data model
Not applicable: no Prisma schema or migration changes.

### UI / UX
Covered in the Design Token System, ASCII wireframes, and Component responsibilities above. Every interactive state (loading, empty, error, disabled, success/warning feedback, mobile drawer, employee calendar modal) will use the unified token system.

### Integration with the existing system
- Preserves `next.config.mjs` security headers and `src/proxy.ts` routing.
- Copies `app_logo.png` to `public/app-logo.png` so Next.js serves it reliably with zero external requests.
- Keeps existing CSS utility classes (`.safe-top`, `.safe-bottom`, `.no-scrollbar`) and iOS 16px input media query intact.
- Keeps `@tanstack/react-virtual` and `useCachedFetch` untouched in behavior.

## Policy compliance
| Policy | How the design satisfies it | Status |
|---|---|---|
| Repo Security Baseline (`AGENTS.md`) | Zero edits to API route handlers, validation, rate limiting, or geofencing logic; `npm test` (46/46) verified before merge. | Compliant |
| Brand Identity (`app_logo.png`) | Core ink (`#0F172A`), accent (`#0F766E`), and verified signal (`#10B981`) derived directly from `app_logo.png`, with the logo rendered in `/login`, `/check-in`, and `/admin`. | Compliant |
| WCAG AA Accessibility | Text and action color pairs verified ≥ 4.5:1; visible `:focus-visible` rings; `prefers-reduced-motion` support; semantic HTML landmarks. | Compliant |
| Mobile-First `/check-in` | 375px-tested single-column layout, 44px+ touch targets, 16px coarse-pointer inputs, and safe-area insets. | Compliant |

## Areas of concern
| # | Concern (contradiction, risk or unmet intent) | Policy owner | Resolution | Status |
|---|---|---|---|---|
| 1 | `next/font/google` downloads Google Fonts at build time; CI runners have internet access, and Next.js caches fonts during `npm run build`, but offline local builds without cache could fail if network is blocked. | Tech Lead (User) | Next.js `next/font/google` is standard in Next 16 and CI (`ubuntu-latest`) has outbound HTTPS; confirm `npm run build` works in both local dev and CI. | Accepted by Tech Lead |
| 2 | `src/app/check-in/page.tsx` is 1,320 lines and contains inline JSX alongside `src/app/check-in/components/*`; refactoring markup carries minor risk of breaking WebAuthn/PIN/geofence state handlers if logic is altered. | Tech Lead (User) | Restrict changes strictly to JSX structure, classNames, icons, and copy — do not alter state hooks, fetch payloads, or WebAuthn/PIN/location handlers. | Mitigated by design |

## Open questions carried from intent.md
None.

## Measurement
- Leading: time from `intent.md` acceptance to `spec.md` acceptance.
- Lagging: edits required to `spec.md` after `plan.md` is accepted.
