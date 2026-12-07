# Release: Frontend Design Revamp

Derived from: plan.md (2026-12-07), test-plan.md (2026-12-07) · Status: accepted
Accepted: 2026-12-07 by Tech Lead (User)
Release manager: Tech Lead (User) · Change-management reference: not required (standard UI revamp)
Supporting skills: frontend-design (`C:\Users\HomePC\.gemini\config\plugins\anthropic-skills\skills\frontend-design\SKILL.md`)

## Governing rule
The agent may act up to the production gate and cannot pass it.

## Approval gates
Each gate is a deterministic pre-action check (allow / ask / block). A block explains the reason and the route to approval.
| Gate | Trigger (action or path) | Decision | Approver | Where enforced |
|---|---|---|---|---|
| Production release | `git push origin main` / GitHub Actions `deploy` job (`environment: production`) | block without release authorization | Tech Lead (User) | GitHub Actions `production` environment + human approval |
| Frozen backend & security paths | Edits to `src/app/api/**`, `src/lib/**`, `prisma/**`, `next.config.mjs`, `scripts/security-audit-verify.ts` | block for this UI revamp | Tech Lead (User) | `REVIEW.md` compliance pass & diff check |
| CI verification | Any PR or push to `main` | block merge/deploy on non-zero exit from `npm run lint`, `npm test`, or `npm run build` | Automated (`verify` job) | `.github/workflows/ci.yml` |

## Environments and autonomy
| Environment | What the agent may do | Human gate |
|---|---|---|
| Development (local) | Edit frontend files, run `npm run lint`, `npm test`, `npm run build`, and visually inspect local dev server | None |
| Staging / Preview | Not applicable: this repo deploys directly from `main` after local + CI verification | Tech Lead (User) |
| Production (`origin/main`) | Prepare commits, verification evidence, and PR/diff summary only | Tech Lead (User) authorizes push and production deployment |

## Pipeline
- CI/CD platform: GitHub Actions (`.github/workflows/ci.yml`)
- Read-only agent steps: triage failed CI builds, summarize TypeScript/security audit failures, draft release notes.
- Write steps (always reviewed before `main`): UI implementation, anti-slop cleanup, documentation updates.
- Execution: sandboxed local/CI execution, short-lived scoped tokens, no standing production credentials in repo or logs.
- Deployment tools exposed to the agent: local verification (`lint`, `test`, `build`) and `git` (push only on explicit Tech Lead authorization).

## Rollback
- Command: `git revert <revamp-commit-sha> && git push origin main` (triggers `.github/workflows/ci.yml` verify + production gate to restore the prior UI cleanly; zero DB migrations to roll back).
- Last rehearsed in staging: Not applicable (no staging environment; rollback is a pure presentation-layer git revert).
- Rehearsal cadence: Verified on-demand via dry-run `git revert --no-commit` if needed before production cutover.

## Measurement
- Leading: time from implementation completion to first Tech Lead review; CI `verify` job duration (< 3 minutes).
- Lagging: UI defects or rollbacks within 14 days of release; gate violations reaching production (target: 0).
