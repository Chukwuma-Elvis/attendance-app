# Monitoring: Automatic Absent Marking & Employee Monthly History

Derived from: intent.md (2026-12-14), release.md (2026-12-14) · Status: accepted
Accepted: 2026-12-14 by Tech Lead (User · auto-accept)

## Metrics
- GitHub Actions `verify` pass rate (`lint`, `test`, `build`): target 100%.
- HTTP 5xx rate on `/api/check-in/history`: target 0%.
- Auto-absent records (`checkInMethod = "AUTO_ABSENT"`) created only for scheduled employees after `checkInEndTime`.
