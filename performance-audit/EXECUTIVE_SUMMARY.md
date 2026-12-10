# Spectropy LMS Phase 2 Runtime Performance Audit — Executive Summary

**Audit date:** 9 December 2026 (Asia/Calcutta)  
**Commit:** **4ec567c67a0c4d18e77712c7f7b88b58ac89028b**  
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
