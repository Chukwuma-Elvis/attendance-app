# Execution: Frontend Design Revamp

The runbook for taking this change from its current state to production and into maintenance. Any human or agent can follow it. Generated from the artifacts below; update it whenever one of them changes. Progress against these steps, plus all decisions and conventions, is tracked in `WORKLOG.md` in this folder. Log each completed step there.

Change slug: `frontend-design-revamp` · Last updated: 2026-12-07 · Current stage: Execution (Ready to Build)

## Artifact chain
| Stage | Artifact | Status | Owner | Approved by / date |
|---|---|---|---|---|
| Plan | intent.md | accepted | Antigravity | Tech Lead (User) · 2026-12-07 |
| Design | spec.md | accepted | Antigravity | Tech Lead (User) · 2026-12-07 |
| Build | plan.md | accepted | Antigravity | Tech Lead (User) · 2026-12-07 |
| Build | AGENTS.md (repo) | accepted | Antigravity | Tech Lead (User) · 2026-12-07 |
| Test | test-plan.md | accepted | Antigravity | Tech Lead (User) · 2026-12-07 |
| Deploy | REVIEW.md (repo) | accepted | Antigravity | Tech Lead (User) · 2026-12-07 |
| Deploy | release.md | accepted | Antigravity | Tech Lead (User) · 2026-12-07 |
| Maintain | monitoring.md | accepted | Antigravity | Tech Lead (User) · 2026-12-07 |

## Supporting skills
| Skill | Location (folder or link) | Version / date | Stages it shaped |
|---|---|---|---|
| frontend-design | `C:\Users\HomePC\.gemini\config\plugins\anthropic-skills\skills\frontend-design\SKILL.md` | 2026 | Design, Build, Test |

Candidate skills to write (inconsistently enforced conventions found during intake):
- Repo-specific UI token & anti-slop lint check · owner: Tech Lead (User) · also needs a hard guardrail: no (covered by `REVIEW.md` Design / UI pass)

## Setup before automation starts
- [x] UI Design System conventions recorded in `AGENTS.md`.
- [x] `Design / UI` review pass added to `REVIEW.md`.
- [x] CI verification workflow active in `.github/workflows/ci.yml` (`lint`, `test`, `build`, `production` gate).
- [ ] Local dependencies installed (`npm install`) so the agent can run the full feedback loop (`npm run lint`, `npm test`, `npm run build`).

## Steps
Each step: actor · input → action → output · gate before the next step.

1. **Bootstrap local workspace** · agent · `package.json` → Run `npm install` (if `node_modules/` missing) → Ready local toolchain · Gate: `npm run lint` and `npm test` run cleanly before edits.
2. **Foundation tokens, fonts, logo & icons** · agent · `spec.md`, `plan.md` → Copy `app_logo.png` to `public/app-logo.png`, update `tailwind.config.ts`, `src/app/globals.css`, `src/app/layout.tsx`, create `src/components/ui/Icons.tsx` → Design system foundation · Gate: `npm run lint` exits 0.
3. **Revamp Login & Admin Shell** · agent · `spec.md`, `plan.md` → Update `src/app/login/page.tsx`, `src/app/admin/layout.tsx`, `MobileSidebar.tsx`, `LogoutButton.tsx` → Cohesive auth and deep-slate navigation shell · Gate: `npm run lint` exits 0.
4. **Revamp Mobile Check-In Terminal** · agent · `spec.md`, `plan.md` → Update `src/app/check-in/page.tsx` and `src/app/check-in/components/*` (presentation only; zero handler changes) → Crisp mobile check-in terminal · Gate: `npm run lint` and `npm test` (46/46) exit 0.
5. **Revamp Admin Core & Management Views** · agent · `spec.md`, `plan.md` → Update Dashboard, `WeeklyAttendanceTable`, Attendance, Month/Day Summaries, `CalendarGrid`, Infractions, Employees, `EmployeeCalendarModal`, Deductions, Settings, Approvals → Full utilitarian admin suite · Gate: `npm run lint`, `npm test`, and `npm run build` exit 0.
6. **Anti-Slop, Frozen-Path & Visual Verification** · agent · `test-plan.md` → Static scan (0 emojis in `src/app/`, 0 `#1d4ed8`, 0 backend/security diffs) + browser check at 375px and 1280px → Verification report · Gate: All `test-plan.md` done-targets green.
7. **Tech Lead Review & Production Release** · human & agent · `release.md`, `REVIEW.md` → Review diff and visual evidence, commit, and push to `origin/main` → Live deployment via `.github/workflows/ci.yml` · Gate: Tech Lead authorization.

## Commands
```
build:    npm run build
test:     npm test
lint:     npm run lint
deploy:   git push origin main   # production requires Tech Lead (User)
rollback: git revert <revamp-commit-sha> && git push origin main
```

## Parallel work
- Run at the same time (after Step 2): Step 3 (Login & Admin Shell), Step 4 (Mobile `/check-in`), Step 5a (Admin Core Views), Step 5b (Admin Management Views).
- Run in order: Step 1 → Step 2 → Parallel Tracks (3, 4, 5a, 5b) → Step 6 (Verification) → Step 7 (Review & Release).

## Human decision points
| Decision | Approver | Evidence they review |
|---|---|---|
| Authorize implementation start | Tech Lead (User) | Accepted `EXECUTION.md` and artifact chain |
| Authorize commit & push to `main` | Tech Lead (User) | `npm run lint`, `npm test` (46/46), `npm run build`, frozen-path diff, and visual check |

## Automation roadmap
| Trigger | Starts | Automated now? |
|---|---|---|
| intent.md accepted | spec pass | no (manual) |
| spec.md accepted | planning | no (manual) |
| push / PR to `main` | CI verify + production gate | yes (`.github/workflows/ci.yml`) |
| post-release regression | new `intent.md` | no (manual triage) |

## Measurement
| Stage | Leading indicator | Lagging indicator |
|---|---|---|
| Plan | Time from intake to accepted `intent.md` | Post-spec edits to `intent.md` |
| Design | Time from `intent.md` to accepted `spec.md` | Rework to `spec.md` after `plan.md` |
| Build | First-pass build & lint success | Diff match against `plan.md` |
| Test | First-pass CI `verify` success | Regressions within 14 days |
| Deploy | CI duration (< 3 min) & review turnaround | Rollbacks or gate violations (target: 0) |
| Maintain | Time from report to triaged `intent.md` | Repeat UI/accessibility incidents (target: 0) |

## Unresolved questions
None. All questions from Intake through Maintain have been resolved.
