# Spectropy LMS — Consolidated Performance Review and Implementation Plan

**Review date:** 9 December 2026  
**Code baseline:** `4ec567c67a0c4d18e77712c7f7b88b58ac89028b` plus preserved uncommitted developer work  
**Scope:** analysis and planning only; no performance or functional fix implemented

## Section 1 — Existing audit assessment

### What was already covered

Phase 1 established the architecture, 124 frontend routes, six roles, production bundle and PWA footprint, public-page loading baseline, static authentication flow, Studio save implementation and ten findings (`PERF-01`–`PERF-10`). Phase 2 reconciled 376 Express declarations into 374 unique method/path signatures, measured five safe operations over 20 runs, separated backend-inclusive/exclusive time from database pool wait, query execution and external-dependency time, and recorded concurrency and instrumentation overhead.

The prior reports, raw measurements and endpoint inventory remain the evidence baseline. They were not replaced or rerun.

### Targeted supplementary review

No additional comprehensive audit was necessary. A narrow source revalidation checked whether the ten findings still exist in the current tree:

- `AppRoutes.tsx` still has 99 static route imports and no `React.lazy` route boundary.
- The PWA config now excludes `simulation-runtimes`, which partially improves `PERF-02`, but still permits the large primary bundle and Studio Lab files in precache.
- Successful login still sets the token and causes `useAuth` to call `/auth/me`.
- Login and `/auth/me` both run user enrichment, while only `/auth/me` loads permissions and module visibility.
- Studio save still executes element, mapping, zoom-link and tag inserts sequentially.
- Community retrieval still returns the entire table without pagination.
- The health endpoint still performs PostgreSQL and Storage checks sequentially.
- Public measurements still show negligible pool-acquisition wait; no pool-size change is justified.

The revalidation found one additional confirmed implementation problem, `FUNC-01`: two routers declare `POST /api/studio/sessions/:sessionId/publish`. Mount order selects `publishSessionRelease`, which returns `{ release }`, while `studioWorkflowApi.ts` expects `{ data }`. The current UI ignores the returned value, so publishing can succeed, but the API contract is internally inconsistent and the workflow handler is unreachable for that path.

### Areas that remain unverified

Successful six-role login timing, authenticated dashboard readiness, role-to-role query cost, React commit/re-render measurements, service-worker enabled/disabled impact and Studio save scaling remain unavailable because approved accounts and isolated mutable fixtures were not supplied. These blockers do not prevent practical prioritization, but they do prevent claiming measured impact or expected percentage improvements for those items.

## Section 2 — Executive summary

### Finding counts

| Classification | Count | Notes |
|---|---:|---|
| Total consolidated findings | 11 | Ten existing findings plus one newly confirmed route-contract issue |
| Confirmed or code-confirmed | 7 | `PERF-01`, `PERF-03`, `PERF-05`, `PERF-07`, `PERF-10`, `FUNC-01`; `PERF-02` is confirmed statically but runtime impact is partial |
| Suspected / runtime-unverified | 2 | `PERF-04`, `PERF-06` |
| Resolved or no current problem demonstrated | 1 | `PERF-09`: current public samples do not show pool contention |
| Observability partially resolved / deferred | 1 | `PERF-08` |
| P0 | 0 | No evidenced freeze, data-integrity, security or completely broken operation |
| P1 | 4 | `PERF-01`, `PERF-02`, `PERF-03`, `PERF-05` |
| P2 | 4 | `PERF-04`, `PERF-06`, `PERF-07`, `FUNC-01` |
| P3 | 1 | `PERF-10` |
| Deferred / closed | 2 | `PERF-08`, `PERF-09` |

### Most significant causes of lag

1. **Eager frontend delivery:** 99 statically imported route modules contribute to a 5.30 MB raw / 1.42 MB gzip primary JavaScript bundle delivered even when a user needs only one role-specific page.
2. **Large PWA installation footprint:** 45 precache entries total 11.23 MiB raw. Simulation runtimes are now excluded, but other optional assets remain in the install path.
3. **Split authentication bootstrap:** login performs user lookup, password verification, token persistence and enrichment, then the token transition triggers `/auth/me`, which repeats authentication/user enrichment and additionally loads permissions and module visibility.
4. **Element-by-element Studio persistence:** save deletes all screen elements and rebuilds elements, mappings, zoom links and tags using sequential queries inside one transaction.

No measured backend bottleneck currently exists for public community reads: P50 is 54.102 ms, with 50.277 ms in PostgreSQL and only 0.410 ms waiting for a connection. The large frontend footprint is therefore the best-supported first user-experience target.

## Section 3 — Consolidated issue register

| ID | Module | Category | Issue and current behavior | Root cause and evidence | Source location | Timing | User impact | Priority | Confidence | Effort | Risk | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| PERF-01 | Application shell/routes | Frontend | Every role downloads and evaluates the same large route graph before using a page. | 99 static imports, zero lazy route imports; primary JS 5.30 MB raw / 1.42 MB gzip. Public landing/login loads were 518.3/512.2 ms median with 772/792 ms median LCP. | `frontend/src/app/routes/AppRoutes.tsx:8-108` | Page baselines available; parse/execute split Not Measured | Slower startup for every user and unnecessary transfer of unrelated role features | P1 | Confirmed | Medium | Medium | Unresolved |
| PERF-02 | PWA/Workbox | Frontend/API | First install precaches a large optional resource set. | 45 entries / 11.23 MiB raw. `simulation-runtimes` are now excluded, partially reducing scope; the 6 MiB limit still allows the primary bundle and Studio labs. | `frontend/vite.config.ts:12-51` | SW A/B impact Not Measured | Background transfer, slower first installation and cache pressure | P1 | Partially verified | Medium | High: offline behavior | Partially resolved |
| PERF-03 | Login/auth bootstrap | Authentication/API | After successful login, token state triggers `/auth/me`; user enrichment is repeated and dashboard readiness waits for the second bootstrap. | Frontend token effect invokes `refreshUser`; login and `/me` both call `enrichAuthUser`. Login does not return permissions/module visibility, so `/me` is currently required rather than safely removable. | `frontend/src/features/auth/hooks/useAuth.tsx:141-209`; `backend/services/auth.service.js:96-143`; `backend/routes/auth.routes.js:16-34`; `backend/services/authUser.service.js:58-70` | Negative-user login: 57.290 ms P50 / 74.853 ms P95. Successful journey Not Measured | Extra request and repeated enrichment on every sign-in; role-specific delay is plausible | P1 | Code-confirmed; runtime impact blocked | Medium | High: session/permission security | Unresolved, dependent on role fixtures |
| PERF-04 | Authorization and role enrichment | Authentication/database | School roles may execute more membership, batch, assignment and permission work than platform roles. | School-name enrichment can query membership then batch fallback; permission loading performs role and user-override queries. No equivalent-account runtime comparison exists. | `backend/services/authUser.service.js:25-64`; `backend/middleware/auth.js:283-330` | Not Measured | Potentially slower Teacher, Student and School Owner bootstrap | P2 | Suspected runtime impact | Medium | High: tenant isolation | Blocked |
| PERF-05 | Studio screen save | Database/backend | Saving a screen rebuilds child records sequentially; query count scales with elements, resources, zoom links and tags. | `DELETE`, then per-element `INSERT`, optional mapping/zoom inserts and per-tag inserts inside one transaction. | `backend/services/studioScreens.service.js:769-897` | 1/10/25/50/100-element matrix Not Measured | Increasing save delay for complex teaching screens; transaction held longer | P1 | Confirmed inefficient implementation; runtime impact blocked | Medium | High: ordering/data integrity | Unresolved, dependent on isolated fixture |
| PERF-06 | Studio editor/player | Rendering/frontend | Very large components are eagerly included; actual re-render cost is unknown. | `TeachingStudioPage.tsx` is 509,601 bytes and `StudioSessionPlayerPage.tsx` is 171,877 bytes. Source size and effect count are risks, not proof of slow rendering. | `frontend/src/features/teaching-studio/TeachingStudioPage.tsx`; `StudioSessionPlayerPage.tsx` | Render/commit time Not Measured | Potential slow editor/player initialization and maintenance-related regressions | P2 | Suspected | High | High | Dependent on PERF-01 and profiler evidence |
| PERF-07 | Community content | Database/API | The public endpoint reads and transforms every community row and every media item. | No `LIMIT`, cursor or page filter; response is flattened in application memory. Current DB time dominates but remains healthy at current volume. | `backend/controllers/community.controller.js:75-107` | API 54.102 ms P50 / 99.086 ms P95; DB 50.277 ms P50 | Limited present impact; response and query cost will grow with content | P2 | Confirmed implementation, current performance healthy | Medium | Medium: API contract | Unresolved growth risk |
| PERF-08 | Diagnostics | Observability | Phase 1 lacked layer timing. Phase 2 added opt-in backend/DB instrumentation but not full frontend/role segments. | Development-only request IDs, timing headers and query timers now exist. Successful journey marks remain blocked. | `backend/diagnostics/performanceAudit.js`; `backend/middleware/performanceAudit.js` | Instrumentation overhead below measurement resolution | Sufficient for MVP backend baselines; no user-facing defect | Deferred | Partially resolved | Low | Low | Keep opt-in; no monitoring platform needed |
| PERF-09 | PostgreSQL pool | Infrastructure | Phase 1 suspected pool contention. Public runtime data does not support it. | Pool-wait P50 was ~0.4–0.5 ms; concurrency-10 community median was 61.482 ms across 50 requests with zero errors. | `backend/config/db.js` and `RAW_MEASUREMENTS.json` | Measured | No demonstrated user issue | Deferred | Confirmed no current public contention | None | High if changed without evidence | Closed pending authenticated load evidence |
| PERF-10 | Health check | Backend/external | Database and Storage health probes run sequentially. | DB 47.559 ms P50 plus Storage 78.583 ms P50 contributes to 131.692 ms total; P95 1512.516 ms shows external variance. | `backend/server.js:179-207` | 131.692 ms P50 / 1512.516 ms P95 | Mainly operational; does not block ordinary pages | P3 | Confirmed | Low | Low–Medium | Unresolved |
| FUNC-01 | Studio publishing | Functional/API | Two routers own the same publish endpoint. Mount order invokes release publishing and returns `{release}`, while the frontend unwraps `{data}`; the workflow publish handler is unreachable on this path. | Duplicate callable signature `EP-0285/EP-0286`. Both services ultimately create the same immutable release, so current callers succeed only because they ignore the response. | `backend/server.js:281-284`; `backend/routes/studioReleases.routes.js:89-93`; `backend/routes/studioSessionWorkflow.routes.js:21-24`; `frontend/src/features/teaching-studio/api/studioWorkflowApi.ts:35-42,73-74` | Not performance-measured | Fragile publish contract; future consumers can receive `undefined`, and handler behavior depends on router order | P2 | Confirmed | Low–Medium | Medium: core publication path | Unresolved |

## Available measurement baseline

| Endpoint / action | Frontend | Backend inclusive | Backend exclusive | Database | External | Transport estimate | Rendering | Overall | Bottleneck |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| `GET /` | Not Measured | 0.326 ms P50 | 0.326 ms P50 | 0 | 0 | 1.917 ms P50 loopback estimate | Not Measured | 2.219 ms P50 | Transport/test overhead |
| Negative-user `POST /api/auth/login` | Not Measured | 54.101 ms P50 | 1.193 ms P50 | 50.898 ms execution + 0.526 ms wait | 0 | Approx. 3.189 ms | Not Measured | 57.290 ms P50 | User lookup/database |
| Unauthenticated `GET /api/auth/me` | Not Measured | 0.531 ms P50 | 0.531 ms P50 | 0 | 0 | Approx. 2.240 ms | Not Measured | 2.771 ms P50 | Middleware rejection |
| `GET /api/community/content` | Not Measured | 51.527 ms P50 | 0.697 ms P50 | 50.277 ms execution + 0.410 ms wait | 0 | 2.575 ms P50 estimate | Not Measured | 54.102 ms P50 | Database |
| `GET /health` | Not Measured | 129.391 ms P50 | 0.555 ms P50 | 47.559 ms execution + 0.493 ms wait | 78.583 ms Storage | 2.368 ms P50 estimate | Not applicable | 131.692 ms P50 | Sequential DB + Storage |
| Landing page | Included in browser total | Not isolated | Not isolated | Not isolated | Not isolated | Not isolated | LCP 772 ms median | Load 518.3 ms median | Shared bundle/transfer |
| Successful login → dashboard | Not Measured | Not Measured | Not Measured | Not Measured | Not Measured | Not Measured | Not Measured | Not Measured | Blocked by role fixtures |
| Studio save | Not Measured | Not Measured | Not Measured | Not Measured | Not applicable | Not Measured | Not Measured | Not Measured | Blocked by isolated fixture |

Transport values above are loopback estimates calculated as round trip minus backend-inclusive time. They are not pure network latency.

## Section 4 — Recommended implementation solutions

### PERF-01 — Introduce route-level lazy loading

Replace page imports in `AppRoutes.tsx` with `React.lazy` imports grouped by feature/role, and add stable `Suspense` boundaries at the route outlet level. Keep the public landing and login pages eager if they are the initial entry points. Start with the largest isolated features—Studio, Exams, Question Bank and administration—rather than splitting every small component.

This removes unrelated feature code from initial startup while preserving routes and API contracts. Validate production chunk output, direct URL entry, protected-route redirects, loading fallback accessibility, role navigation and error boundaries. Main risks are missing named/default exports, visible fallback flashes and service-worker cache changes.

### PERF-02 — Reduce install precache without weakening offline behavior

After route chunks exist, define an explicit application-shell precache policy and runtime-cache optional role chunks, Studio Labs and large media. Preserve the current `navigateFallbackDenylist`. Do not simply disable PWA caching. Validate first install, update, offline reload of approved core pages, cached-version activation and runtime simulation loading.

Route splitting should precede this change because it creates the chunk boundaries needed for a meaningful cache policy.

### PERF-03 — Return one complete login bootstrap

Create a shared backend function that produces the canonical bootstrap payload: enriched user, granted permissions and module visibility. Invoke it during successful login and `/auth/me`. The frontend should accept the complete login payload and skip the immediate `/auth/me` only when all bootstrap fields are present; `/auth/me` remains required for page reloads, token restoration and explicit refresh.

Do not eliminate security checks or cache authorization data indefinitely. Validate all six roles, stale/expired tokens, refresh-token rotation, tenant changes, permission overrides, logout and multi-tab state. This change must wait for approved role accounts because correctness is more important than removing one request.

### PERF-04 — Optimize role enrichment only after traces

With equivalent role fixtures, capture permission, membership, school and assignment query counts. If the fallback path is frequent, consolidate school lookup into a single prioritized query or cache immutable bootstrap results briefly with correct invalidation. Never weaken tenant or assignment checks. No implementation should start without measured role evidence.

### PERF-05 — Bulk Studio child writes inside the existing transaction

Preserve validation, revision checking, delete-and-replace semantics and the single transaction. Replace per-row element/tag inserts with parameterized multi-row SQL, `jsonb_to_recordset`, or `UNNEST`; choose the simplest form that preserves ordering and nullable fields. Resource mappings and zoom links can be inserted in their own batched statements.

Before implementation, run the existing 1/10/25/50/100-element matrix. Afterward compare query count, DB time and full save time, then verify stale-revision conflicts, rollback behavior, element order, resources, zoom links, tags and published-release isolation.

### PERF-06 — Split Studio boundaries before micro-optimizing renders

First obtain the delivery improvement from `PERF-01`. Then profile editor/player initialization and common actions with React Profiler. Extract stable subsystems only where profiler commits show expensive repeated rendering. Avoid broad `memo`, callback proliferation or effect rewrites based only on file size.

### PERF-07 — Add bounded community pagination while preserving compatibility

Add validated `limit` plus cursor/date/id parameters with a conservative default and maximum. Return pagination metadata while retaining the existing `data` array. Update the community UI to request subsequent pages. Evaluate an index only with representative data and `EXPLAIN (ANALYZE, BUFFERS)` in an authorized environment; likely ordering keys are `date DESC, id DESC`, but no index should be added from static evidence alone.

### PERF-08 and PERF-09 — No optimization action

Keep diagnostics opt-in and removable. Do not install enterprise monitoring or resize the connection pool. Revisit pool configuration only if authenticated concurrency demonstrates sustained acquisition wait.

### PERF-10 — Parallelize independent health probes

Use `Promise.allSettled` for PostgreSQL and Storage probes, retain component-specific failure reporting and keep the endpoint unhealthy if either required dependency fails. Validate DB-only failure, Storage-only failure, both failures and timeout behavior. This is a low-effort operational improvement, not a user-facing priority.

### FUNC-01 — Establish one canonical publish endpoint

Keep the workflow router as the canonical `POST /studio/sessions/:sessionId/publish` because the frontend workflow client expects its `{data}` envelope. Retain `POST /studio/sessions/:sessionId/releases` as the explicit release-creation alias. Remove the duplicate `/publish` declaration from `studioReleases.routes.js`, not the underlying release service. Both routes should continue using the same authoritative `publishSessionRelease` transaction.

Validate publish permissions, approved-only enforcement, immutable release creation, response shape, workflow refresh, duplicate publish protection and all existing release tests. This should be done before changing any performance behavior because it removes route ambiguity in a core workflow.

## Section 5 — Prioritized implementation plan

### Immediate fixes

| Order | Issue | Module | Proposed solution | Files to modify | Expected benefit | Effort | Risk | Dependencies | Validation |
|---:|---|---|---|---|---|---|---|---|---|
| 1 | FUNC-01 | Studio publishing | Remove duplicate `/publish` release route; keep workflow route canonical and `/releases` alias | `backend/routes/studioReleases.routes.js`; route/controller tests | Deterministic handler and correct frontend envelope | Low–Medium | Medium | None | Publish integration and immutable-release tests |
| 2 | PERF-10 | Health | Run independent dependency probes concurrently with component errors preserved | `backend/server.js`; health tests | Removes additive operational latency | Low | Low–Medium | None | DB/Storage success and failure matrix |

### High-impact optimizations

| Order | Issue | Module | Proposed solution | Files to modify | Expected benefit | Effort | Risk | Dependencies | Validation |
|---:|---|---|---|---|---|---|---|---|---|
| 3 | PERF-01 | Frontend routes | Lazy-load large role/feature route groups with stable Suspense/error boundaries | `frontend/src/app/routes/AppRoutes.tsx`; optional route loader component | Reduces initial download/parse of unrelated modules | Medium | Medium | Build baseline retained | Production build/chunk comparison; direct navigation; six role smoke tests |
| 4 | PERF-02 | PWA | Precache shell only; runtime-cache optional chunks/assets while preserving offline contract | `frontend/vite.config.ts`; PWA tests/docs | Smaller installation and update transfer | Medium | High | PERF-01 chunks | SW on/off, first install, update and offline acceptance tests |
| 5 | PERF-07 | Community | Add bounded cursor pagination and UI incremental loading | Community controller/routes and consuming UI | Prevents unbounded growth and payload expansion | Medium | Medium | Representative data desirable | API compatibility, pagination correctness, query plan |

### Dependent fixes

| Order | Issue | Module | Proposed solution | Files to modify | Expected benefit | Effort | Risk | Dependencies | Validation |
|---:|---|---|---|---|---|---|---|---|---|
| 6 | PERF-03 | Authentication | Canonical bootstrap payload in login and `/auth/me`; skip immediate `/me` only when payload complete | `auth.service.js`, `auth.routes.js`, bootstrap service, `useAuth.tsx`, auth tests | Removes one request and repeated enrichment from successful login | Medium | High | Six approved role accounts | Full login/refresh/logout/tenant/permission matrix |
| 7 | PERF-05 | Studio save | Batch child inserts inside existing transaction | `studioScreens.service.js`; persistence tests | Query count no longer grows one statement per child | Medium | High | Isolated Studio fixtures and pre-change matrix | 1/10/25/50/100 timing plus rollback/revision/content tests |
| 8 | PERF-06 | Studio rendering | Profile after route split; extract or memoize only proven hot boundaries | Studio editor/player and identified children | Reduces expensive repeated commits if verified | High | High | PERF-01 and profiler evidence | Editor/player interaction profiler and regression suite |

### Blocked fixes

| Issue | Blocker | Required prerequisite |
|---|---|---|
| PERF-04 | No equivalent six-role accounts or role query traces | Approved non-production role fixtures with comparable memberships/assignments |
| PERF-03 | Successful login correctness cannot be verified | Same six-role fixture pack |
| PERF-05 | No isolated mutable Studio session | Seeded Studio sessions and authorized cleanup |
| PERF-06 | No authenticated editor/player profiler session | Content Authorizer/Teacher accounts and representative screens |

### Deferred fixes

- `PERF-08`: do not add a monitoring platform; retain the lightweight opt-in diagnostic layer.
- `PERF-09`: do not resize the PostgreSQL pool without measured acquisition contention.
- Large architectural rewrites, server-side rendering and enterprise tracing are not justified for the MVP.

## Section 6 — Risks and limitations

1. **Authentication:** consolidating bootstrap responses can create authorization or stale-permission defects if applied without all-role tests. `/auth/me` must remain for restored sessions.
2. **Offline behavior:** PWA changes can improve online startup while silently breaking offline use. Define the intended offline shell before changing Workbox rules.
3. **Studio persistence:** batch writes must preserve transaction atomicity, revision conflicts, element order, resource mappings, zoom links and tags.
4. **Publication:** `FUNC-01` affects a core workflow. The route declaration should be removed only after confirming all clients use either the canonical workflow path or `/releases` alias.
5. **Pagination:** adding mandatory response-envelope changes would break clients. Preserve the existing `data` field and introduce pagination metadata compatibly.
6. **Measurement gaps:** successful role journeys, React rendering and Studio scaling are not measured. The report identifies these limits rather than assigning invented timings or improvement percentages.
7. **Dirty worktree:** unrelated developer changes are present. Implementation must use focused diffs and must not overwrite or normalize those files unnecessarily.

## Approval checkpoint

No fix has been implemented. Recommended approval sequence is:

1. Approve `FUNC-01` and `PERF-10` as the first low-scope change set.
2. Approve `PERF-01` as the first user-facing performance change.
3. Review the intended PWA offline contract before approving `PERF-02`.
4. Provide role and Studio fixtures before approving `PERF-03`, `PERF-04`, `PERF-05` or `PERF-06`.

Implementation should begin only after explicit approval of the chosen issue IDs.

## Section 7 — Approved implementation outcome

**Implementation date:** 9 December 2026  
**Approval scope:** `PERF-01`, `FUNC-01`, `PERF-10`; conditional review of `PERF-02`  
**Repository operations:** no commit, push or deployment performed

### Implemented issues

#### PERF-01 — Route-level lazy loading

- Converted public Courses/Content Viewer and all protected feature pages to `React.lazy` route imports.
- Kept Landing, Login and Unauthorized pages eager.
- Added one accessible, compact `Suspense` fallback rather than a full-screen blocking spinner.
- Relied on Rollup's natural route and shared-dependency chunks. A manual feature-chunk experiment was rejected because it produced circular chunks and module-preloaded protected feature bundles, which would have defeated initial-load reduction.
- Existing route paths, protection wrappers, roles and permissions were not changed.

#### FUNC-01 — Canonical Studio publication route

- Removed `POST /studio/sessions/:sessionId/publish` from `studioReleases.routes.js`.
- Kept the workflow router as the sole canonical owner, preserving its `{ data }` response envelope expected by `studioWorkflowApi.ts`.
- Retained `POST /studio/sessions/:sessionId/releases` as the release-oriented alias.
- The underlying `publishSessionRelease` transaction, permissions, approved-only rule, tenant checks and immutable release creation were not changed.

#### PERF-10 — Parallel health dependency checks

- Added a small testable `checkHealthDependencies` service using `Promise.allSettled`.
- PostgreSQL and Supabase Storage checks now start together.
- The existing success/degraded response fields and HTTP status semantics are preserved.
- A single dependency failure now reports the successful dependency as `ok` rather than incorrectly marking both down.
- Existing dependency timeouts are unchanged.

### Before-and-after comparison

| Issue ID | Metric / operation | Before | After | Improvement | Validation status |
|---|---|---:|---:|---:|---|
| PERF-01 | Primary entry JavaScript, raw | 5,303,480 bytes | 778,363 bytes | 85.3% reduction | Production build measured |
| PERF-01 | Primary entry JavaScript, gzip | 1,419,730 bytes | 226,504 bytes | 84.0% reduction | Production build measured |
| PERF-01 | Initial HTML protected-feature preloads | Entire feature graph inside entry | None; only entry script and base CSS | Structural improvement | Generated `dist/index.html` inspected |
| PERF-01 | Authenticated navigation/render time | Not Measured | Not Measured | Not claimed | Requires manual six-role browser smoke test |
| FUNC-01 | Canonical `/publish` route owners | 2 | 1 | Duplicate removed | Source-contract test passed |
| FUNC-01 | Relevant publication/workflow tests | Existing baseline | 22 relevant tests passed, including route ownership | Contract preserved | Automated tests passed |
| PERF-10 | Health round-trip P50, 20 runs | 131.692 ms | 80.101 ms | 39.2% lower median | Audit-enabled local backend with same hosted dependencies |
| PERF-10 | Health backend P50 | 129.391 ms | 76.800 ms | 40.6% lower median | Runtime timing header measured |
| PERF-10 | Health failure semantics | Sequential short-circuit could mark both down | Independent DB/Storage status | Component accuracy improved | Success plus DB-only, Storage-only and dual-failure tests passed |
| PERF-02 | PWA precache entries | 78 | 251 | No improvement | Expected result of route chunks; no unsafe exclusion applied |
| PERF-02 | PWA precache raw footprint | 11,191.82 KiB | 11,221.67 KiB | 29.85 KiB increase | Production Workbox output measured |

The health P95 changed from 1,512.516 ms to 128.169 ms, but this is not claimed as a reliable percentage improvement because the earlier P95 contained a large hosted-dependency outlier. The median comparison is the more stable evidence. Page-load and navigation-duration improvements were not claimed because no comparable authenticated browser journey was available.

### Validation completed

- Frontend production build and TypeScript compilation passed.
- Targeted frontend and backend ESLint passed.
- 25 targeted backend tests passed: health concurrency/failure semantics, Studio publication, immutable releases and workflow behavior.
- All lazy route imports resolved during the production build.
- Generated `index.html` loads only the 778 KB entry script and base CSS; protected feature chunks are not module-preloaded.
- Twenty post-change health requests returned HTTP 200 and the unchanged success envelope.
- Audit-only runtime server was stopped after measurement.

### Files modified for approved fixes

- `frontend/src/app/routes/AppRoutes.tsx`
- `backend/routes/studioReleases.routes.js`
- `backend/server.js`
- `backend/services/health.service.js` — new
- `backend/tests/health-service.test.js` — new
- `backend/tests/studio-session-workflow.test.js`
- `performance-audit/CONSOLIDATED_PERFORMANCE_REVIEW.md`

`backend/server.js` already contained the approved Phase 2 diagnostic instrumentation; the health change was applied without removing or overwriting it. Unrelated dirty worktree files were not edited.

### PERF-02 decision required

`PERF-02` was reviewed but not implemented. Workbox correctly precaches every generated JavaScript chunk, so route splitting reduces foreground entry loading but does not reduce offline installation volume. Excluding protected route chunks would make those routes unavailable offline. The current requirement says teaching resources, Studio content and simulations must remain available, but it does not define which exact routes and assets constitute the mandatory offline set.

Before changing cache scope, choose one policy:

1. **Full application offline:** keep the current precache footprint; `PERF-02` remains accepted technical cost.
2. **Core shell plus selected teaching routes offline:** identify the required roles/routes; other feature chunks move to runtime caching.
3. **Core shell offline only:** cache Landing/Login/navigation shell and runtime-cache all authenticated features.

No PWA behavior was changed without this decision.

### Remaining manual verification

- Direct URL entry and navigation for each of the six roles.
- Lazy fallback appearance under throttled network conditions.
- Browser back/forward navigation and authentication redirects.
- Successful publish from the Studio review UI against an isolated approved Session.
- Production deployment health response behind the real proxy/load balancer.

### Unapproved issues retained

`PERF-03` through `PERF-09` remain unchanged except for the approved `PERF-10`; specifically, authentication consolidation, role-query changes, Studio save batching, Studio rendering optimization, Community pagination, additional monitoring and pool configuration were not implemented.

## Section 8 — Selective PWA caching implementation and readiness review

**Implementation date:** 9 December 2026  
**Approval scope:** `PERF-02`; readiness assessment only for `PERF-03` through `PERF-06`  
**Repository operations:** no commit, push or deployment performed

### PERF-02 — Implemented cache policy

- The install precache now contains only the application shell: `index.html`, the startup `app-[hash].js`, base `index-[hash].css`, the web manifest and the two existing install images.
- The Rollup entry is named `app-[hash].js` so the Workbox shell pattern cannot accidentally match optional shared chunks named `index-*`.
- Same-origin feature scripts use a bounded `CacheFirst` runtime cache after first use.
- Same-origin feature styles use a bounded `StaleWhileRevalidate` runtime cache after first use.
- `/studio-labs/` and `/simulation-runtimes/` keep their standalone navigation behavior and use a bounded runtime cache after first use.
- Same-origin public images, audio, video and fonts use a bounded runtime cache after first use, including byte-range support for media.
- `/api/` is explicitly excluded from every generic runtime rule. Authenticated and tenant-specific API responses are not persisted by this PWA policy.
- Automatic service-worker updates, versioned hashed assets, stale-cache cleanup and the existing navigation denylist remain enabled.

### PERF-02 before-and-after measurements

| Metric | Before selective caching | After selective caching | Improvement | Validation |
|---|---:|---:|---:|---|
| Primary startup JavaScript, raw | 778,363 bytes | 778,363 bytes | Unchanged, as intended | Production build measured |
| Primary startup JavaScript, gzip | 226,504 bytes | 226,504 bytes | Unchanged, as intended | Production build measured |
| Workbox precache entries | 251 | 6 | 245 fewer / 97.6% reduction | Generated service worker measured |
| Workbox build-reported matched payload | 11,221.67 KiB | 1,073.47 KiB | 10,148.20 KiB / 90.4% reduction | Production Workbox build output |
| Generated precache-manifest raw total | Baseline manifest not retained for recalculation | 1,561.58 KiB across six URLs | No percentage claimed | Post-change manifest URLs summed from `dist` |
| Optional route/feature chunks precached | Every generated matching chunk | 0 | Removed from install payload | Precache manifest inspected |
| Studio labs and simulations | Installed eagerly when matched | Cached after first successful request | Deferred until needed | Generated runtime routes inspected |
| Initial page-load duration | Not Measured | Not Measured | Not claimed | No controlled browser A/B timing |

The 1,073.47 KiB build figure excludes the two `includeAssets` images from its displayed byte total; the explicit post-build manifest sum of 1,561.58 KiB includes them. The historical baseline service-worker file was not retained, so no fabricated raw-manifest percentage is reported. Neither value is a measured page-load improvement.

### PERF-02 validation and limitations

- Production TypeScript and Vite build passed.
- The generated service worker contains exactly six shell entries and all four intended runtime cache groups.
- Online shell navigation returned the application root for `/`, `/login`, `/studio/editor/1` and `/teacher/dashboard`.
- The lazy Teaching Studio chunk returned HTTP 200 independently.
- `/simulation-runtimes/physics.html` returned its standalone HTML rather than the SPA fallback.
- Generated cache rules exclude `/api/`; no authenticated API response cache was introduced.
- Browser automation with service-worker support is not installed in this workspace. First installation, update activation and offline reload remain manual acceptance checks and are not claimed as runtime-verified.

Current offline behavior is deliberately **offline after first successful use** for optional features, Studio labs, simulations and public media. If any authenticated route must work immediately after installation without ever being opened online, an explicit route allowlist and secure offline-data policy are still required. Cross-origin resources and API-backed tenant content are not cached by the new generic rules.

### Remaining issue implementation readiness

| Issue | Current problem | Proposed solution still valid? | Implementation readiness | Minimum validation / prerequisite | Manual involvement required? |
|---|---|---|---|---|---|
| PERF-03 | Login returns an enriched user but not permissions/module visibility, so the token change still triggers `/auth/me` and repeats bootstrap work. | Yes. Build one canonical bootstrap payload for login and `/auth/me`; skip the immediate `/me` only when the complete payload is present. | Technically feasible but not safe to implement without representative role fixtures. | Successful login, reload restoration, refresh rotation, logout, multi-tab sync, tenant separation and permission overrides for all six roles. | Yes: provide or approve non-production accounts for all six roles, including at least one user-level permission override and two tenant contexts. |
| PERF-04 | School-role enrichment can query membership and then batch fallback; authorization also loads role and user overrides. Current user impact is unmeasured. | Conditional. Consolidate only a fallback path proven frequent by traces. | Not implementation-ready; evidence is still insufficient. | Query counts/timings for equivalent Teacher, Student and School Owner fixtures with active membership/batch assignments. | Yes: the role fixtures above must include representative school memberships and batch assignments. |
| PERF-05 | `saveScreen` deletes children and sequentially inserts every element, resource mapping, zoom link and tag inside one transaction. | Yes. Preserve the transaction and revision checks while batching each child collection. | Code-ready, but correctness and timing require an isolated mutable fixture before approval. | 1/10/25/50/100-element matrix; order, resources, zoom links, tags, generated keys, rollback, stale revision and published-release isolation. | Yes: provide or approve an isolated non-production Content Authorizer session, reusable Resource versions and permission to reset it between cases. |
| PERF-06 | Route splitting removed Studio from initial startup, but editor/player re-render cost remains unmeasured. File size alone is not proof of a render defect. | Yes: profile first and change only proven hot boundaries. | Not implementation-ready; no verified render hotspot exists. | React Profiler traces for editor open, selection, drag/resize, panel open, save and player navigation on small and complex screens. | Yes: provide an authorized Studio account plus representative small and complex sessions/screens. |

### Recommended next order

1. `PERF-03` after the six-role fixture pack is available.
2. `PERF-05` after an isolated mutable Studio fixture is available; it can proceed ahead of `PERF-03` if this fixture arrives first.
3. `PERF-04` only if role traces demonstrate a meaningful repeated fallback or authorization cost.
4. `PERF-06` only after profiler evidence identifies an expensive render boundary.

`PERF-07` remains deferred because current Community response time is healthy. `PERF-08` remains opt-in diagnostics only. `PERF-09` remains closed pending evidence of connection-pool contention.

## Section 9 — Remaining approved fixes implementation

**Implementation date:** 9 December 2026  
**Approval scope:** conditional implementation of `PERF-03` and `PERF-05`; investigation only for `PERF-04` and `PERF-06`  
**Repository operations:** no commit, push, deployment or hosted-data mutation performed

### Existing validation capabilities reused

- Node test-runner database mocks in `auth-permissions-resolution.test.js` and `module-visibility.test.js` for tenant roles, user overrides and school assignment visibility.
- Existing JWT, password hashing and response-cookie code through the real login service with only database calls mocked.
- Transaction-scoped mocked PostgreSQL clients in `studio-day5-api.test.js`, including commit, rollback, stale revisions, Resource bindings, tags and content validation.
- Existing Studio authorization, Zoom/Gap Bridge, release immutability, workflow and Smart Diagram regression suites.
- A new synthetic 1/10/25/50/100-element screen matrix using the same isolated client boundary. No hosted database was used.

### PERF-03 — Implemented canonical authentication bootstrap

- Added one `buildAuthBootstrap` service that returns enriched user data, granted permissions and module visibility.
- Extracted the existing cached permission resolution into a callable function used by both Express middleware and login bootstrap. Tenant roles still use only client-scoped role rows; platform roles retain global/client merging; user overrides still win.
- Successful login now returns the complete bootstrap in its original response.
- `/auth/me` uses the same canonical builder and remains active for reload, restored sessions, token refresh and explicit refresh.
- The frontend skips the immediate token-triggered `/auth/me` only when all four module-visibility fields and a permissions array are present. Incomplete or refresh responses still use `/auth/me`.
- Password verification, access/refresh-token issuance, rotation, cookies, logout, tenant context and authorization middleware were not weakened or bypassed.

| PERF-03 operation | Before | After | Verified improvement |
|---|---:|---:|---|
| HTTP requests for a successful fresh login bootstrap | `POST /auth/login` + immediate `GET /auth/me` | `POST /auth/login` only | One request eliminated |
| Canonical bootstrap implementations | Login enrichment plus separate `/me` assembly | One shared builder | Response behavior aligned |
| Reload/session restoration `/auth/me` | 1 | 1 | Intentionally unchanged |
| Runtime latency | Not Measured | Not Measured | No timing claim |

### PERF-05 — Implemented batched Studio child writes

- Kept the existing transaction, validation, revision lock/check, delete-and-replace behavior and final hydration.
- Replaced per-element inserts with one ordered JSONB-backed insert.
- Resource mappings and Zoom links each use one ordered insert when present.
- Tags use one ordered insert when present.
- Element keys, nullable slot/target values, display order, Resource usage metadata, author IDs and generated database IDs remain database-controlled as before.

Child-write statements now follow this bounded form:

- Before: `1 + elements + resources + zoom links + optional(1 + tags)`.
- After: `1 + optional(elements) + optional(resources) + optional(zoom links) + optional(1 + optional(tags))`.

| Synthetic screen | Before child-write statements | After | Reduction |
|---:|---:|---:|---:|
| 1 element + 5 tags | 8 | 4 | 50.0% |
| 10 elements + 5 tags | 17 | 4 | 76.5% |
| 25 elements + 5 tags | 32 | 4 | 87.5% |
| 50 elements + 5 tags | 57 | 4 | 93.0% |
| 100 elements + 5 tags | 107 | 4 | 96.3% |

These are verified child-write query counts, not database latency measurements. Resource and Zoom batches add at most one write each instead of one per matching element.

### Validation results

- 69 targeted backend tests passed across authentication, tenant permission resolution, module visibility, Studio persistence, authorization, workflow, immutable releases, Zoom/Gap Bridges and Smart Diagrams.
- Frontend authentication lint passed.
- Targeted backend lint passed.
- Full frontend TypeScript and production build passed.
- PERF-02 remained stable after the authentication change: six precache entries; optional feature chunks remain runtime-cached.
- No hosted database writes or production authentication attempts were performed.

### PERF-04 targeted finding — historical pre-approval state

School-role bootstrap performs two independent active-membership reads:

1. `authUser.service.js` loads the primary school name and may fall back to batch membership for display metadata.
2. `moduleVisibility.service.js` separately loads role-scoped school IDs before checking course, question-bank and exam assignments.

The new canonical bootstrap runs enrichment and module visibility concurrently, which reduces serialization but does not remove the duplicate membership lookup. A safe optimization would introduce one shared active school-membership context containing role-scoped IDs and the primary school name, while preserving the batch fallback **only for display metadata**. It must not allow a batch fallback to grant module visibility.

Minimum validation: School Owner and Teacher fixtures with multiple memberships, primary/non-primary records, inactive memberships, mismatched role scopes, batch-only membership and cross-tenant assignments. This paragraph records the pre-approval state; the current implementation status is in the closure section below.

### PERF-06 targeted findings — historical pre-approval state

Source evidence supports three narrow editor-initialization/request issues, not a broad rendering rewrite:

1. `TeachingStudioPage.tsx` invokes `listStudioResources({ resourceType: 'simulation' })` from two mount effects, producing duplicate Resource-list work while deriving simulation and lab quick-start entries.
2. Four subject lab catalogs are loaded on every editor mount even when the Lab ribbon is never opened.
3. Every successful AutoSave invokes `loadWorkflow()`, adding a workflow-status request after each save even when publication controls are not being viewed.

Recommended solution: fetch the Simulation Resource list once and derive both quick-start collections; lazy-load and retain subject catalogs on first Lab-tab use; refresh workflow status only after workflow-relevant actions or when the visible publication status needs it. Do not add broad `memo` wrappers or rewrite the editor/player.

Minimum validation: editor initialization request counts, first-open behavior for each Lab subject, quick-start population, AutoSave status correctness, submit/approve/publish refresh and player navigation. This paragraph records the pre-approval state; the current implementation status is in the closure section below.

### PERF-02 manual browser verification checklist

1. Clear the site's service worker/cache and install the PWA online. Confirm the shell opens and optional Studio chunks are not downloaded merely by installation.
2. Navigate online through Login and an authorized dashboard; confirm ordinary route loading and update prompts remain normal.
3. Open one Studio lab or simulation online and interact with it once so its runtime and media enter the on-demand caches.
4. Switch the browser offline and revisit that same previously opened lab/simulation; confirm it loads. A never-opened optional feature is **not** expected to work offline.
5. Reload `/` or `/login` offline and confirm the shell fallback appears. Do not expect authenticated API-backed data or saves to work offline.
6. Return online, deploy/build a service-worker revision in a development environment, reload twice if required, and confirm the new worker activates and obsolete caches are removed.

### Remaining manual action

No additional account or Studio fixture is required for the completed `PERF-03` and `PERF-05` implementation because isolated repository tests were sufficient. Manual action is required only if approving `PERF-04` or `PERF-06`, using the minimum fixtures listed above, and for the six-step browser PWA acceptance check.

## Final targeted fixes and closure — current status (9 December 2026)

This section supersedes the historical status labels above without removing the original evidence or measurements. It closes the approved performance exercise; it does not claim that every possible UI lag or rendering issue has been eliminated.

### Approved fixes implemented

#### PERF-04 — shared school membership context

- Authentication bootstrap now loads active school memberships once and supplies the same scoped context to user enrichment and module visibility.
- Primary ordering and non-primary memberships are retained. School Owner visibility accepts only `school_owner`/`admin` scopes; Teacher visibility accepts only `teacher`; Student membership remains display-only for this logic.
- The batch-membership fallback remains display-only and cannot add a school ID to Course, Question Bank or Exam assignment checks.
- Permission resolution still runs independently and preserves client-scoped role permissions and user-level overrides. Membership and permission reads begin concurrently; no login-latency claim is made.

#### PERF-06A — one Simulation Resource request

- The editor now performs one tenant/user-scoped Simulation Resource list request per Session and derives both Simulation and Lab quick-start entries from that response.
- Session changes clear both collections before the replacement request resolves, and an inactive-effect guard prevents a stale response from populating the new Session.

#### PERF-06B — lazy, retained Lab catalogs

- Opening the editor requests zero subject Lab catalogs.
- Opening the Lab tab loads only the selected subject. Changing subject loads that catalog on first use; successful catalogs are retained for the editor lifetime.
- Concurrent requests are coalesced. Compact loading/error feedback and a Retry action were added. Catalog loaders now clear a rejected cached promise so Retry can make a real new request.
- Existing lab insertion paths continue to call the same loaders; successful module-level catalog promises make those calls network-free.

#### PERF-06C — workflow refresh only when status can change

- A successful ordinary Draft manual save or AutoSave no longer follows its screen update with a workflow-status request.
- Rejected saves still refresh because the backend returns the Session to Draft. A missing status also retries. Explicit submission, review, approval, rejection, revision and publication refreshes are unchanged, and backend workflow enforcement remains authoritative.

### Files changed for the final targeted fixes

- `backend/services/authBootstrap.service.js`
- `backend/services/authUser.service.js`
- `backend/services/moduleVisibility.service.js`
- `backend/services/schoolMembershipContext.service.js`
- `backend/tests/auth-bootstrap.test.js`
- `backend/tests/module-visibility.test.js`
- `backend/tests/school-membership-context.test.js`
- `backend/tests/studio-request-deduplication.test.js`
- `frontend/src/features/teaching-studio/TeachingStudioPage.tsx`
- `frontend/src/features/teaching-studio/components/physicsLabModel.ts`
- `frontend/src/features/teaching-studio/components/chemistryLabModel.ts`
- `frontend/src/features/teaching-studio/components/mathematicsLabModel.ts`
- `frontend/src/features/teaching-studio/components/biologyLabModel.ts`
- `performance-audit/CONSOLIDATED_PERFORMANCE_REVIEW.md`

### Verified cumulative comparison

| Measure | Before | Current | Verified result |
|---|---:|---:|---|
| Primary application JavaScript, raw | 5,303,480 bytes | 778,544 bytes | 85.3% smaller |
| Primary application JavaScript, gzip | 1,419,730 bytes | 226,597 bytes | 84.0% smaller |
| PWA precache entries | 251 | 6 | 245 fewer / 97.6% reduction |
| PWA build-reported matched payload | 11,221.67 KiB | 1,073.69 KiB | 10,147.98 KiB / 90.4% reduction |
| Successful fresh-login bootstrap requests | 2 | 1 | Immediate duplicate `/auth/me` removed |
| Active school-membership reads in school-role bootstrap | 2 | 1 | One shared read; batch fallback remains conditional and display-only |
| Studio child-write statements, 100 elements + 5 tags | 107 | 4 | 96.3% reduction |
| Simulation Resource list requests on editor/Session initialization | 2 | 1 | Both quick-start consumers use one result |
| Lab catalog requests on editor initialization | 4 | 0 | Selected subject first access: 1; successful repeat access: 0 |
| Workflow-status requests after an ordinary Draft save | 1 | 0 | Rejected/missing-status refresh remains 1 by design |
| Health round-trip P50, 20 runs | 131.692 ms | 80.101 ms | 39.2% lower measured median |
| Studio Session publication route owners | 2 | 1 | Duplicate route removed |

The request/query reductions above are source- and isolated-test-verified structural counts. No unmeasured login, editor or database latency improvement is claimed.

### Final status of all original findings

| ID | Final status | Closure note |
|---|---|---|
| PERF-01 | Implemented and validated | Route-level lazy loading and production chunking retained. |
| PERF-02 | Implemented with manual verification pending | Six-entry install precache and on-demand runtime caching retained; offline browser checklist remains. |
| PERF-03 | Implemented with manual verification pending | Canonical one-request login bootstrap is isolated-test/build validated; live login/session restoration remains. |
| PERF-04 | Implemented with manual verification pending | Shared membership context and scope safeguards pass isolated tests; live role navigation remains. |
| PERF-05 | Implemented and validated | Batched child writes preserve transaction/revision behavior in targeted tests. |
| PERF-06A | Implemented with manual verification pending | One per-Session Resource request is source-tested; authenticated Network-panel confirmation remains. |
| PERF-06B | Implemented with manual verification pending | Lazy subject catalogs, reuse and Retry are build/source validated; four-subject browser interaction remains. |
| PERF-06C | Implemented with manual verification pending | Draft-save suppression and workflow exceptions are source/workflow-test validated; live AutoSave workflow remains. |
| PERF-07 | Deferred | Current Community measurements are healthy; pagination requires new evidence and separate approval. |
| PERF-08 | Partially implemented | Existing lightweight opt-in diagnostics retained; no enterprise monitoring added. |
| PERF-09 | Closed | Existing PostgreSQL pool retained because measurements show no current contention. |
| PERF-10 | Implemented and validated | Parallel dependency checks and measured health improvement retained. |
| FUNC-01 | Implemented and validated | One canonical publish route; workflow/release tests pass. |

PERF-06 remains one original finding; A/B/C are shown separately to make each approved sub-fix auditable. Thus the original set remains PERF-01 through PERF-10 plus FUNC-01 (eleven findings).

### Final validation

- 37 relevant backend tests passed, covering canonical authentication, permission overrides, School Owner/Teacher/Student membership handling, role scopes, batch-only display fallback, module assignment isolation, health checks, constant-count Studio saves, workflow transitions, immutable releases and the canonical publication route.
- The three new Studio request behaviors passed focused source-regression tests.
- Frontend TypeScript compilation passed.
- The production frontend build passed: primary app asset 778,544 bytes raw / 226,597 bytes gzip; PWA output six entries / 1,073.69 KiB.
- Targeted backend lint passed.
- Targeted frontend lint reported seven pre-existing unused-declaration errors and two pre-existing hook-dependency warnings in `TeachingStudioPage.tsx`; none point to a line introduced by these targeted fixes. This existing lint debt prevents claiming a clean frontend lint run.
- No hosted data was changed. No commit, push or deployment was performed.

### Essential manual browser verification still outstanding

1. Successful login, token-based session restoration and logout for representative roles.
2. School Owner, Teacher and Student navigation/visibility with representative primary, secondary and mismatched memberships.
3. PWA install/update, online first use, and offline reuse of an already opened Lab/Simulation.
4. Studio editor initialization in the Network panel: one Simulation Resource list request and no Lab catalog request before Lab use.
5. Open each Lab subject, switch back to a previously loaded subject, insert a Lab, and exercise failure/Retry once in a non-production environment.
6. Edit a Draft through AutoSave/manual save and confirm no redundant workflow request; then exercise rejected-to-Draft, submit, review, approve and publish flows.
7. Confirm existing quick-start Simulation/Lab entries and Session switching with representative tenant data.

No approved performance fix remains blocked. Complete authenticated browser verification is still pending, so the implementations are not represented as full production end-to-end certification. Further optimization requires new user-facing evidence and separate approval.

## Digital Studio dashboard targeted fixes — 9 December 2026

This section records the separately approved dashboard work. It does not reopen the completed comprehensive audit. No commit, push, deployment, hosted-data mutation, schema change, custom ETag implementation or new monitoring system was performed.

### Approved fixes implemented

#### DASH-01 — scalar published-Session projection

- The latest-release query now projects the Session title and Screen count as scalar values and retains only the release/taxonomy/program fields used by the dashboard response.
- It no longer transfers complete `manifest_json` values for dashboard summaries. Full release-view, player and teaching-material operations remain unchanged and continue to load their frozen manifests.
- Access checks use the joined program identifier for summary rows, while full-release checks retain the manifest program fallback. Platform roles, tenant filtering, active school membership and assigned-program filtering are preserved.
- Missing legacy titles still fall back to `Session <id>`; missing or non-array Screen collections still produce a count of zero.

#### DASH-02 — component-scoped dashboard request reuse

- The dashboard reuses one in-flight published-Sessions request for the same token/user/client/role context, including React Strict Mode effect replay.
- A different authentication context gets a different request. Inactive effects cannot update state, failures clear the entry for Retry, and the Retry action remains explicit and local to the dashboard.
- No global response cache was added and React Strict Mode remains enabled.

#### AUTH-01 — token-scoped `/auth/me` request reuse

- Concurrent restoration calls for the same token reuse one in-flight request.
- Token replacement and logout invalidate the prior request generation. A stale response cannot overwrite a newer Session, and completion of an older request cannot clear the newer in-flight entry.
- Rejections clear the entry so a later explicit refresh can retry. The existing complete-login-bootstrap skip, permissions, module visibility, tenant isolation, token rotation and multi-tab token event behavior remain in place.

#### HTTP-01 and DIAG-01 — post-change measurement

- Measurements reused the existing opt-in diagnostics with the authorized read-only client-17 dataset containing 48 latest releases.
- On the exact final authorization-safe projection, warmed HTTP 200 samples completed in 1,053.985–3,488.228 ms overall. Their backend time was 1,044.329–3,471.614 ms, database time 1,027.536–3,456.235 ms, pool wait 0.080–0.988 ms, one database query and 22,332 HTTP body bytes.
- The first cold HTTP 200 completed in 6,744.473 ms overall: 6,726.342 ms backend, 6,693.919 ms database, 7.067 ms pool wait and four queries. The additional three queries were the pre-existing user/permission middleware work described below.
- Conditional HTTP 304 samples completed in 804.857–1,035.720 ms overall, with one database query and a zero-byte body.
- The normal Express ETag remained unchanged. A 304 still recomputes the representation before Express can compare its ETag, so its remaining 0.8–1.0 second database cost is real. Avoiding that work would require a separately approved precomputed release-version validator or response cache; neither was introduced here.

#### BUNDLE-01 — reviewed and deliberately retained

`LandingPage`, `LoginPage` and `Unauthorized` remain eager imports. The current PWA install precache intentionally contains only `index.html`, the primary `app-*` entry and core CSS. Lazy-loading Landing/Login would remove required code from that offline shell unless their route chunks were also precached, which would conflict with the approved minimal install-cache behavior. `Unauthorized` alone was too small to justify an additional loading boundary. Direct navigation, redirects, Suspense behavior and offline shell expectations therefore remain unchanged.

### Before-and-after measurements

| Metric | Before | After | Improvement |
|---|---:|---:|---:|
| Published-session database result volume | 25,866,432 bytes of latest manifest data | 23,955 bytes of scalar query rows | 25,842,477 bytes / 99.91% smaller |
| Published-session service duration | 10,927.954 ms | 2,789.871–10,234.466 ms across final direct samples | 6.3–74.5% lower in the observed range |
| Published-session API response size | 22,332 bytes | 22,332 HTTP body bytes | Contract and payload size unchanged |
| Published-session HTTP 200 duration | Not measured in the original baseline | 1,053.985–3,488.228 ms warmed; 6,744.473 ms cold | New actual measurements; no inferred baseline claim |
| Published-session HTTP 304 duration | Not measured in the original baseline | 804.857–1,035.720 ms | New actual measurements; no inferred baseline claim |
| Dashboard initialization requests | 2 in development | 1 in-flight request per matching auth context | 1 request / 50% fewer |
| Session-restoration `/auth/me` requests | 2 concurrent development calls | 1 in-flight request per token | 1 request / 50% fewer |
| Primary JavaScript bundle, raw | 778,544 bytes | 779,295 bytes | 751 bytes / 0.096% increase from request-safety code |
| Primary JavaScript bundle, gzip | 226,597 bytes | 226,843 bytes | 246 bytes / 0.109% increase |
| Dashboard readiness time | Not measured | Not measured | No browser readiness claim |

Hosted database latency varied substantially between measurement runs even though pool wait remained negligible. All observed final samples stayed below the original 10,927.954 ms service duration, but the slowest direct sample was still 10,234.466 ms; therefore the scalar projection removes the verified 25.9 MB transfer problem but does not prove consistently sub-second readiness over the current hosted database path. The final 23,955-byte result is slightly larger than the 22,755-byte candidate because it includes the program's school identifier required to preserve direct school-ownership authorization.

### Targeted validation

- 30 backend tests passed across canonical authentication bootstrap, tenant permission overrides, membership/module visibility, scalar dashboard summaries, latest-release selection, legacy fallbacks, assigned/unassigned program filtering, direct school-ownership access, tenant query scoping, full frozen-release viewing and publication behavior.
- Four focused request-coordinator tests passed: Strict Mode-style same-context reuse, token replacement, logout invalidation and failure/Retry.
- Targeted backend and frontend lint passed.
- Frontend TypeScript compilation and production build passed.
- Production output retained six PWA precache entries (1,074.43 KiB), preserving the existing on-demand feature/runtime caching policy.
- The built primary entry is 779,295 bytes raw / 226,843 bytes gzip.

### Files modified for this targeted work

- `backend/services/studioReleases.service.js`
- `backend/tests/studio-releases.test.js`
- `frontend/src/features/teaching-studio/StudioDashboardPage.tsx`
- `frontend/src/features/auth/hooks/useAuth.tsx`
- `frontend/src/features/auth/hooks/tokenScopedRequest.ts`
- `frontend/src/features/auth/hooks/tokenScopedRequest.test.ts`
- `performance-audit/CONSOLIDATED_PERFORMANCE_REVIEW.md`

### Remaining limitations and essential manual verification

1. Verify the dashboard once in a development browser Network panel with React Strict Mode: one published-Sessions request, correct cards/counts, error Retry, explicit refresh and a token/tenant switch.
2. Verify reload restoration, token rotation, logout and multi-tab login/logout using representative non-production roles. The focused concurrency tests cover stale-response safety, but they do not replace a browser session lifecycle check.
3. Perform the existing PWA online-install/offline-revisit checklist; BUNDLE-01 intentionally made no route-import change.
4. A separate pre-existing route-composition issue was observed on the first cold request: routers mounted broadly at `/api` run authentication and permission middleware before confirming that the URL belongs to that router. This added the user, role-permission and user-permission queries before the dashboard query on the first diagnostic request. Warm caches reduced the endpoint to the intended single dashboard query. Correcting router scoping affects many API families and was outside this targeted approval; it requires a separate regression plan and approval.
