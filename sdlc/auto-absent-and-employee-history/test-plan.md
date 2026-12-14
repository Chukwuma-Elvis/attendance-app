# Test plan: Automatic Absent Marking & Employee Monthly History

Derived from: spec.md (2026-12-14), plan.md (2026-12-14) · Status: accepted
Accepted: 2026-12-14 by Tech Lead (User · auto-accept)

## Feedback loop
| Check | Command | Passing looks like |
|---|---|---|
| Lint | `npm run lint` | Exits 0 (0 TypeScript errors) |
| Test | `npm test` | Exits 0; all existing 58 + new auto-absent & history security assertions pass |
| Build | `npm run build` | Exits 0; all routes compile cleanly |

## Traceability
| Requirement | Test(s) | Type |
|---|---|---|
| R1, N2 | Unit tests for `hasCheckInWindowClosed` (before/after end, overnight shifts) + static check for `skipDuplicates: true` | unit / static |
| R2 | `npm run lint` & `npm run build` across all wired routes | build |
| R3, N1 | Static security audit of `/api/check-in/history` (`isValidId`, `checkRateLimit`, `safeErrorResponse`, zero `role`/`pinHash`/GPS leaks) | static / security |
| R4, N3, N4 | `/check-in` compiles cleanly with 0 emojis and zero new runtime dependencies | build / static |
