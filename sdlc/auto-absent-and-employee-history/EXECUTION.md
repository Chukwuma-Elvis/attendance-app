# Execution: Automatic Absent Marking & Employee Monthly History

Change slug: `auto-absent-and-employee-history` · Last updated: 2026-12-14 · Current stage: Execution

## Steps
1. Implement `src/lib/auto-absent.ts` (timezone-aware window closure + idempotent `ensureAutoAbsentMarksForDepartment`).
2. Wire `ensureAutoAbsentMarksForDepartment` into admin/summary/deductions reads + optional `/api/cron/auto-absent`.
3. Implement hardened `GET /api/check-in/history`.
4. Add Monthly Attendance History card to `src/app/check-in/page.tsx`.
5. Extend `scripts/security-audit-verify.ts`, run `npm run lint`, `npm test`, and `npm run build`.

## Commands
```
lint:  npm run lint
test:  npm test
build: npm run build
```

## Unresolved questions
None.
