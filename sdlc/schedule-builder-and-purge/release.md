# Release: Drag-and-Drop Schedule Builder & Clean-Slate Purge

Derived from: plan.md (2026-12-14), test-plan.md (2026-12-14) · Status: accepted
Accepted: 2026-12-14 by Tech Lead (User)
Release manager: Tech Lead (User) · Change-management reference: High-risk (Prisma migration + irreversible purge)
Supporting skills: frontend-design (`C:\Users\HomePC\.gemini\config\plugins\anthropic-skills\skills\frontend-design\SKILL.md`)

## Governing rule
The agent may act up to the production gate and cannot pass it.

## Approval gates
| Gate | Trigger (action or path) | Decision | Approver | Where enforced |
|---|---|---|---|---|
| Prisma migration on Render | `prisma migrate deploy` against Render Postgres | Requires Tech Lead approval; additive-only DDL | Tech Lead (User) | Render build/pre-deploy + code review |
| Clean-slate purge execution | `POST /api/admin/purge-deductions` or `npm run db:purge-deductions -- --confirm` | Block without `OWNER` session + typed phrase `PURGE PRIOR DEDUCTIONS` (or `--confirm` flag) | Tech Lead (User) | Runtime API guard + CLI flag |
| Production deploy | `git push origin main` / GitHub Actions `deploy` job | Block without Tech Lead release authorization | Tech Lead (User) | GitHub Actions `production` environment |

## Environments and autonomy
| Environment | What the agent may do | Human gate |
|---|---|---|
| Development (local) | Implement code, generate Prisma client, run `npm run lint`, `npm test`, `npm run build` | None |
| Production (Render + `origin/main`) | Prepare code, migration, and verification evidence only | Tech Lead (User) authorizes push, migration, and clean-slate purge |

## Pipeline
- CI/CD platform: GitHub Actions (`.github/workflows/ci.yml`) + Render auto-deploy from `main`.
- Render build note: Ensure Render's build or pre-deploy command runs `npm run db:deploy` (`prisma migrate deploy`) so `schedule_periods` and `schedule_assignments` tables are created before traffic hits `/admin/schedule`.
- Rollback: `git revert <commit-sha> && git push origin main`. The additive tables (`schedule_periods`, `schedule_assignments`) are harmless if left in place; note that once the clean-slate purge is executed, deleted rows cannot be un-deleted without restoring a Render Postgres backup (run `npm run db:backup` or snapshot on Render first if desired).

## Measurement
- Leading: CI `verify` pass rate and duration (< 3 min).
- Lagging: zero failed migrations or unintended deletions in production.
