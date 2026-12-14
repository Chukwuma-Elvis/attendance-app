# Intent: Drag-and-Drop Schedule Builder & Clean-Slate Purge

Author: Tech Lead (User) · Product owner: Tech Lead (User) · Status: accepted
Created: 2026-12-14 · Accepted: 2026-12-14 by Tech Lead (User)
Source document: User brief: "add a page and feature where you can drag and drop employee tiles into days of the week to create a schedule. you can specify the lenght of time said schedule is valid for and it automatically updates each employees schedule card for that time period. secondly purge all infractions and deductions record prior to today and give everybody a clean slate" · Entry route: idea
Source of truth: repository
Supporting skills: frontend-design (`C:\Users\HomePC\.gemini\config\plugins\anthropic-skills\skills\frontend-design\SKILL.md`)

## Problem
1. **Manual, per-employee schedule editing without time bounds:** Today, admins must open each employee's modal individually and toggle `workingDays` checkboxes one by one (`Employee.workingDays: Int[]`). There is no visual weekly roster board to assign staff across Sunday–Saturday, and no way to set a schedule validity period (`validFrom` → `validTo`) that automatically applies for that window and reverts afterward.
2. **Accumulated historical infractions & deductions:** Prior test/historical infractions and `LATE`/`ABSENT` attendance records remain in the database and continue inflating deduction reports. There is currently no safe, audited way to reset everyone's prior infractions and deductions before today to give the team a clean slate on Render.

## Proposed outcome
1. **Visual Drag-and-Drop Weekly Schedule Builder (`/admin/schedule`):**
   - Admins (Managers and Assistants) see a roster of department employee tiles and a 7-day weekly board (Sun–Sat).
   - Dragging employee tiles into day columns (plus click/keyboard fallback for accessibility and touch devices) builds a weekly schedule.
   - Admins specify the validity period (`validFrom` and `validTo`, with quick presets like 1 week, 2 weeks, 4 weeks, or custom date range) and publish.
   - Publishing stores dated schedule assignments for that period, automatically reflects the active schedule in each employee's schedule card (`EmployeeCalendarModal`), weekly dashboard, attendance marking, and month summary for dates inside `[validFrom, validTo]`, and reverts to base `workingDays` once `validTo` passes.
2. **Safe Clean-Slate Deductions Purge (Owner-only UI + CLI):**
   - Department Managers (`OWNER`) can preview exact counts (dry-run) of `Infraction` records, `LATE`/`ABSENT` `Attendance` records prior to today, and stale `PENDING` deduction `PendingChange` rows in Venue & Settings, confirm with a typed phrase, and purge them atomically in a single transaction while preserving `PRESENT` and `EXCUSED` attendance history.
   - A companion CLI script (`npm run db:purge-deductions -- --dry-run` / `--confirm`) enables the same safe purge from the shell against Render's `DATABASE_URL`.

## Affected users and systems
- Users:
  - Department Managers (`OWNER`) — build/publish schedules and execute clean-slate purge.
  - Department Assistants (`ASSISTANT`) — build/publish schedules (blocked from purge).
  - Employees — experience accurate scheduled workdays / off-days in `/check-in` and admin attendance views.
- Systems:
  - PostgreSQL / Prisma schema (`prisma/schema.prisma` + additive migration for dated schedule periods).
  - Schedule resolution helper (`src/lib/schedule.ts`), new API routes (`/api/schedules`, `/api/schedules/[id]`, `/api/admin/purge-deductions`), and updated attendance/summary/dashboard/employee reads.
  - New admin page `/admin/schedule`, updated `MobileSidebar` nav, updated `EmployeeCalendarModal` schedule card, updated `/admin/settings` (Owner-only purge panel), and new `scripts/purge-prior-deductions.ts`.

## Constraints
- **High-risk change:** Introduces a Prisma schema migration and an irreversible data purge; requires Tech Lead sign-off, additive-only migration (zero data loss on deploy), dry-run preview, and explicit typed confirmation.
- **Security baseline (`AGENTS.md`):** Strict `isValidId` validation on all IDs, department-scoped authorization on every new endpoint, `OWNER`-only enforcement on purge (403 for `ASSISTANT`), sanitized `safeErrorResponse` on 500s, and all 46 existing security audit tests (`npm test`) must remain green.
- **UI Design System (`AGENTS.md`):** Must follow the utilitarian slate/emerald design system (`IBM Plex Sans` + `IBM Plex Mono`, inline SVG icons, zero emoji UI chrome, WCAG AA contrast, mobile/touch usable).
- **Zero unintended data loss:** Purge must NEVER delete `PRESENT` or `EXCUSED` attendance marks, `Employee` rows, `Department` settings, `PenaltyRule` rows, or `BiometricCredential` rows, and must never touch records on or after today (`date >= todayUTC`).

## Out of scope
- Per-shift time slots inside the drag-and-drop board (the board assigns working days Sun–Sat; shift hours remain managed per-department or via existing custom shift overrides).
- Multi-department cross-sharing of schedules or cross-department UI purge (UI purge is strictly scoped to the logged-in Owner's department; CLI supports `--department <id|name>` or `--all`).
- Automatic scheduled/recurring purges.

## Success criteria
- Admins can drag and drop (and click/keyboard-assign) employee tiles into Sun–Sat columns on `/admin/schedule`, pick a validity window (`validFrom`–`validTo`), publish, and immediately see the active schedule reflected on each employee's schedule card, dashboard, attendance marking, and month summary.
- After `validTo` passes, schedule resolution automatically reverts to each employee's base `workingDays` without manual intervention.
- Running the clean-slate purge (dry-run then confirm) deletes 100% of `Infraction` rows and `LATE`/`ABSENT` `Attendance` rows with `date < todayUTC` (plus stale `PENDING` deduction approvals) while preserving 100% of `PRESENT`/`EXCUSED` rows and all records on/after today, resetting prior deductions to ₦0.
- `npm run lint`, `npm test`, and `npm run build` exit 0.

## Open questions
None at Stage 1 — all intake decisions (D1–D6) are settled.

## Measurement
- Leading: time from intake to accepted `intent.md`.
- Lagging: zero unintended data loss during migration/purge; zero schedule-resolution discrepancies between `/admin/schedule`, `EmployeeCalendarModal`, and `/admin/month-summary`.
