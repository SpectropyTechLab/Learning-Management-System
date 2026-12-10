# Frontend Rendering Performance

## Measured public production pages (Phase 1 baseline)

| Page | Runs | Median load | Median LCP | Transfer | Notes |
|---|---:|---:|---:|---:|---|
| Landing | 5 | 518.3 ms | 772 ms | 8.78 MB | Cold/warm cache separation was not sufficient for a stable P95. |
| Login | 5 | 512.2 ms | 792 ms | 1.59 MB | Uses the shared eager application bundle. |
| Courses | 5 | 645.2 ms | 696 ms | Not retained | One outlier; p95 2.55 s. |

Production build artifacts measured in Phase 1: primary JS **5,300,260 bytes raw / 1,418,866 bytes gzip**; CSS **359,172 / 53,969 bytes gzip**; model-viewer **1,074,193 / 300,565 bytes gzip**; MathLive **822,451 / 227,730 bytes gzip**. The service worker precache contains **45 entries / 11.23 MiB raw**, including 19 Studio Lab entries.

Authenticated dashboard, Studio editor/player initialization, React commit time, avoidable re-renders, service-worker enabled/disabled comparison, parse/compile/execute attribution and subsequent navigation remain **Not Measured** because no authorized browser session was available. Source-file size is not treated as rendering proof.
