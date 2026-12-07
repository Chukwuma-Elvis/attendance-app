# Test plan: Frontend Design Revamp

Derived from: spec.md (2026-12-07), plan.md (2026-12-07) · Status: accepted
Accepted: 2026-12-07 by Tech Lead (User)
Supporting skills: frontend-design (`C:\Users\HomePC\.gemini\config\plugins\anthropic-skills\skills\frontend-design\SKILL.md`)

## Feedback loop
The agent runs these itself and iterates until they pass, before any human reviews the work.
| Check | Command | Passing looks like |
|---|---|---|
| Lint / Type-check | `npm run lint` (`tsc --noEmit`) | Exits 0 with zero TypeScript errors. |
| Security Test Suite | `npm test` (`tsx scripts/security-audit-verify.ts`) | Exits 0; all 46/46 security assertions pass. |
| Production Build | `npm run build` (`prisma generate && next build`) | Exits 0; Next.js production bundle compiles cleanly with zero errors. |
| Anti-Slop & Frozen-Path Audit | Static scan over `src/app/` and `git diff --name-only` | 0 emoji UI icons in `src/app/`, 0 `#1d4ed8` brand remnants, 0 edits under `src/app/api/` or `src/lib/`. |
| Visual (UI) | Browser inspection at `375x812` (mobile) and `1280x800` (desktop) | Matches `spec.md` token system and wireframes across `/login`, `/check-in`, and `/admin/*` with zero horizontal overflow. |

## Done-targets
- `npm run lint` exits 0.
- `npm test` exits 0 with 46/46 passing assertions.
- `npm run build` exits 0.
- Static audit confirms zero emoji icons in UI chrome (`src/app/`), zero `#1d4ed8` / default `blue-700` brand remnants, and zero modifications to `src/app/api/**`, `src/lib/**`, or `prisma/**`.
- Visual check confirms clean rendering at 375px and 1280px across `/login`, `/check-in`, and `/admin/*`, with visible keyboard `:focus-visible` outlines and working interactive flows (login, check-in selection/mode tabs, admin sidebar drawer, tables, and modals).

## Traceability
| Requirement | Test(s) | Type |
|---|---|---|
| R1 | Token & font audit (`tailwind.config.ts`, `globals.css`, `layout.tsx`) + `npm run build` | static / build |
| R2 | Verify `public/app-logo.png` renders + static grep confirming 0 emoji icons in `src/app/` | static / visual |
| R3 | `/login` render check at 375px & 1280px + login submission check | visual / manual |
| R4 | `/check-in` render check at 375px (header strip, flat sections, location status, Biometric/PIN tabs, check-in/out actions) | visual / manual |
| R5 | `/admin` desktop rail (`240px`, `#0F172A`) and 375px mobile drawer check + `aria-current="page"` & logout | visual / manual |
| R6 | All `/admin/*` routes checked for hairline panels, `tabular-nums`, ranked Top Deductions, modals, and filters | visual / manual |
| N1 | `npm test` (46/46) + `git diff --name-only` confirming frozen backend/security paths untouched | integration / static |
| N2 | Token contrast check (≥ 4.5:1), keyboard Tab `:focus-visible` walkthrough, `prefers-reduced-motion` presence in `globals.css` | manual / static |
| N3 | 375px overflow check across `/login`, `/check-in`, `/admin/*` + verify 16px coarse-pointer input rule and `.safe-*` classes | visual / static |
| N4 | `package.json` diff confirms zero new UI runtime deps; virtualization refs preserved; `npm run lint` & `npm run build` pass | static / build |

## Bug fixes: test first
1. If any UI regression or security failure is found during verification, reproduce it first (as an assertion in `scripts/security-audit-verify.ts` for security/API regressions, or a documented reproducible viewport/interaction check for UI regressions).
2. Confirm the failure for the expected reason.
3. Fix the presentation code without weakening any existing test assertion.

## Protecting the loop
- Review rule (`REVIEW.md`): Reject any diff in this change that weakens `scripts/security-audit-verify.ts` or modifies frozen backend/security files (`src/app/api/**`, `src/lib/**`, `next.config.mjs`).
- CI gate (`.github/workflows/ci.yml`): Runs `npm run lint`, `npm test`, and `npm run build` automatically on every PR and push to `main`.

## Evals (ongoing agent work)
Not applicable: this repository currently uses deterministic CI verification (`npm run lint`, `npm test`, `npm run build`) and human Tech Lead visual sign-off rather than a standalone `evals/` benchmark suite. Any UI or security regression discovered post-release will be added to `AGENTS.md` ("Mistakes to avoid") and `scripts/security-audit-verify.ts` (if security-related).

## Measurement
- Leading: first-pass CI success rate (`verify` job in `.github/workflows/ci.yml`) on the revamp PR.
- Lagging: post-merge visual or functional regressions reported within 14 days of deployment.
