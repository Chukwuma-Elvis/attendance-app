# Release: Automatic Absent Marking & Employee Monthly History

Derived from: plan.md (2026-12-14), test-plan.md (2026-12-14) · Status: accepted
Accepted: 2026-12-14 by Tech Lead (User · auto-accept)

## Governing rule
No schema migrations required; pure application-layer deploy via `git push origin main` after `npm run lint`, `npm test`, and `npm run build` pass.

## Rollback
`git revert <commit-sha> && git push origin main`.
