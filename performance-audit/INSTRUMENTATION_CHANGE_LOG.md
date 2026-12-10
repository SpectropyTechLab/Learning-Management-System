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
