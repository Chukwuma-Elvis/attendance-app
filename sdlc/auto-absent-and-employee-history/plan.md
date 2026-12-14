# Plan: Automatic Absent Marking & Employee Monthly History

Derived from: intent.md (2026-12-14), spec.md (2026-12-14) · Status: accepted
Accepted by: Tech Lead (User · auto-accept) (2026-12-14)
Supporting skills: frontend-design (`C:\Users\HomePC\.gemini\config\plugins\anthropic-skills\skills\frontend-design\SKILL.md`)

## Files that change
| File | New / modified | Requirements covered |
|---|---|---|
| `src/lib/auto-absent.ts` | new | R1, N2 |
| `src/app/api/cron/auto-absent/route.ts` | new | R2, N1, N2 |
| `src/app/api/check-in/history/route.ts` | new | R3, N1 |
| `src/app/admin/page.tsx` | modified | R2 |
| `src/app/api/attendance/route.ts` | modified | R2 |
| `src/app/api/day-summary/route.ts` | modified | R2 |
| `src/app/api/month-summary/route.ts` | modified | R2 |
| `src/app/api/deductions/route.ts` | modified | R2 |
| `src/app/check-in/page.tsx` | modified | R4, N3 |
| `scripts/security-audit-verify.ts` | modified | R1, R3, N1, N2 |

## Order of work
1. Implement `src/lib/auto-absent.ts` with timezone-aware check-in window closure and idempotent `createMany({ skipDuplicates: true })` (R1, N2).
2. Wire `ensureAutoAbsentMarksForDepartment` into `/admin/page.tsx`, `/api/attendance`, `/api/day-summary`, `/api/month-summary`, `/api/deductions`, and add `/api/cron/auto-absent` (R2).
3. Implement hardened `GET /api/check-in/history` (R3, N1).
4. Add Monthly Attendance History section to `src/app/check-in/page.tsx` (R4, N3).
5. Extend `scripts/security-audit-verify.ts` and run `npm run lint`, `npm test`, `npm run build` (R1–R4, N1–N4).

## Risks
- Timezone mismatch on UTC server: mitigated by `APP_TIMEZONE` defaulting to `"Africa/Lagos"`.
- Resurrecting purged historical absences: mitigated by evaluating strictly the current logical shift day only.

## Proof
All `R1–R4` and `N1–N4` verified via `npm run lint`, `npm test`, and `npm run build`.
