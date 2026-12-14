# Test plan: Drag-and-Drop Schedule Builder & Clean-Slate Purge

Derived from: spec.md (2026-12-14), plan.md (2026-12-14) · Status: accepted
Accepted: 2026-12-14 by Tech Lead (User)
Supporting skills: frontend-design (`C:\Users\HomePC\.gemini\config\plugins\anthropic-skills\skills\frontend-design\SKILL.md`)

## Feedback loop
| Check | Command | Passing looks like |
|---|---|---|
| Lint / Type-check | `npm run lint` (`tsc --noEmit`) | Exits 0 with zero TypeScript errors. |
| Security & Logic Audit Suite | `npm test` (`tsx scripts/security-audit-verify.ts`) | Exits 0; all existing 46 + new schedule & purge assertions pass. |
| Production Build | `npm run build` (`prisma generate && next build`) | Exits 0; Next.js production bundle compiles cleanly including `/admin/schedule` and new API routes. |
| Anti-Slop Audit | Static scan over `src/app/` | 0 emoji UI icons in new/modified UI files. |

## Done-targets
- `npm run lint` exits 0.
- `npm test` exits 0 with 0 failed assertions (including `resolveWorkingDaysForDate` unit checks and purge `OWNER`-only / `LATE`/`ABSENT`-only / `lt: todayUTC` security checks).
- `npm run build` exits 0.
- Migration SQL is strictly additive (zero `DROP` / destructive DDL).

## Traceability
| Requirement | Test(s) | Type |
|---|---|---|
| R1 | `prisma generate` + migration SQL inspection | build / static |
| R2 | `resolveWorkingDaysForDate` assertions in `scripts/security-audit-verify.ts` | unit |
| R3 | `/api/schedules` auth, `isValidId`, and `safeErrorResponse` checks in `scripts/security-audit-verify.ts` | static / unit |
| R4 | `/admin/schedule` compile check (`npm run build`) + zero-emoji scan | build / static |
| R5 | `tsc --noEmit` + `next build` across all updated routes and `EmployeeCalendarModal` | build / integration |
| R6 | Purge route `OWNER`-only, `confirmPhrase`, `lt: todayUTC`, and `LATE`/`ABSENT` predicate checks in `scripts/security-audit-verify.ts` | static / security |
| R7 | Settings UI compile check + CLI script `--dry-run` default check | build / static |
| N1–N4 | `npm run lint`, `npm test`, `npm run build`, zero new UI runtime deps | integration / build |

## Bug fixes: test first
1. Reproduce any schedule resolution or purge filter bug as a failing assertion in `scripts/security-audit-verify.ts`.
2. Confirm it fails for the expected reason.
3. Fix the implementation without weakening the test.

## Protecting the loop
- `REVIEW.md` rejects diffs that weaken security/purge assertions or remove `OWNER`-only / typed-confirmation guardrails.
- `.github/workflows/ci.yml` runs `npm run lint`, `npm test`, and `npm run build` on every push to `main`.

## Evals (ongoing agent work)
Not applicable: deterministic CI verification (`npm run lint`, `npm test`, `npm run build`) and Tech Lead review gate all merges.

## Measurement
- Leading: first-pass CI `verify` pass rate.
- Lagging: zero schedule or purge regressions within 14 days of release.
