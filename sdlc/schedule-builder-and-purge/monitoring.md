# Monitoring: Drag-and-Drop Schedule Builder & Clean-Slate Purge

Derived from: intent.md (2026-12-14), release.md (2026-12-14) · Status: accepted
Accepted: 2026-12-14 by Tech Lead (User)
Service owner: Tech Lead (User) · On call: Tech Lead (User)
Supporting skills: frontend-design (`C:\Users\HomePC\.gemini\config\plugins\anthropic-skills\skills\frontend-design\SKILL.md`)

## Principle
Detection stays deterministic via CI verification and server/database logs. The agent is invoked only after a threshold or incident is reported.

## Metrics
| Metric | Source | Baseline | Why it matters |
|---|---|---|---|
| CI `verify` pass rate (`lint`, `test`, `build`) | GitHub Actions (`.github/workflows/ci.yml`) | 100% on `main` | Catches TypeScript, security-audit, or Prisma schema regressions before deploy. |
| HTTP 5xx rate on `/api/schedules*` and `/api/admin/purge-deductions` | Render server logs | 0% | Detects missing migration (`P2021`) or transaction errors immediately. |
| Deduction totals immediately post-purge | `/admin/deductions` & `/admin/month-summary` | ₦0 for all dates `< purgeDate` | Verifies clean-slate outcome while confirming `PRESENT`/`EXCUSED` counts remain intact. |

## Control bands and response tiers
```yaml
metric: schedule_and_purge_api_5xx_rate
baseline: rolling_30d
rules: western_electric
tiers:
  1sigma: { action: log }
  2sigma: { action: diagnose, tools: "read-only" }
  3sigma: { action: propose, routes: [pull_request, runbook:rollback] }
```

## Trigger layer
- GitHub Actions `.github/workflows/ci.yml` on PRs and pushes to `main`, plus Render deploy/runtime logs.

## Closing the loop
1. Any post-release schedule or purge anomaly becomes a new `sdlc/<new-slug>/intent.md`.
2. Tech Lead triages and approves fix; lessons are added to `AGENTS.md` and `scripts/security-audit-verify.ts`.

## Pre-approved runbooks
| Runbook | When the agent may trigger it | Approved by |
|---|---|---|
| Code rollback (`git revert <commit-sha>`) | Propose only if `/admin/schedule` or schedule resolution causes 5xx; push requires Tech Lead approval | Tech Lead (User) |

## Incident channel
- Channel: Direct Tech Lead review / GitHub Issues
- Post-mortems: `lessons/<YYYY-MM>-<slug>.md`

## Measurement
- Leading: time from error log to triaged `intent.md`.
- Lagging: zero repeat schedule or data-integrity incidents.
