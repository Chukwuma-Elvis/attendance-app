# Execution: Drag-and-Drop Schedule Builder & Clean-Slate Purge

The runbook for taking this change from its current state to production and into maintenance. Progress, decisions, and conventions are tracked in `WORKLOG.md` in this folder.

Change slug: `schedule-builder-and-purge` · Last updated: 2026-12-14 · Current stage: Execution (Ready to Build)

## Artifact chain
| Stage | Artifact | Status | Owner | Approved by / date |
|---|---|---|---|---|
| Plan | intent.md | accepted | Antigravity | Tech Lead (User) · 2026-12-14 |
| Design | spec.md | accepted | Antigravity | Tech Lead (User) · 2026-12-14 |
| Build | plan.md | accepted | Antigravity | Tech Lead (User) · 2026-12-14 |
| Build | AGENTS.md (repo) | accepted | Antigravity | Tech Lead (User) · 2026-12-14 |
| Test | test-plan.md | accepted | Antigravity | Tech Lead (User) · 2026-12-14 |
| Deploy | REVIEW.md (repo) | accepted | Antigravity | Tech Lead (User) · 2026-12-14 |
| Deploy | release.md | accepted | Antigravity | Tech Lead (User) · 2026-12-14 |
| Maintain | monitoring.md | accepted | Antigravity | Tech Lead (User) · 2026-12-14 |

## Supporting skills
| Skill | Location | Version / date | Stages it shaped |
|---|---|---|---|
| frontend-design | `C:\Users\HomePC\.gemini\config\plugins\anthropic-skills\skills\frontend-design\SKILL.md` | 2026 | Design, Build, Test |

## Setup before automation starts
- [x] High-risk sign-off granted by Tech Lead (User).
- [x] CI verification pipeline active in `.github/workflows/ci.yml`.
- [ ] Run `npm run db:deploy` on Render when deploying so `schedule_periods` and `schedule_assignments` tables are created.

## Steps
1. **Schema & migration** · agent · `spec.md`, `plan.md` → Add `SchedulePeriod` & `ScheduleAssignment` to `prisma/schema.prisma`, create additive migration SQL, run `npx prisma generate` → Updated Prisma client · Gate: `prisma generate` exits 0.
2. **Schedule resolution helper** · agent · `spec.md` → Create `src/lib/schedule.ts` → Date-aware schedule resolver · Gate: `npm run lint` exits 0.
3. **Schedule & purge APIs + CLI** · agent · `spec.md` → Create `/api/schedules`, `/api/schedules/[id]`, `/api/admin/purge-deductions`, and `scripts/purge-prior-deductions.ts` + `package.json` script → Auth-hardened backend & CLI · Gate: `npm run lint` exits 0.
4. **Integrate schedule resolution across read sites** · agent · `plan.md` → Wire `src/lib/schedule.ts` into `employees`, `attendance`, `day-summary`, `month-summary`, `check-in/departments`, `deductions.ts`, and `admin/page.tsx` → Automatic date-bound schedule resolution everywhere · Gate: `npm run lint` exits 0.
5. **Frontend UI** · agent · `spec.md`, `plan.md` → Add SVG icons, `/admin/schedule` drag-and-drop builder, sidebar nav link, `EmployeeCalendarModal` active schedule banner, and `/admin/settings` Owner-only purge panel → Complete utilitarian UI · Gate: `npm run lint` & 0-emoji scan pass.
6. **Tests & production build** · agent · `test-plan.md` → Extend `scripts/security-audit-verify.ts`, run `npm run lint`, `npm test`, and `npm run build` → Verified build & tests · Gate: All checks exit 0.
7. **Tech Lead review, deploy & purge execution** · human & agent · `release.md` → Commit & push to `origin/main`, run `prisma migrate deploy` on Render, then run dry-run preview & execute clean-slate purge → Feature live & clean slate complete · Gate: Tech Lead authorization.

## Commands
```
lint:     npm run lint
test:     npm test
build:    npm run build
migrate:  npm run db:deploy
purge:    npm run db:purge-deductions -- --dry-run
          npm run db:purge-deductions -- --confirm
deploy:   git push origin main   # production requires Tech Lead (User)
rollback: git revert <commit-sha> && git push origin main
```

## Parallel work
- Run at the same time (after Step 2): Step 3 (APIs & CLI) and Step 5a (Icons + `/admin/schedule` UI).
- Run in order: Step 1 → Step 2 → Steps 3–5 → Step 6 (Verification) → Step 7 (Review & Release).

## Human decision points
| Decision | Approver | Evidence they review |
|---|---|---|
| Authorize commit & push to `main` | Tech Lead (User) | `npm run lint`, `npm test`, `npm run build`, additive migration SQL |
| Execute clean-slate purge on Render | Tech Lead (User) | Dry-run count preview in `/admin/settings` (or CLI `--dry-run` output) |

## Unresolved questions
None.
