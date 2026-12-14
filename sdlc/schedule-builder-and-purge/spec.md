# Spec: Drag-and-Drop Schedule Builder & Clean-Slate Purge

Derived from: intent.md (2026-12-14) · Status: accepted
Product owner: Tech Lead (User) · Technical sign-off (high risk): Tech Lead (User) · Accepted: 2026-12-14
Policies applied: Repo Security Baseline (`AGENTS.md`), UI Design System (`AGENTS.md`), High-Risk Migration & Destructive Data Safeguards
Supporting skills: frontend-design (`C:\Users\HomePC\.gemini\config\plugins\anthropic-skills\skills\frontend-design\SKILL.md`)

## Summary
Add a drag-and-drop weekly schedule builder (`/admin/schedule`) backed by time-bound `SchedulePeriod` and `ScheduleAssignment` Prisma models so managers and assistants can visually assign employees across Sunday–Saturday for a specified validity window (`validFrom` → `validTo`), automatically updating employee schedule cards, attendance marking, weekly dashboard, and month summaries during that period and reverting to base `workingDays` afterward. In addition, add an Owner-only clean-slate deductions purge (both in `/admin/settings` with dry-run preview + typed confirmation and as a CLI script `scripts/purge-prior-deductions.ts`) that atomically deletes `Infraction` rows, `LATE`/`ABSENT` `Attendance` rows prior to today, and stale `PENDING` deduction `PendingChange` rows while preserving `PRESENT`/`EXCUSED` attendance history.

## Functional requirements
| ID | Requirement | Acceptance criterion (measurable) |
|---|---|---|
| R1 | Add `SchedulePeriod` (`id`, `departmentId`, `name`, `validFrom`, `validTo`, `createdBy`, `createdAt`) and `ScheduleAssignment` (`id`, `schedulePeriodId`, `employeeId`, `workingDays: Int[]`) models in `prisma/schema.prisma` with an additive SQL migration. | `prisma generate` succeeds; migration creates `schedule_periods` and `schedule_assignments` tables with foreign keys (`onDelete: Cascade`) and `@@unique([schedulePeriodId, employeeId])` without altering existing tables or data. |
| R2 | Create `src/lib/schedule.ts` providing `resolveWorkingDaysForDate(baseWorkingDays, employeeId, dateUTC, periods)` and `getEffectiveWorkingDaysMap(departmentId, fromDate, toDate)` that resolve the latest overlapping `SchedulePeriod` for any date and automatically fall back to `Employee.workingDays` outside `[validFrom, validTo]`. | Unit/verification checks confirm dates inside `[validFrom, validTo]` return the period's `workingDays`, dates after `validTo` revert to `Employee.workingDays`, and overlapping periods prefer the most recently created period. |
| R3 | Add department-scoped schedule APIs: `GET /api/schedules`, `POST /api/schedules`, and `DELETE /api/schedules/[id]` accessible to both `OWNER` and `ASSISTANT` session roles. | `POST` validates `validFrom <= validTo`, non-empty `name`, valid employee IDs (`isValidId`) belonging to the session department, and valid day numbers `0..6`; returns 201 with created period. `DELETE` removes a period scoped to `session.departmentId`. Unauthenticated requests return 401. |
| R4 | Build `/admin/schedule` with a left employee tile roster (searchable, filterable by role, drag-enabled + click/keyboard assign) and a 7-column Sun–Sat drop board, plus validity window controls (`validFrom`, `validTo`, presets: 1 week, 2 weeks, 4 weeks, custom), quick clear/fill actions, and a published schedules list with active/upcoming/expired status and delete control. | Dragging an employee tile onto a day column assigns them to that day (no duplicates); clicking `×` removes them; keyboard/click fallback allows assigning without drag; publishing persists via `POST /api/schedules` and displays active schedule periods. Follows utilitarian slate/emerald UI Design System with zero emoji chrome. |
| R5 | Automatically reflect active `SchedulePeriod` assignments across employee schedule cards (`EmployeeCalendarModal`), `/admin` weekly dashboard, `/api/attendance`, `/api/day-summary`, `/api/month-summary`, `/api/check-in/departments`, and `src/lib/deductions.ts`. | Employee schedule card shows active schedule banner (`name`, `validFrom`–`validTo`) and effective working days; calendar cells and attendance/dashboard/summary endpoints resolve working vs. off days per date using `src/lib/schedule.ts`. |
| R6 | Add Owner-only purge API `GET /api/admin/purge-deductions` (dry-run counts) and `POST /api/admin/purge-deductions` (transactional execution requiring `{ confirmPhrase: "PURGE PRIOR DEDUCTIONS" }`), scoped to `session.departmentId`, deleting `Infraction` (`date < todayUTC`), `Attendance` (`date < todayUTC` AND `status in ["LATE", "ABSENT"]`), and `PendingChange` (`status = "PENDING"`, `kind in ["ATTENDANCE", "INFRACTION"]`, `createdAt < todayUTC`). | `ASSISTANT` receives HTTP 403; missing/wrong `confirmPhrase` receives HTTP 400; valid `OWNER` `POST` runs inside `prisma.$transaction`, returns exact deleted counts, preserves `PRESENT`/`EXCUSED` rows and all records with `date >= todayUTC`. |
| R7 | Add Owner-only "Clean-Slate Deductions Purge" card in `/admin/settings` (preview dry-run counts → typed confirmation input → execute → result summary) AND companion CLI script `scripts/purge-prior-deductions.ts` (`npm run db:purge-deductions -- --dry-run` / `--confirm [--department <name>]`). | UI panel is hidden/disabled for `ASSISTANT`; requires loading dry-run counts and typing `PURGE PRIOR DEDUCTIONS` before enabling the danger button. CLI defaults to dry-run and refuses to delete without `--confirm`. |

## Non-functional requirements
| ID | Category | Requirement | Acceptance criterion |
|---|---|---|---|
| N1 | Security | Enforce `getSession()` on all new routes, `OWNER`-only check on purge, strict `isValidId` validation, department scoping, and `safeErrorResponse` on 500s; preserve all 46 existing PentAGI security assertions. | `npm test` passes all existing + new security assertions (0 failures). |
| N2 | Data integrity | Additive-only Prisma migration; purge executes inside `prisma.$transaction` and never touches `PRESENT`/`EXCUSED` attendance, `Employee`, `Department`, `PenaltyRule`, or `date >= todayUTC`. | Migration SQL contains only `CREATE TABLE` / `CREATE INDEX` / `ALTER TABLE ... ADD CONSTRAINT`; purge query predicates strictly enforce `lt: todayUTC` and `status: { in: ["LATE", "ABSENT"] }`. |
| N3 | Accessibility & UI | Utilitarian slate/emerald design tokens (`AGENTS.md`), zero emoji UI chrome, WCAG AA contrast, keyboard-accessible schedule assignment fallback, and responsive layout on mobile/desktop. | Static scan finds 0 emoji icons in new/modified UI files; keyboard users can add/remove employees on days without dragging. |
| N4 | Performance & build | Zero new heavy drag-and-drop dependencies (use native HTML5 Drag & Drop API + click/keyboard fallback); `npm run lint` and `npm run build` exit 0. | No new UI runtime packages added to `package.json`; `tsc --noEmit` and `next build` succeed with 0 errors. |

## Design

### Data model (`prisma/schema.prisma`)
```prisma
model SchedulePeriod {
  id           String               @id @default(cuid())
  departmentId String
  department   Department           @relation(fields: [departmentId], references: [id], onDelete: Cascade)
  name         String
  validFrom    DateTime             @db.Date
  validTo      DateTime             @db.Date
  createdBy    String
  createdAt    DateTime             @default(now())
  assignments  ScheduleAssignment[]

  @@index([departmentId, validFrom, validTo])
  @@map("schedule_periods")
}

model ScheduleAssignment {
  id               String         @id @default(cuid())
  schedulePeriodId String
  schedulePeriod   SchedulePeriod @relation(fields: [schedulePeriodId], references: [id], onDelete: Cascade)
  employeeId       String
  employee         Employee       @relation(fields: [employeeId], references: [id], onDelete: Cascade)
  workingDays      Int[]          @default([])

  @@unique([schedulePeriodId, employeeId])
  @@map("schedule_assignments")
}
```

### Components and responsibilities
- `src/lib/schedule.ts`: Pure date-resolution helpers (`resolveWorkingDaysForDate`, `getActiveScheduleForDate`, `fetchDepartmentSchedulePeriods`, `toUTCDateOnly`).
- `src/app/api/schedules/route.ts` & `src/app/api/schedules/[id]/route.ts`: Authenticated CRUD (`GET`, `POST`, `DELETE`) for `SchedulePeriod` + nested `ScheduleAssignment` creation inside `prisma.$transaction`.
- `src/app/admin/schedule/page.tsx`: Drag-and-drop weekly roster board (left searchable employee tile rail + 7-day Sun–Sat columns + validity controls + published periods list).
- `src/app/admin/layout.tsx` & `src/app/admin/MobileSidebar.tsx`: Add `Schedule` nav item (`/admin/schedule`) with inline SVG icon.
- `src/app/admin/employees/EmployeeCalendarModal.tsx`: Display active schedule period banner (name, validity range, effective days) on the employee's Profile & Schedule tab, and resolve calendar working/off days per date.
- `src/app/api/admin/purge-deductions/route.ts`: `OWNER`-only `GET` (dry-run preview counts) and `POST` (transactional purge with typed phrase check).
- `src/app/admin/settings/page.tsx`: Owner-only "Clean-Slate Deductions Purge" danger panel at the bottom of Venue & Settings.
- `scripts/purge-prior-deductions.ts`: Standalone CLI script (`npm run db:purge-deductions`) with `--dry-run` (default), `--confirm`, and optional `--department <name>` flags.

### Data flow
1. **Schedule Publish:** Admin drags employee tiles into Sun–Sat columns on `/admin/schedule` → sets `name`, `validFrom`, `validTo` → `POST /api/schedules` validates and inserts `SchedulePeriod` + `ScheduleAssignment` rows in one transaction → subsequent reads on `/admin`, `/admin/attendance`, `/admin/month-summary`, `/admin/employees`, and `/api/check-in/departments` resolve each date via `resolveWorkingDaysForDate`.
2. **Clean-Slate Purge:** Owner opens `/admin/settings` → clicks "Preview purge counts" (`GET /api/admin/purge-deductions`) → reviews exact counts for `infractions`, `lateOrAbsentAttendance`, and `pendingChanges` prior to today UTC → types `PURGE PRIOR DEDUCTIONS` → `POST /api/admin/purge-deductions` executes inside `prisma.$transaction` and returns deleted counts.

### UI / UX (ASCII Wireframe — `/admin/schedule`)
```text
+-----------------------------------------------------------------------+
| Schedule Builder                      [Validity: 2026-12-14 -> +7d]   |
| Drag employee tiles into days of the week to publish a roster.        |
+-----------------------------------------------------------------------+
| Schedule name [Week of Dec 14 ]  Presets: [1 wk][2 wks][4 wks] [Save] |
+-------------------+---------------------------------------------------+
| Employees (12)    | Sun | Mon | Tue | Wed | Thu | Fri | Sat           |
| [Search...]       |-----+-----+-----+-----+-----+-----+---------------|
| [=] A. Okafor     |     | [x] | [x] | [x] | [x] | [x] |               |
| [=] B. Musa       |     | A.O | A.O | A.O | A.O | A.O |               |
| [=] C. Eze        |     | B.M | B.M |     | B.M | B.M | B.M           |
+-------------------+---------------------------------------------------+
| Published schedules                                                   |
| Week of Dec 14 · 2026-12-14 to 2026-12-20 · Active · 12 staff [Del]  |
+-----------------------------------------------------------------------+
```

## Policy compliance
| Policy | How the design satisfies it | Status |
|---|---|---|
| Repo Security Baseline | All new APIs enforce `getSession()`, department scoping, `isValidId`, `safeErrorResponse`; purge enforces `session.role === "OWNER"`. | Compliant |
| UI Design System | Uses slate/emerald tokens, `IBM Plex Sans`/`Mono`, inline SVG icons, zero emoji chrome, keyboard fallback. | Compliant |
| Destructive Data Safeguards | Dry-run count preview, explicit typed confirmation (`PURGE PRIOR DEDUCTIONS`), transactional delete, preserves `PRESENT`/`EXCUSED` and `date >= todayUTC`. | Compliant |

## Areas of concern
| # | Concern | Policy owner | Resolution | Status |
|---|---|---|---|---|
| 1 | Production DB is on Render; Prisma migration (`prisma migrate deploy`) must run on Render before new schedule endpoints are hit. | Tech Lead (User) | Update `package.json` or document `npm run db:deploy` in Render build/pre-deploy command, AND handle missing table gracefully in read helpers until migration runs. | Resolved |
| 2 | Clean-slate purge is irreversible once confirmed. | Tech Lead (User) | Enforce `OWNER`-only auth, mandatory dry-run count preview, typed confirmation phrase, and `lt: todayUTC` + `LATE`/`ABSENT`-only filter. | Resolved |

## Open questions carried from intent.md
None.

## Measurement
- Leading: time from `intent.md` acceptance to `spec.md` acceptance.
- Lagging: zero schedule-resolution discrepancies or unintended data deletions post-release.
