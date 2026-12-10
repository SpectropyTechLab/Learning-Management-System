# Audit Coverage and Blockers

## Coverage

- Commit: **4ec567c67a0c4d18e77712c7f7b88b58ac89028b**; branch: **feature/simulation-runtime-contract**; Node v22.15.0.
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
