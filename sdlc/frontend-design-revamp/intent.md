# Intent: Frontend Design Revamp

Author: Tech Lead (User) · Product owner: Tech Lead (User) · Status: accepted
Created: 2026-12-07 · Accepted: 2026-12-07 by Tech Lead (User)
Source document: User brief: "revamp the whole front end and remove tell tale signs of AI slop" · Entry route: idea
Source of truth: repository
Supporting skills: frontend-design (`C:\Users\HomePC\.gemini\config\plugins\anthropic-skills\skills\frontend-design\SKILL.md`)

## Problem
The current `attendance-app` frontend reads as a generic, AI-generated Tailwind prototype rather than an intentional operational product:
- **Disconnected generic palette:** `tailwind.config.ts` uses default Tailwind `blue-700` (`#1d4ed8`) and `bg-gray-50` rather than deriving a cohesive neutral + accent system from `app_logo.png` (deep slate/navy + emerald verification mark).
- **Uniform SaaS-card kit:** Every surface uses the identical `.card` (`bg-white rounded-xl shadow-sm border border-gray-200`) regardless of information hierarchy.
- **Default typography & tabular misalignment:** No intentional typeface loaded in `layout.tsx`; numeric columns, currency amounts (NGN), and timestamps lack tabular figures and disciplined type hierarchy.
- **AI-template chrome and copy:** Emoji icons (`📱`) in navigation and links, trailing `→` arrows on links, ALL-CAPS tracked eyebrow labels (`uppercase tracking-wide`) above stat cards, and rounded pill clouds (`rounded-full bg-red-50`) for ranked deduction data.

## Proposed outcome
Replace the presentation layer across all routes with a crisp, utilitarian operations interface tailored to daily workforce attendance and payroll-deduction management:
- **Employees (`/check-in`)** get a fast, confident, mobile-first check-in experience with clear location status, tactile biometric/PIN controls, and zero visual clutter.
- **Admins (`/login`, `/admin/*`)** get a calm, high-density workspace with sharp typography, tabular numeric alignment, scannable tables, purposeful status indicators, and consistent navigation — visibly grounded in the `app_logo.png` identity.

## Affected users and systems
- Users:
  - Employees performing daily biometric or 6-digit PIN check-in/check-out on mobile devices.
  - Department admins and HR/operations leads managing attendance marks, summaries, infractions, deductions, approvals, employees, and venue settings.
- Systems:
  - Next.js App Router frontend pages and components under `src/app/` (`/`, `/login`, `/check-in`, `/admin/*`), `src/app/globals.css`, and `tailwind.config.ts`.
  - Brand asset `app_logo.png` (to be surfaced cleanly via `public/`).

## Constraints
- **Zero backend/API or security regressions:** Do not alter API route contracts, Prisma schema, server-side geofencing (`/api/check-in/location-check`, `/api/check-in`), rate limiting, or PentAGI security hardening. All 46 security audit tests (`npm test`) must continue to pass.
- **Performance preservation:** Preserve `@tanstack/react-virtual` virtualization, memoized check-in components, and `useCachedFetch` optimizations from `sdlc/ui-performance-opt`.
- **Accessibility & mobile ergonomics:** Enforce WCAG AA color contrast across all surfaces/states, visible keyboard focus rings, `prefers-reduced-motion` support, and iOS Safari 16px input anti-zoom + safe-area insets on `/check-in`.
- **Verification gates:** `npm run lint` (`tsc --noEmit`), `npm test`, and `npm run build` must exit 0.

## Out of scope
- Backend API changes, database migrations, or changes to attendance/deduction calculation logic.
- New product features (e.g., new check-in methods, new export formats, dark-mode toggle unless explicitly requested later).
- Changing authentication/session flows or CI/CD pipeline structure.

## Success criteria
- Every route (`/login`, `/check-in`, and all `/admin/*` pages) uses the unified utilitarian design tokens (palette derived from `app_logo.png`, deliberate typeface pair with tabular numerals, consistent spacing/surface hierarchy).
- Zero remaining AI-slop tells: no emoji UI icons, no trailing `→` on buttons/links, no gratuitous ALL-CAPS eyebrow labels, no identical shadow-card boilerplate, and direct active-voice microcopy.
- Zero regressions: `npm run lint`, `npm test` (46/46), and `npm run build` pass cleanly, and mobile `/check-in` + desktop/mobile `/admin/*` layouts verify cleanly at mobile (375px) and desktop (1280px+) viewports.

## Open questions
None at Stage 1 — all intake decisions (D1–D6) are settled.

## Measurement
- Leading: time from intake to accepted `intent.md` (git timestamps).
- Lagging: whether `intent.md` is accepted into Design without scope churn, and number of post-merge UI bug/polish follow-ups.
