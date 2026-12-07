# Plan: Frontend Design Revamp

Derived from: intent.md (2026-12-07), spec.md (2026-12-07) · Status: accepted
Accepted by: Tech Lead (User) (2026-12-07) · Higher-risk sign-off: not required
Supporting skills: frontend-design (`C:\Users\HomePC\.gemini\config\plugins\anthropic-skills\skills\frontend-design\SKILL.md`)

## Files that change
| File | New / modified / deleted | Requirements covered |
|---|---|---|
| `public/app-logo.png` | new (copied from `app_logo.png`) | R2 |
| `tailwind.config.ts` | modified | R1, N2 |
| `src/app/globals.css` | modified | R1, N2, N3 |
| `src/app/layout.tsx` | modified | R1, N2 |
| `src/components/ui/Icons.tsx` | new | R2, N2, N4 |
| `src/app/login/page.tsx` | modified | R2, R3, N2, N3 |
| `src/app/check-in/page.tsx` | modified | R2, R4, N1, N2, N3, N4 |
| `src/app/check-in/components/AuthModeTabs.tsx` | modified | R4, N2, N3, N4 |
| `src/app/check-in/components/CheckActionButtons.tsx` | modified | R4, N2, N3, N4 |
| `src/app/check-in/components/LocationStatus.tsx` | modified | R2, R4, N2, N3, N4 |
| `src/app/check-in/components/PINInput.tsx` | modified | R4, N2, N3, N4 |
| `src/app/admin/layout.tsx` | modified | R2, R5, N2 |
| `src/app/admin/MobileSidebar.tsx` | modified | R2, R5, N2, N3 |
| `src/app/admin/LogoutButton.tsx` | modified | R5, N2 |
| `src/app/admin/page.tsx` | modified | R6, N2, N3 |
| `src/app/admin/WeeklyAttendanceTable.tsx` | modified | R6, N2, N3 |
| `src/app/admin/attendance/page.tsx` | modified | R6, N2, N3, N4 |
| `src/app/admin/month-summary/page.tsx` | modified | R6, N2, N3, N4 |
| `src/app/admin/month-summary/CalendarGrid.tsx` | modified | R6, N2, N3, N4 |
| `src/app/admin/day-summary/page.tsx` | modified | R6, N2, N3 |
| `src/app/admin/infractions/page.tsx` | modified | R6, N2, N3 |
| `src/app/admin/employees/page.tsx` | modified | R6, N2, N3, N4 |
| `src/app/admin/employees/EmployeeCalendarModal.tsx` | modified | R6, N2, N3 |
| `src/app/admin/deductions/page.tsx` | modified | R6, N2, N3 |
| `src/app/admin/settings/page.tsx` | modified | R6, N2, N3 |
| `src/app/admin/approvals/page.tsx` | modified | R6, N2, N3 |
| `AGENTS.md` | modified (proposed UI conventions note) | R1, R2 |

*Untouched by design (frozen for this change):* `src/app/api/**`, `src/lib/**`, `prisma/**`, `next.config.mjs`, `src/proxy.ts`, `scripts/security-audit-verify.ts`, `.github/workflows/**`.

## Order of work
1. **Foundation tokens, fonts & static brand asset** — Copy `app_logo.png` to `public/app-logo.png`, update `tailwind.config.ts` (slate/emerald token scale + font families), refactor `src/app/globals.css` (hairline `.panel`, `.metric-strip`, `.btn-*`, `.input`, `.data-table`, `:focus-visible`, `prefers-reduced-motion`, preserving iOS 16px & `.safe-*` rules), load `IBM Plex Sans` + `IBM Plex Mono` in `src/app/layout.tsx`, and create `src/components/ui/Icons.tsx` (covers R1, R2, N2, N3, N4).
2. **Entry & Admin Shell** — Revamp `src/app/login/page.tsx`, `src/app/admin/layout.tsx`, `src/app/admin/MobileSidebar.tsx`, and `src/app/admin/LogoutButton.tsx` with the deep-slate rail, `public/app-logo.png`, and SVG icons (covers R2, R3, R5, N2, N3).
3. **Employee Mobile Terminal (`/check-in`)** — Revamp `src/app/check-in/page.tsx` and `src/app/check-in/components/*` into the dark-slate header strip + flat hairline-divided sections with zero emojis, zero rainbow pastel boxes, and untouched WebAuthn/PIN/geofence logic (covers R2, R4, N1, N2, N3, N4).
4. **Admin Core Operations Views** — Revamp `src/app/admin/page.tsx`, `WeeklyAttendanceTable.tsx`, `attendance/page.tsx`, `month-summary/page.tsx`, `CalendarGrid.tsx`, and `day-summary/page.tsx` with metric strips, tabular-aligned tables, and ranked Top Deductions list (covers R6, N2, N3, N4).
5. **Admin Management & Settings Views** — Revamp `infractions/page.tsx`, `employees/page.tsx`, `EmployeeCalendarModal.tsx`, `deductions/page.tsx`, `settings/page.tsx`, and `approvals/page.tsx` (covers R6, N2, N3, N4).
6. **Verification & Documentation** — Run `npm run lint`, `npm test`, `npm run build`, perform anti-slop grep check across `src/app/`, visually verify 375px and 1280px viewports, and update `AGENTS.md` UI conventions (covers R1–R6, N1–N4).

## Parallelization
- **Sequential prerequisite:** Step 1 (Tokens, fonts, `Icons.tsx`, `public/app-logo.png`) must land first because all pages depend on the tokens and icons.
- **Independent after Step 1 (can run in parallel in separate branches/workspaces):**
  - Track A: Step 2 (Login + Admin Shell)
  - Track B: Step 3 (Mobile `/check-in` terminal & components)
  - Track C: Step 4 (Admin Dashboard, Attendance, Month/Day Summaries)
  - Track D: Step 5 (Admin Infractions, Employees, Deductions, Settings, Approvals)
- **Sequential finalization:** Tracks A–D → Step 6 (Full verification loop & visual review).

## Risks
| Risk | What it could break | Mitigation |
|---|---|---|
| Editing JSX inside 1,320-line `src/app/check-in/page.tsx` | Biometric WebAuthn, PIN submit, or server-side geofence pre-flight state handlers | Keep all `useState`, `useEffect`, `fetch`, and WebAuthn handler functions verbatim; modify only JSX markup, classNames, icons, and text copy. |
| Changing `.card` / `.btn` / `table.data-table` primitives in `globals.css` | Un-migrated pages temporarily looking broken if done partially | Keep `.card` as a backwards-compatible alias to the new hairline `.panel` style during migration, then verify every route before merge. |
| Removing `@tanstack/react-virtual` scroll container styles in `attendance` / `employees` | Virtualized table height or scroll jitter | Preserve all `ref`, `style={{ height: ... }}`, and `transform: translateY(...)` bindings intact. |
| Google Fonts fetch during build | Build failure in strictly offline environments | Verified in online dev and GitHub Actions CI (`ubuntu-latest`); Next.js caches font assets in `.next/cache`. |

**Riskiest step:** Step 3 (`src/app/check-in/page.tsx`), because it is the highest-traffic mobile surface and combines geolocation, server pre-flight, WebAuthn, and PIN authentication in one client component.

## Alternatives considered
- **Installing `lucide-react` or a component library (shadcn/ui, Radix):** Rejected because the app currently has zero UI library dependencies and only needs ~15 crisp operational icons; a tiny `src/components/ui/Icons.tsx` keeps bundle size minimal and guarantees uniform 1.5px stroke styling.
- **Full dark-mode admin dashboard:** Rejected because dense attendance/payroll tables and print/export workflows are more legible on a crisp light canvas (`#F8FAFC`/`#FFFFFF`) anchored by a deep-slate (`#0F172A`) navigation rail.
- **Incremental page-by-page release across separate PRs:** Rejected because Intake D3 chose a unified all-route revamp so employees and admins never experience mismatched design languages.

## Proof
| Requirement | Test or check that proves it |
|---|---|
| R1 | Inspect `tailwind.config.ts`, `globals.css`, `layout.tsx`; grep confirms zero `#1d4ed8` / `blue-700` brand tokens; `npm run build` succeeds. |
| R2 | `public/app-logo.png` exists and renders in `/login`, `/check-in`, `/admin`; grep across `src/app/` confirms zero emoji UI icons. |
| R3 | Manual/browser check of `/login` at 375px and 1280px; verify login submits to `/api/login` and redirects to `/admin`. |
| R4 | Manual/browser check of `/check-in` at 375px; verify department/employee select, location pre-flight status, Biometric/PIN tabs, and check-in/out buttons. |
| R5 | Manual/browser check of `/admin` desktop sidebar (`240px`, `#0F172A`) and mobile drawer at 375px; verify `aria-current="page"` and logout. |
| R6 | Manual/browser check across all `/admin/*` pages; confirm tabular numerals, ranked Top Deductions, modals, and filters. |
| N1 | `npm test` (`scripts/security-audit-verify.ts`) passes 46/46; `git diff --name-only` confirms zero changes under `src/app/api/` and `src/lib/`. |
| N2 | Contrast verification on token pairs (≥ 4.5:1); keyboard tab walkthrough for `:focus-visible`; `prefers-reduced-motion` rule present in `globals.css`. |
| N3 | 375px viewport check across `/login`, `/check-in`, `/admin/*` with zero horizontal overflow; 16px coarse-pointer input rule preserved. |
| N4 | `package.json` has zero new UI runtime dependencies; `npm run lint` and `npm run build` exit 0. |

## Plan maintenance
If implementation departs from this plan, update this file in the same commit as the code.

## Measurement
- Leading: share of changes that merge from the first implementation pass; time from plan acceptance to merged PR.
- Lagging: rework cycles after visual review; whether the merged diff still matches this plan.
