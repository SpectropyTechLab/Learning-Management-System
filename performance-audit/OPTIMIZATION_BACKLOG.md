# Optimization Backlog (No Optimizations Implemented)

| Order | Candidate | Evidence gate | Expected MVP value | Effort | Risk |
|---:|---|---|---|---|---|
| 1 | Frontend route/feature splitting | Primary JS 5.30 MB; confirm authenticated navigation waterfall | High | Medium | Lazy boundary/regression risk |
| 2 | PWA cache-scope reduction | 11.23 MiB precache; first measure SW on/off | High | Medium | Offline regression |
| 3 | Auth bootstrap consolidation | Requires six successful login traces | High | Medium | Security/session regression |
| 4 | Studio save bulk operations | Requires 1/10/25/50/100-element matrix | High | Medium | Transaction/ordering regression |
| 5 | Role bootstrap query reduction | Requires equivalent role fixtures | Medium–High | Medium | Tenant/permission regression |
| 6 | Community pagination/index evaluation | Current P95 99.086 ms; test representative volume and EXPLAIN | Medium | Low–Medium | API contract/query-plan risk |
| 7 | Health checks in parallel | Component timings verify sequential cost | Low user impact | Low | Monitoring semantics |
| 8 | Studio render tuning | Requires React Profiler evidence | Unknown | Unknown | Premature memoization |

This is a proposal for review. The audit made no optimization, schema, pool, permission or caching behavior change.
