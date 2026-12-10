import {
  buildPerformanceSnapshot,
  createPerformanceAuditStore,
  performanceAuditEnabled,
  runWithPerformanceAudit,
} from '../diagnostics/performanceAudit.js';

const bytesOf = (value, encoding) => {
  if (value === undefined || value === null) return 0;
  if (Buffer.isBuffer(value)) return value.length;
  return Buffer.byteLength(String(value), encoding);
};

export const performanceAuditMiddleware = (req, res, next) => {
  if (!performanceAuditEnabled()) return next();

  const store = createPerformanceAuditStore(req);
  const originalWrite = res.write.bind(res);
  const originalEnd = res.end.bind(res);
  let finalized = false;

  res.setHeader('X-Performance-Audit-ID', store.requestId);
  res.write = (chunk, encoding, callback) => {
    store.responseBytes += bytesOf(chunk, encoding);
    return originalWrite(chunk, encoding, callback);
  };
  res.end = (chunk, encoding, callback) => {
    if (chunk) store.responseBytes += bytesOf(chunk, encoding);
    if (!finalized) {
      finalized = true;
      const snapshot = buildPerformanceSnapshot(store, req, res);
      const serverTiming = [
        `backend;dur=${snapshot.backendInclusiveMs}`,
        `backend-exclusive;dur=${snapshot.backendExclusiveMs}`,
        `db;dur=${snapshot.dbExecutionMs}`,
        `db-wait;dur=${snapshot.dbConnectionWaitMs}`,
        `external;dur=${snapshot.externalDependencyMs}`,
      ].join(', ');
      if (!res.headersSent) {
        res.setHeader('Server-Timing', serverTiming);
        res.setHeader('X-Performance-Backend-Ms', String(snapshot.backendInclusiveMs));
        res.setHeader('X-Performance-Backend-Exclusive-Ms', String(snapshot.backendExclusiveMs));
        res.setHeader('X-Performance-DB-Ms', String(snapshot.dbExecutionMs));
        res.setHeader('X-Performance-DB-Wait-Ms', String(snapshot.dbConnectionWaitMs));
        res.setHeader('X-Performance-DB-Queries', String(snapshot.dbQueryCount));
      }
      if (String(process.env.PERFORMANCE_AUDIT_LOG || '').toLowerCase() === 'true') {
        process.stdout.write(`PERFORMANCE_AUDIT ${JSON.stringify(snapshot)}\n`);
      }
    }
    return originalEnd(chunk, encoding, callback);
  };

  return runWithPerformanceAudit(store, next);
};

