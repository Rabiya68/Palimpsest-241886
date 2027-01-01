# Royal Archive board

Rabiya, 241886 owns all three stories in GitHub issue #1.

| Story | Acceptance criteria | Dependency | Review |
|---|---|---|---|
| Historian can challenge a reading | Independent counts match and every smaller subset is tested | Catalogue | Local tests passed |
| Examiner can revisit a correction | Frozen v7 and v8 are independently reproducible and labelled | Ledger | Passed in Chrome, human observation pending |
| Curator can survive replica loss | One accepted key per decision and load evidence | Transactional API | Passed after NGINX change |

Done requires implemented source, an independent check, review of failure paths, a passing build and a rehearsal against the tagged image. Release promotion also requires the designated environment approval.
