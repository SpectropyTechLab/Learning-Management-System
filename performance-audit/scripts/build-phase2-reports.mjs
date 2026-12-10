import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const out = path.join(root, 'performance-audit');
const runtime = JSON.parse(fs.readFileSync(path.join(out, 'ENDPOINT_RUNTIME_PERFORMANCE.json'), 'utf8'));
const raw = JSON.parse(fs.readFileSync(path.join(out, 'RAW_MEASUREMENTS.json'), 'utf8'));
const measured = runtime.filter((row) => row.runtimeStatus === 'Measured');
const at = '9 December 2026 (Asia/Calcutta)';
const commit = '4ec567c67a0c4d18e77712c7f7b88b58ac89028b';
const blocker = 'Not measured — no approved role account/fixture; local Supabase unavailable because Docker Desktop is not running';

const csvCell = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;
const toCsv = (rows) => {
  const columns = Object.keys(rows[0]);
  return `${columns.map(csvCell).join(',')}\n${rows.map((row) => columns.map((column) => csvCell(row[column])).join(',')).join('\n')}\n`;
};
const write = (name, value) => fs.writeFileSync(path.join(out, name), `${value.trim()}\n`);
const measuredEndpoint = (endpoint) => measured.find((row) => row.endpoint === endpoint);

const pages = [
  { id: 'PA-001', pageAction: 'Public landing page load', role: 'Public', apiRequests: 'Not isolated', duplicateRequests: 'Not established', frontendProcessingMs: 'Unavailable', apiCriticalPathMs: 'Unavailable', responseProcessingMs: 'Unavailable', renderingMs: 'LCP median 772', overallUserWaitingTimeMs: 'Load median 518.3', status: 'Measured in Phase 1; production browser, 5 runs', rootCause: '8.78 MB transferred; shared 5.30 MB primary JavaScript bundle' },
  { id: 'PA-002', pageAction: 'Login page load', role: 'Public', apiRequests: 'Not isolated', duplicateRequests: 'Not established', frontendProcessingMs: 'Unavailable', apiCriticalPathMs: 'Unavailable', responseProcessingMs: 'Unavailable', renderingMs: 'LCP median 792', overallUserWaitingTimeMs: 'Load median 512.2', status: 'Measured in Phase 1; production browser, 5 runs', rootCause: '1.59 MB transferred; shared eager bundle' },
  { id: 'PA-003', pageAction: 'Public courses page load', role: 'Public', apiRequests: 'Not isolated', duplicateRequests: 'Not established', frontendProcessingMs: 'Unavailable', apiCriticalPathMs: 'Unavailable', responseProcessingMs: 'Unavailable', renderingMs: 'LCP median 696', overallUserWaitingTimeMs: 'Load median 645.2', status: 'Measured in Phase 1; production browser, 5 runs', rootCause: 'Small sample; one load outlier produced p95 2.55 s' },
];
const blockedActions = [
  'Successful login to dashboard', 'Authenticated page navigation', 'Sidebar navigation', 'Dashboard refresh',
  'Table loading/search/filter/sort/pagination', 'Modal opening', 'Record creation/editing',
  'Studio loading/editing/saving', 'Student activity', 'Exam operation', 'Resource loading', 'Import/export',
];
blockedActions.forEach((pageAction, index) => pages.push({ id: `PA-${String(index + 4).padStart(3, '0')}`, pageAction, role: 'Applicable authorized role(s)', apiRequests: '', duplicateRequests: '', frontendProcessingMs: '', apiCriticalPathMs: '', responseProcessingMs: '', renderingMs: '', overallUserWaitingTimeMs: '', status: blocker, rootCause: 'Runtime journey requires an approved account and representative fixture' }));
write('PAGE_AND_USER_ACTION_PERFORMANCE.csv', toCsv(pages));

const roles = ['Super Admin', 'Content Authorizer', 'Client Admin', 'School Owner', 'Teacher', 'Student'];
const roleRows = roles.map((role, index) => ({ id: `ROLE-${index + 1}`, action: 'Successful login → meaningful dashboard ready', role, apiRequests: '', databaseQueries: '', authenticationMs: '', permissionProcessingMs: '', roleEnrichmentMs: '', backendMs: '', databaseMs: '', frontendMs: '', renderingMs: '', overallCompletionMs: '', evidenceType: 'Not measured', status: blocker }));
write('ROLE_BASED_PERFORMANCE.csv', toCsv(roleRows));

const dbRows = measured.map((row) => ({
  id: row.id, endpoint: `${row.method} ${row.endpoint}`, runs: row.runs,
  connectionWaitP50Ms: row.dbConnectionWaitP50Ms, executionP50Ms: row.dbExecutionP50Ms,
  queryCountP50: row.dbQueryCountP50, backendInclusiveP50Ms: row.backendInclusiveP50Ms,
  backendExclusiveP50Ms: row.backendExclusiveP50Ms, externalDependencyP50Ms: row.externalDependencyP50Ms,
  duplicateQueries: '0 detected in measured request', transactionMs: 'Not applicable/not observable',
  planAnalysis: 'Not run against shared hosted database', evidence: 'RAW_MEASUREMENTS.json',
}));
write('DATABASE_QUERY_PERFORMANCE.csv', toCsv(dbRows));

write('LOGIN_JOURNEY_BREAKDOWN.md', `
# Successful Login Journey Breakdown

## Coverage result

No successful authenticated login was executed. The repository documents local seed accounts for only Super Admin and Content Authorizer, but the required local Supabase stack could not start because Docker Desktop is unavailable. The active hosted environment contains no approved audit credentials. Creating accounts or reading private tokens in that shared environment was outside authorization.

Therefore, all six successful journeys—Super Admin, Content Authorizer, Client Admin, School Owner, Teacher and Student—remain **Not Measured**. No values have been inferred from static code.

## Safe runtime evidence obtained

The negative login path used a deliberately nonexistent **.invalid** address. Across 20 runs it returned the expected 401: P50 API round trip **${measuredEndpoint('/api/auth/login').apiRoundTripP50Ms} ms**, P95 **${measuredEndpoint('/api/auth/login').apiRoundTripP95Ms} ms**, backend-inclusive P50 **${measuredEndpoint('/api/auth/login').backendInclusiveP50Ms} ms**, database execution P50 **${measuredEndpoint('/api/auth/login').dbExecutionP50Ms} ms**, pool wait P50 **${measuredEndpoint('/api/auth/login').dbConnectionWaitP50Ms} ms**. This measures only nonexistent-user lookup and rejection; it does not measure password verification, permissions, enrichment, token issuance, **/auth/me**, dashboard APIs or rendering.

An unauthenticated **GET /api/auth/me** rejection completed in P50 **${measuredEndpoint('/api/auth/me').apiRoundTripP50Ms} ms** with no database query. This is middleware rejection evidence only.

## Static observation awaiting runtime verification

The Phase 1 code review found that successful login persists the token and the authentication provider subsequently invokes **/auth/me**. That makes duplicate bootstrap work plausible, but its actual cost, repeated queries and dashboard-blocking effect are not verified without authorized successful login journeys.

## Required fixture pack

Provide one non-production account for each of the six roles, equivalent tenant/data volumes, representative memberships/assignments, a dashboard with content, an isolated Studio session, and approved cleanup rules. Then capture marks from click → login → **/auth/me** → dashboard APIs → meaningful render using the existing request-correlation header.
`);

write('STUDIO_SAVE_PERFORMANCE.md', `
# Studio Save Performance

The requested 1/10/25/50/100-element runtime matrix was not executed because no authorized Content Authorizer fixture and isolated mutable Studio session were available. Testing writes against the shared hosted database would risk real data.

| Elements | Query count | DB time | Transaction time | API time | Complete journey | Status |
|---:|---:|---:|---:|---:|---:|---|
${[1,10,25,50,100].map((n) => `| ${n} | — | — | — | — | — | ${blocker} |`).join('\n')}

Static Phase 1 evidence remains: the save code issues element, mapping, zoom-link and tag inserts sequentially inside a transaction. This is a credible scaling risk, not a measured performance result. Bulk insertion must not be implemented until the fixture matrix establishes actual impact.
`);

write('FRONTEND_RENDERING_PERFORMANCE.md', `
# Frontend Rendering Performance

## Measured public production pages (Phase 1 baseline)

| Page | Runs | Median load | Median LCP | Transfer | Notes |
|---|---:|---:|---:|---:|---|
| Landing | 5 | 518.3 ms | 772 ms | 8.78 MB | Cold/warm cache separation was not sufficient for a stable P95. |
| Login | 5 | 512.2 ms | 792 ms | 1.59 MB | Uses the shared eager application bundle. |
| Courses | 5 | 645.2 ms | 696 ms | Not retained | One outlier; p95 2.55 s. |

Production build artifacts measured in Phase 1: primary JS **5,300,260 bytes raw / 1,418,866 bytes gzip**; CSS **359,172 / 53,969 bytes gzip**; model-viewer **1,074,193 / 300,565 bytes gzip**; MathLive **822,451 / 227,730 bytes gzip**. The service worker precache contains **45 entries / 11.23 MiB raw**, including 19 Studio Lab entries.

Authenticated dashboard, Studio editor/player initialization, React commit time, avoidable re-renders, service-worker enabled/disabled comparison, parse/compile/execute attribution and subsequent navigation remain **Not Measured** because no authorized browser session was available. Source-file size is not treated as rendering proof.
`);

const findings = [
  ['PERF-01','Large frontend bundle','Partially verified','5.30 MB raw / 1.42 MB gzip primary JS; public transfer/load evidence','All roles','High','P1','Route-level lazy loading/chunking after approval'],
  ['PERF-02','PWA precache','Static verified; runtime impact unverified','45 entries / 11.23 MiB raw, 19 Studio Lab entries','PWA users','Medium','P1','Compare SW on/off, then narrow precache'],
  ['PERF-03','Duplicate auth bootstrap','Suspected','Code path invokes /auth/me after token persistence; no successful login timing','All authenticated roles','High','P1','Measure six successful journeys before consolidation'],
  ['PERF-04','Role-specific authorization','Suspected','Membership/assignment code differs by role; no authorized comparable accounts','School Owner/Teacher most likely','High','P1','Profile equivalent role fixtures'],
  ['PERF-05','Sequential Studio save','Static verified; runtime unverified','Sequential inserts visible in code; no safe mutable fixture','Content Authorizer','High','P1','Run 1/10/25/50/100 matrix before bulk inserts'],
  ['PERF-06','Large Studio components','Static risk only','Large eager source modules; render/re-render cost not profiled','Content Authorizer/Teacher','Medium','P2','React Profiler on editor/player fixture'],
  ['PERF-07','Community content retrieval','Runtime verified at current data volume','P50 54.102 ms, P95 99.086 ms; DB P50 50.277 ms; no pagination','Public/all','Medium','P2','Measure representative volumes and EXPLAIN before indexing'],
  ['PERF-08','Missing instrumentation','Resolved for backend/db baseline','Request IDs, inclusive/exclusive time, DB wait/exec/query count, external time','All','High','Complete','Retain as opt-in development diagnostics only'],
  ['PERF-09','DB connection pool','No current wait evidence in public samples','Pool wait P50 ~0.4–0.5 ms; concurrency-10 community median 61.5 ms, zero errors','All DB-backed roles','Medium','P2','Do not resize pool without authenticated load evidence'],
  ['PERF-10','Sequential health check','Runtime verified','P50 total 131.692 ms = DB 47.559 ms + Storage 78.583 ms + small app overhead; P95 1512.516 ms','Operations','Low','P3','Run independent checks concurrently after audit approval'],
];
write('VERIFIED_BOTTLENECKS.md', `# Verified Bottlenecks\n\n${findings.map((f) => `## ${f[0]} — ${f[1]}\n\n- **Status:** ${f[2]}\n- **Evidence:** ${f[3]}\n- **Affected roles:** ${f[4]}\n- **Frequency/impact:** ${f[5]}\n- **Priority:** ${f[6]}\n- **Recommended next step:** ${f[7]}\n- **Risk:** Any optimization must preserve permissions, tenant isolation, offline requirements and existing API behavior.\n`).join('\n')}`);
write('OPTIMIZATION_BACKLOG.md', `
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
`);

write('AUDIT_COVERAGE_AND_BLOCKERS.md', `
# Audit Coverage and Blockers

## Coverage

- Commit: **${commit}**; branch: **feature/simulation-runtime-contract**; Node v22.15.0.
- 376 route declarations individually inventoried; 374 unique method/path signatures; 2 duplicate declarations.
- Static fixture classification: 3 safe public candidates, 356 authorization-blocked rows, 3 isolated-write-fixture blockers, 3 general-fixture blockers and 11 path-fixture blockers.
- 5 safe operations measured with 20 samples each: root, health, community read, negative-login user lookup, unauthenticated auth middleware rejection.
- Backend inclusive/exclusive, DB pool wait/execution/query count, external dependency and round-trip measurements captured.
- Public community concurrency: 1 (5 samples), 5 (25), 10 (50); zero errors. No 25-user test because the hosted database is shared.
- Three public production pages retained from Phase 1 (5 samples each).
- Authenticated endpoints measured: **0**. Successful role journeys measured: **0 of 6**.

## Blockers

1. No approved development credentials for all six roles.
2. Documented local seed supports only Super Admin and Content Authorizer, and requires local Supabase/Docker.
3. Docker Desktop is not running, so local Supabase and safe mutable fixtures cannot start.
4. The active backend points to a hosted shared Supabase/PostgreSQL environment. Creating accounts, executing writes or stress testing it was not authorized.
5. No isolated representative Studio session, exam, student activity, import/export fixture or cleanup procedure was supplied.
6. Browser/device details for the Phase 1 public-page runs were not fully retained; those results are small-sample baselines.
7. Separate authentication, authorization, controller, service, response-serialization and React-render timing segments could not be populated without successful representative journeys. Backend-exclusive time is available only as the non-DB/non-external remainder; it must not be interpreted as any one layer.
8. Frontend request-correlation propagation and user-action marks were not added to already-dirty application feature files because no authorized journey could validate them safely. The backend accepts caller-supplied audit IDs when a staging session becomes available.

## Exact inputs needed to finish blocked coverage

Supply a non-production environment (or start Docker Desktop), one approved account per role, equivalent tenant volumes, representative memberships/assignments, isolated mutable fixtures, and cleanup authorization. No password or token should be committed to the repository; use environment variables or a secure handoff.
`);

write('INSTRUMENTATION_CHANGE_LOG.md', `
# Instrumentation Change Log

All changes are opt-in and development-only. They do not alter business logic, schemas, permissions, pool size or response bodies.

| File | Change | Removal |
|---|---|---|
| **backend/diagnostics/performanceAudit.js** | Async request context, high-resolution segment/DB/external timing, duplicate-query metadata | Delete file after removing middleware/config references |
| **backend/middleware/performanceAudit.js** | Correlation ID, response size, Server-Timing and X-Performance headers, structured audit log | Delete file and server import/use |
| **backend/config/db.js** | When **PERFORMANCE_AUDIT_ENABLED=true**, wraps pool/client queries to separate acquisition and execution | Remove guarded wrapper block |
| **backend/server.js** | Mounts guarded audit middleware; separates health DB/storage segments; supports audit-only port; suppresses background cron in audit process | Remove audit imports/guards and audit-port override |
| **performance-audit/scripts/*.mjs** | Reproducible inventory, safe public timing, concurrency/overhead and report generation | Delete audit directory |

Enable with **PERFORMANCE_AUDIT_ENABLED=true**; structured request logs additionally require **PERFORMANCE_AUDIT_LOG=true**. The median loopback root difference was -0.426 ms (instrumented faster due to process variance), so no measurable instrumentation overhead was detected at this resolution.
`);

write('EXECUTIVE_SUMMARY.md', `
# Spectropy LMS Phase 2 Runtime Performance Audit — Executive Summary

**Audit date:** ${at}  
**Commit:** **${commit}**  
**Purpose:** measurement only; no optimization performed.

## Result

The endpoint inventory is complete: **376 declarations → 374 unique callable method/path signatures**, with two duplicate declarations. Every declaration has an individual CSV/JSON row; unavailable timing cells remain blank.

Five safe operations were measured over 20 runs. The current public community read is healthy at **54.102 ms P50 / 99.086 ms P95**, with **50.277 ms** P50 in PostgreSQL and **0.410 ms** pool wait. At concurrency 10 its median was **61.482 ms** across 50 requests with zero errors. The health endpoint is dominated by sequential PostgreSQL (**47.559 ms P50**) and Supabase Storage (**78.583 ms P50**) checks, producing **131.692 ms P50** total and a high-variance **1512.516 ms P95**.

The strongest verified product-performance risk remains frontend delivery: a **5.30 MB raw / 1.42 MB gzip** primary JavaScript bundle plus an **11.23 MiB** PWA precache. Runtime attribution of parse/execute and authenticated Studio rendering remains blocked.

The complete six-role runtime objective is **not fully complete**: there are no approved role accounts, local Supabase cannot start without Docker, and writes/stress against the shared hosted database were not authorized. Successful login, role comparison, authenticated pages and Studio save scaling are explicitly recorded as Not Measured—not estimated.

## Decision-ready sequence

1. Provide/start an isolated environment and six approved accounts.
2. Finish successful login, dashboard, role and Studio save traces using the installed opt-in instrumentation.
3. Approve optimizations only after those measurements: frontend chunking/PWA scope first, then auth bootstrap and Studio save work if runtime evidence confirms impact.
`);

process.stdout.write(`Generated Phase 2 reports in ${out}\n`);
