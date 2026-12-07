# Monitoring: Frontend Design Revamp

Derived from: intent.md success criteria (2026-12-07), release.md (2026-12-07) · Status: accepted
Accepted: 2026-12-07 by Tech Lead (User)
Service owner: Tech Lead (User) · On call: Tech Lead (User)
Supporting skills: frontend-design (`C:\Users\HomePC\.gemini\config\plugins\anthropic-skills\skills\frontend-design\SKILL.md`)

## Principle
Detection stays deterministic: CI verification and runtime/application logs detect regressions without any model in the detection loop. The agent is invoked only after a threshold is breached, and the tier sets what it may do.

## Metrics
| Metric | Source | Baseline | Why it matters |
|---|---|---|---|
| CI `verify` pass rate (`lint`, `test`, `build`) | GitHub Actions (`.github/workflows/ci.yml`) | 100% on `main` | Catches TypeScript, security-audit, or Next.js build regressions before deploy. |
| Mobile `/check-in` submission error rate (HTTP 4xx/5xx on `POST /api/check-in`) | Server logs / hosting platform logs | Rolling 30-day baseline | Detects client-side payload, PIN, WebAuthn, or geofence UI regressions immediately. |
| Next.js production bundle size & build time | GitHub Actions `npm run build` output | < 3 minutes CI runtime; zero new UI deps | Ensures design revamp introduces no bloat or font/asset loading regressions. |
| Admin UI client runtime errors | Browser console / user reports | 0 uncaught exceptions | Ensures refactored tables, modals, and filters stay rock-solid. |

## Control bands and response tiers
```yaml
metric: checkin_client_error_rate
baseline: rolling_30d
rules: western_electric        # catches slow drift as well as spikes
tiers:
  1sigma: { action: log }
  2sigma: { action: diagnose, tools: "read-only" }
  3sigma: { action: propose, routes: [pull_request, runbook:rollback] }
```

## Trigger layer
- GitHub Actions `.github/workflows/ci.yml` on every PR and push to `main`, plus manual incident triage by Tech Lead when user-reported or log-observed error spikes occur.
- Any agent diagnosis runs stateless, read-only first, in a sandbox, with zero standing production credentials.

## Closing the loop
1. When a post-release UI or check-in regression is confirmed, the agent writes its diagnosis as a new `sdlc/<new-slug>/intent.md` (anomaly, evidence, proposed outcome, affected routes, open questions).
2. Tech Lead (User) triages the queue: fix now, schedule, or dismiss.
3. When a fix ships, add the lesson to `AGENTS.md` ("Mistakes to avoid") and add a regression check where deterministic.

## Pre-approved runbooks
| Runbook | When the agent may trigger it | Approved by |
|---|---|---|
| Presentation-layer rollback (`git revert <revamp-commit-sha>`) | Propose / prepare only when `/check-in` or `/admin` experiences a blocking UI regression; push requires Tech Lead authorization | Tech Lead (User) |

## Incident channel
- Channel: Direct Tech Lead review / GitHub Issues · The agent participates under its own identity: yes (annotated commits/PRs)
- Post-mortems: `lessons/<YYYY-MM>-<slug>.md` (if a production incident occurs)

## Measurement
- Leading: time from CI failure or error report to a triaged `intent.md` or fix PR.
- Lagging: zero repeat UI/accessibility regressions of the same class; zero check-in completion drop after rollout.
