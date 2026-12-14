# Intent: Automatic Absent Marking & Employee Monthly History

Author: Tech Lead (User) · Product owner: Tech Lead (User) · Status: accepted
Created: 2026-12-14 · Accepted: 2026-12-14 by Tech Lead (User · auto-accept)
Source document: User brief: "failure to check in when check in window closes results in an automatic absent mark, after name select in the attendance portal the attendance history for the selected employee for the month shoud be displayed for them to see." · Entry route: idea
Source of truth: repository
Supporting skills: frontend-design (`C:\Users\HomePC\.gemini\config\plugins\anthropic-skills\skills\frontend-design\SKILL.md`)

## Problem
1. **Unmarked absences after check-in window closes:** Scheduled employees who fail to check in before their check-in window closes remain "Unset" until an admin manually marks them `ABSENT`.
2. **No employee self-visibility of monthly attendance:** On `/check-in`, employees can check in/out but cannot see their own monthly attendance record (present, late, absent, excused, off days) after selecting their name.

## Proposed outcome
1. **Automatic absent marking:** Once an employee's effective check-in window (`customCheckInEndTime` or department `checkInEndTime`) closes for the active shift day, any active scheduled employee (resolved via `src/lib/schedule.ts`) with no attendance mark for that day is automatically marked `ABSENT` (idempotently, never overwriting existing marks or admin overrides, and never backfilling purged past days).
2. **Employee monthly attendance history on `/check-in`:** Immediately after selecting their name on `/check-in`, the employee sees a clean, utilitarian monthly attendance history card showing summary counts (Present, Late, Absent, Excused) and a compact day-by-day calendar/list for the current month (refreshed automatically after check-in/out).

## Affected users and systems
- Users: Employees using `/check-in`; department admins viewing `/admin`, `/admin/attendance`, `/admin/month-summary`, and `/admin/deductions`.
- Systems: New `src/lib/auto-absent.ts`, new `GET /api/check-in/history`, optional `POST /api/cron/auto-absent`, updated read endpoints (`/admin`, `/api/attendance`, `/api/day-summary`, `/api/month-summary`, `/api/deductions`), and `/check-in/page.tsx`.

## Constraints
- **Zero schema migrations required:** Uses existing `Attendance` table (`status: "ABSENT"`, `checkInMethod: "AUTO_ABSENT"`, `@@unique([employeeId, date])`).
- **PentAGI Security Baseline:** `GET /api/check-in/history` must validate `employeeId` with `isValidId`, enforce `checkRateLimit`, use `safeErrorResponse`, and never leak employee roles, GPS coordinates, pinHash, or internal admin notes.
- **Clean-slate preservation:** Auto-absent strictly evaluates the current logical shift day only — never retroactively fills past days prior to today.
- **UI Design System:** Utilitarian slate/emerald palette, `IBM Plex Sans`/`Mono`, `tabular-nums`, inline SVG icons, zero emoji UI chrome.

## Out of scope
- Employee-initiated disputes or edits to attendance history from `/check-in`.
- Changing existing biometric/PIN check-in authentication or geofencing rules.

## Success criteria
- Scheduled employees who miss `checkInEndTime` are automatically recorded as `ABSENT` with `checkInMethod: "AUTO_ABSENT"` without affecting off-duty employees or overwriting existing marks.
- Selecting an employee name on `/check-in` displays their current-month attendance summary and calendar grid cleanly on mobile (375px) and desktop.
- `npm run lint`, `npm test` (all existing + new assertions), and `npm run build` exit 0.

## Open questions
None.

## Measurement
- Leading: `npm run lint`, `npm test`, `npm run build` pass on first run.
- Lagging: zero unmarked missed shifts after check-in window closure; zero PII/GPS leaks on `/api/check-in/history`.
