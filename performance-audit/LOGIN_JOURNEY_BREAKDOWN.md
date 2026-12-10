# Successful Login Journey Breakdown

## Coverage result

No successful authenticated login was executed. The repository documents local seed accounts for only Super Admin and Content Authorizer, but the required local Supabase stack could not start because Docker Desktop is unavailable. The active hosted environment contains no approved audit credentials. Creating accounts or reading private tokens in that shared environment was outside authorization.

Therefore, all six successful journeys—Super Admin, Content Authorizer, Client Admin, School Owner, Teacher and Student—remain **Not Measured**. No values have been inferred from static code.

## Safe runtime evidence obtained

The negative login path used a deliberately nonexistent **.invalid** address. Across 20 runs it returned the expected 401: P50 API round trip **57.29 ms**, P95 **74.853 ms**, backend-inclusive P50 **54.101 ms**, database execution P50 **50.898 ms**, pool wait P50 **0.526 ms**. This measures only nonexistent-user lookup and rejection; it does not measure password verification, permissions, enrichment, token issuance, **/auth/me**, dashboard APIs or rendering.

An unauthenticated **GET /api/auth/me** rejection completed in P50 **2.771 ms** with no database query. This is middleware rejection evidence only.

## Static observation awaiting runtime verification

The Phase 1 code review found that successful login persists the token and the authentication provider subsequently invokes **/auth/me**. That makes duplicate bootstrap work plausible, but its actual cost, repeated queries and dashboard-blocking effect are not verified without authorized successful login journeys.

## Required fixture pack

Provide one non-production account for each of the six roles, equivalent tenant/data volumes, representative memberships/assignments, a dashboard with content, an isolated Studio session, and approved cleanup rules. Then capture marks from click → login → **/auth/me** → dashboard APIs → meaningful render using the existing request-correlation header.
