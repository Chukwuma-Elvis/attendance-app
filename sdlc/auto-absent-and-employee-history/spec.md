# Spec: Automatic Absent Marking & Employee Monthly History

Derived from: intent.md (2026-12-14) · Status: accepted
Product owner: Tech Lead (User) · Accepted: 2026-12-14 (auto-accept)
Policies applied: PentAGI Security Baseline (`AGENTS.md`), UI Design System (`AGENTS.md`)
Supporting skills: frontend-design (`C:\Users\HomePC\.gemini\config\plugins\anthropic-skills\skills\frontend-design\SKILL.md`)

## Summary
Add an idempotent auto-absent engine (`src/lib/auto-absent.ts`) that marks scheduled employees `ABSENT` once their check-in window closes for the current logical shift day (invoked automatically on attendance/summary/history reads and optionally via `/api/cron/auto-absent`), and add a rate-limited, sanitized `GET /api/check-in/history` endpoint surfaced directly in `/check-in` after an employee selects their name.

## Functional requirements
| ID | Requirement | Acceptance criterion (measurable) |
|---|---|---|
| R1 | Create `src/lib/auto-absent.ts` with pure window-closure helper `evaluateAutoAbsentEligibility(...)` and DB helper `ensureAutoAbsentMarksForDepartment(departmentId, now?)` using `APP_TIMEZONE` (default `"Africa/Lagos"`), `resolveWorkingDaysForDate`, and `prisma.attendance.createMany({ skipDuplicates: true })`. | Pure unit checks verify: (a) before `checkInEndTime` → not eligible; (b) after `checkInEndTime` for scheduled employee without record → eligible (`ABSENT`); (c) off-duty employee → not eligible; (d) custom `customCheckInEndTime` overrides department `checkInEndTime`; (e) overnight shift closure handled accurately; (f) `skipDuplicates: true` never overwrites existing records. |
| R2 | Wire `ensureAutoAbsentMarksForDepartment` into `/admin/page.tsx`, `/api/attendance`, `/api/day-summary`, `/api/month-summary`, `/api/deductions`, and `/api/check-in/history`, plus provide optional `POST /api/cron/auto-absent` (protected by `CRON_SECRET` Bearer token) for scheduled execution across all departments. | Viewing any admin attendance/summary/deduction view or employee history after `checkInEndTime` automatically reflects `ABSENT` marks for missed check-ins. |
| R3 | Create `GET /api/check-in/history?employeeId=<id>&month=<YYYY-MM>` returning current (or requested) month summary (`present`, `late`, `absent`, `excused`, `offDay`) and daily records (`date`, `dayNum`, `dayOfWeek`, `status`, `checkInTime`, `checkOutTime`) resolved with `src/lib/schedule.ts`. | Validates `employeeId` with `isValidId` (400 on invalid), enforces `checkRateLimit` (429 on abuse), returns 404 if employee not found/inactive, triggers `ensureAutoAbsentMarksForDepartment`, and strips all sensitive fields (zero `role`, `pinHash`, GPS coordinates, or internal admin notes). |
| R4 | Display a compact, utilitarian **Monthly Attendance History** section on `/check-in` immediately after an employee selects their name, showing summary counts, a Sun–Sat month calendar grid with status pills (`P`, `L`, `A`, `E`, `Off`), and auto-refreshing after successful check-in or check-out. | Renders cleanly at 375px mobile width with zero horizontal overflow, zero emoji chrome, `IBM Plex Mono` `tabular-nums`, and loading/empty states. |

## Non-functional requirements
| ID | Category | Requirement | Acceptance criterion |
|---|---|---|---|
| N1 | Security | `GET /api/check-in/history` enforces `isValidId`, `checkRateLimit`, `safeErrorResponse`, and leaks zero PII/GPS/role/pinHash/notes. | Automated assertions in `scripts/security-audit-verify.ts` verify all security checks pass. |
| N2 | Data integrity | Auto-absent only inserts for the current shift day with `skipDuplicates: true`; never modifies past purged days or overwrites admin/employee marks. | `createMany({ skipDuplicates: true })` verified; no `update`/`delete` calls in `src/lib/auto-absent.ts`. |
| N3 | Accessibility & UI | Matches slate/emerald design system (`AGENTS.md`), WCAG AA contrast, zero emoji UI chrome. | Zero-emoji static scan passes. |
| N4 | Build & CI | Zero new dependencies; `npm run lint`, `npm test`, and `npm run build` exit 0. | All 3 commands exit 0. |

## Design
- `src/lib/auto-absent.ts`:
  - `getLocalDateTimeParts(date, timeZone)`: uses `Intl.DateTimeFormat("en-CA", { timeZone, year, month, day, hour, minute, hour12: false })` to get exact local `YYYY-MM-DD` and `HH:mm`.
  - `hasCheckInWindowClosed({ currentDateStr, currentTimeStr, checkInStart, checkInEnd, checkOutStart, checkOutEnd })`: returns `{ closed: boolean, shiftDateStr: string }`.
  - `ensureAutoAbsentMarksForDepartment(departmentId, now?)`: loads department + active employees + schedule periods for `shiftDateStr`, filters scheduled employees whose window has closed and who have no existing attendance row for that `shiftDateStr`, and runs `prisma.attendance.createMany({ data, skipDuplicates: true })`.
- `src/app/api/check-in/history/route.ts`:
  - Public read-only endpoint for `/check-in` with `checkRateLimit(req, 30, 60_000)`, `isValidId(employeeId)`, `ensureAutoAbsentMarksForDepartment`, and strict field allowlist.
- `src/app/check-in/page.tsx`:
  - Adds `history` state fetched on `selectedEmpId` change (and re-fetched after successful biometric/PIN check-in/out).
  - Renders a hairline-ruled "This month's attendance" section directly beneath employee selection.

## Policy compliance
Compliant with Repo Security Baseline (`AGENTS.md`), UI Design System (`AGENTS.md`), and zero-migration safety.

## Areas of concern
- Server timezone on Render is UTC; defaulting `APP_TIMEZONE` to `"Africa/Lagos"` (UTC+1, matching the repo's NGN/Nigeria venue setup) ensures `checkInEndTime` (e.g. `13:00`) is evaluated in local business time rather than UTC. Configurable via `APP_TIMEZONE` env var.

## Measurement
- Leading: first-pass `lint`/`test`/`build` green.
- Lagging: zero missed auto-absent marks and zero false-positive absences on off days.
