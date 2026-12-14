# Plan: Drag-and-Drop Schedule Builder & Clean-Slate Purge

Derived from: intent.md (2026-12-14), spec.md (2026-12-14) · Status: accepted
Accepted by: Tech Lead (User) (2026-12-14) · Higher-risk sign-off: Tech Lead (User)
Supporting skills: frontend-design (`C:\Users\HomePC\.gemini\config\plugins\anthropic-skills\skills\frontend-design\SKILL.md`)

## Files that change
| File | New / modified / deleted | Requirements covered |
|---|---|---|
| `prisma/schema.prisma` | modified | R1, N2 |
| `prisma/migrations/20261214203000_add_schedule_periods/migration.sql` | new | R1, N2 |
| `src/lib/schedule.ts` | new | R2, R5, N2 |
| `src/app/api/schedules/route.ts` | new | R3, N1 |
| `src/app/api/schedules/[id]/route.ts` | new | R3, N1 |
| `src/app/api/admin/purge-deductions/route.ts` | new | R6, N1, N2 |
| `scripts/purge-prior-deductions.ts` | new | R7, N2 |
| `package.json` | modified (add `db:purge-deductions` script) | R7 |
| `src/app/api/employees/route.ts` | modified (include active schedule summary) | R5 |
| `src/app/api/attendance/route.ts` | modified (use `resolveWorkingDaysForDate`) | R5 |
| `src/app/api/day-summary/route.ts` | modified (use `resolveWorkingDaysForDate`) | R5 |
| `src/app/api/month-summary/route.ts` | modified (use `resolveWorkingDaysForDate` + period metadata) | R5 |
| `src/app/api/check-in/departments/route.ts` | modified (resolve today's effective `workingDays`, zero PII leak) | R5, N1 |
| `src/lib/deductions.ts` | modified (resolve date-specific schedule) | R5 |
| `src/app/admin/page.tsx` | modified (resolve weekly dashboard days via active schedules) | R5 |
| `src/components/ui/Icons.tsx` | modified (add `IconGrip`, `IconTrash`, `IconPlus`, `IconCalendarRange`) | R4, N3 |
| `src/app/admin/layout.tsx` | modified (add `/admin/schedule` nav link) | R4 |
| `src/app/admin/MobileSidebar.tsx` | modified (wire `schedule` nav icon) | R4 |
| `src/app/admin/schedule/page.tsx` | new (drag-and-drop weekly schedule builder) | R4, N3, N4 |
| `src/app/admin/employees/page.tsx` | modified (pass activeSchedule metadata to modal/row badge) | R5 |
| `src/app/admin/employees/EmployeeCalendarModal.tsx` | modified (show active schedule card banner + date-resolved working days) | R5, N3 |
| `src/app/admin/settings/page.tsx` | modified (add Owner-only Clean-Slate Purge panel) | R7, N1, N2, N3 |
| `scripts/security-audit-verify.ts` | modified (add schedule & purge security/logic assertions) | R2, R6, N1, N2 |

## Order of work
1. **Schema & migration** — Add `SchedulePeriod` and `ScheduleAssignment` to `prisma/schema.prisma`, create additive migration SQL, run `npx prisma generate` (covers R1, N2).
2. **Schedule resolution library** — Implement `src/lib/schedule.ts` with pure date resolution (`resolveWorkingDaysForDate`) and graceful DB lookup (`fetchDepartmentSchedulePeriods`) (covers R2, R5).
3. **Backend APIs & CLI** — Implement `/api/schedules`, `/api/schedules/[id]`, `/api/admin/purge-deductions`, and `scripts/purge-prior-deductions.ts` + `package.json` script (covers R3, R6, R7, N1, N2).
4. **Integrate schedule resolution across existing endpoints** — Wire `src/lib/schedule.ts` into `employees`, `attendance`, `day-summary`, `month-summary`, `check-in/departments`, `deductions.ts`, and `admin/page.tsx` (covers R5, N1).
5. **Frontend UI** — Add SVG icons, add `/admin/schedule` nav link, build `/admin/schedule` drag-and-drop + keyboard weekly schedule builder, update `EmployeeCalendarModal` & `employees/page.tsx` schedule card, and add Owner-only Clean-Slate Purge panel in `/admin/settings` (covers R4, R5, R7, N3, N4).
6. **Tests & Verification** — Extend `scripts/security-audit-verify.ts` with schedule resolution + purge guardrail tests, run `npm run lint`, `npm test`, `npm run build`, and anti-slop audit (covers R1–R7, N1–N4).

## Parallelization
- **Sequential prerequisite:** Step 1 (Schema + `prisma generate`) → Step 2 (`src/lib/schedule.ts`).
- **Independent after Step 2:** Step 3 (New APIs + CLI) and Step 5a (Icons + Nav + `/admin/schedule` UI skeleton).
- **Sequential finalization:** Step 4 (Wire existing endpoints) + Step 5b (`EmployeeCalendarModal` + Settings Purge UI) → Step 6 (Tests & full build).

## Risks
| Risk | What it could break | Mitigation |
|---|---|---|
| Render deployment runs `next build` without `prisma migrate deploy` | Queries to `schedule_periods` table fail with P2021 if migration hasn't been applied yet | Wrap `fetchDepartmentSchedulePeriods` to gracefully fall back to `[]` if table doesn't exist yet, AND document/wire `prisma migrate deploy` in Render deployment steps. |
| Irreversible purge accidentally deletes `PRESENT` attendance or today's records | Historical positive attendance or active day records lost | Strict query predicate `date: { lt: todayUTC }` and `status: { in: ["LATE", "ABSENT"] }`, plus mandatory dry-run preview and typed confirmation phrase `PURGE PRIOR DEDUCTIONS`. |
| HTML5 Drag & Drop doesn't work on touch-only mobile browsers | Mobile admins unable to schedule | Provide direct "+ Add employee" dropdown / click-toggle per day column alongside drag-and-drop so touch and keyboard users have full parity. |

**Riskiest step:** Step 3 (`POST /api/admin/purge-deductions` + CLI) and Step 1 (Prisma migration on Render Postgres).

## Alternatives considered
- **Installing `@dnd-kit/core`:** Rejected to keep zero new runtime UI dependencies; native HTML5 Drag & Drop + click/keyboard controls cover desktop drag-and-drop and mobile/accessibility cleanly.
- **Overwriting `Employee.workingDays` directly on publish:** Rejected because it destroys each employee's base schedule and cannot automatically revert after `validTo`.

## Proof
| Requirement | Test or check that proves it |
|---|---|
| R1 | `prisma generate` exits 0; migration SQL is strictly additive. |
| R2 | Automated assertions in `scripts/security-audit-verify.ts` verifying inside-window, expired-window revert, and overlapping period precedence. |
| R3 | Static + runtime validation of `/api/schedules` auth, `isValidId`, date range validation, and `safeErrorResponse`. |
| R4 | `npm run build` compiles `/admin/schedule`; static audit confirms 0 emojis; drag-and-drop + click fallback wired. |
| R5 | All 7 read sites wired to `src/lib/schedule.ts`; `npm run lint` and `npm run build` exit 0. |
| R6 | Automated audit assertions confirming `OWNER`-only 403 check, typed phrase check, `lt: todayUTC`, and `LATE`/`ABSENT`-only filter in `/api/admin/purge-deductions`. |
| R7 | Owner-only UI panel in `/admin/settings` + CLI script `scripts/purge-prior-deductions.ts` dry-run default verified. |
| N1–N4 | `npm run lint`, `npm test`, `npm run build` all exit 0; zero new runtime UI dependencies. |

## Plan maintenance
If implementation departs from this plan, update this file in the same commit as the code.

## Measurement
- Leading: first-pass lint/test/build success rate.
- Lagging: zero production migration or purge incidents.
