# Verified Bottlenecks

## PERF-01 — Large frontend bundle

- **Status:** Partially verified
- **Evidence:** 5.30 MB raw / 1.42 MB gzip primary JS; public transfer/load evidence
- **Affected roles:** All roles
- **Frequency/impact:** High
- **Priority:** P1
- **Recommended next step:** Route-level lazy loading/chunking after approval
- **Risk:** Any optimization must preserve permissions, tenant isolation, offline requirements and existing API behavior.

## PERF-02 — PWA precache

- **Status:** Static verified; runtime impact unverified
- **Evidence:** 45 entries / 11.23 MiB raw, 19 Studio Lab entries
- **Affected roles:** PWA users
- **Frequency/impact:** Medium
- **Priority:** P1
- **Recommended next step:** Compare SW on/off, then narrow precache
- **Risk:** Any optimization must preserve permissions, tenant isolation, offline requirements and existing API behavior.

## PERF-03 — Duplicate auth bootstrap

- **Status:** Suspected
- **Evidence:** Code path invokes /auth/me after token persistence; no successful login timing
- **Affected roles:** All authenticated roles
- **Frequency/impact:** High
- **Priority:** P1
- **Recommended next step:** Measure six successful journeys before consolidation
- **Risk:** Any optimization must preserve permissions, tenant isolation, offline requirements and existing API behavior.

## PERF-04 — Role-specific authorization

- **Status:** Suspected
- **Evidence:** Membership/assignment code differs by role; no authorized comparable accounts
- **Affected roles:** School Owner/Teacher most likely
- **Frequency/impact:** High
- **Priority:** P1
- **Recommended next step:** Profile equivalent role fixtures
- **Risk:** Any optimization must preserve permissions, tenant isolation, offline requirements and existing API behavior.

## PERF-05 — Sequential Studio save

- **Status:** Static verified; runtime unverified
- **Evidence:** Sequential inserts visible in code; no safe mutable fixture
- **Affected roles:** Content Authorizer
- **Frequency/impact:** High
- **Priority:** P1
- **Recommended next step:** Run 1/10/25/50/100 matrix before bulk inserts
- **Risk:** Any optimization must preserve permissions, tenant isolation, offline requirements and existing API behavior.

## PERF-06 — Large Studio components

- **Status:** Static risk only
- **Evidence:** Large eager source modules; render/re-render cost not profiled
- **Affected roles:** Content Authorizer/Teacher
- **Frequency/impact:** Medium
- **Priority:** P2
- **Recommended next step:** React Profiler on editor/player fixture
- **Risk:** Any optimization must preserve permissions, tenant isolation, offline requirements and existing API behavior.

## PERF-07 — Community content retrieval

- **Status:** Runtime verified at current data volume
- **Evidence:** P50 54.102 ms, P95 99.086 ms; DB P50 50.277 ms; no pagination
- **Affected roles:** Public/all
- **Frequency/impact:** Medium
- **Priority:** P2
- **Recommended next step:** Measure representative volumes and EXPLAIN before indexing
- **Risk:** Any optimization must preserve permissions, tenant isolation, offline requirements and existing API behavior.

## PERF-08 — Missing instrumentation

- **Status:** Resolved for backend/db baseline
- **Evidence:** Request IDs, inclusive/exclusive time, DB wait/exec/query count, external time
- **Affected roles:** All
- **Frequency/impact:** High
- **Priority:** Complete
- **Recommended next step:** Retain as opt-in development diagnostics only
- **Risk:** Any optimization must preserve permissions, tenant isolation, offline requirements and existing API behavior.

## PERF-09 — DB connection pool

- **Status:** No current wait evidence in public samples
- **Evidence:** Pool wait P50 ~0.4–0.5 ms; concurrency-10 community median 61.5 ms, zero errors
- **Affected roles:** All DB-backed roles
- **Frequency/impact:** Medium
- **Priority:** P2
- **Recommended next step:** Do not resize pool without authenticated load evidence
- **Risk:** Any optimization must preserve permissions, tenant isolation, offline requirements and existing API behavior.

## PERF-10 — Sequential health check

- **Status:** Runtime verified
- **Evidence:** P50 total 131.692 ms = DB 47.559 ms + Storage 78.583 ms + small app overhead; P95 1512.516 ms
- **Affected roles:** Operations
- **Frequency/impact:** Low
- **Priority:** P3
- **Recommended next step:** Run independent checks concurrently after audit approval
- **Risk:** Any optimization must preserve permissions, tenant isolation, offline requirements and existing API behavior.
