import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';

const storage = new AsyncLocalStorage();
const truthy = new Set(['1', 'true', 'yes', 'on']);

export const performanceAuditEnabled = () =>
  truthy.has(String(process.env.PERFORMANCE_AUDIT_ENABLED || '').trim().toLowerCase());

const nowNs = () => process.hrtime.bigint();
const elapsedMs = (startedAt) => Number(nowNs() - startedAt) / 1_000_000;
const round = (value) => Math.round(Number(value || 0) * 1000) / 1000;

const normalizeSql = (sql) => String(sql || '')
  .replace(/\s+/g, ' ')
  .trim()
  .slice(0, 240);

export const getPerformanceAuditStore = () => storage.getStore() || null;

export const createPerformanceAuditStore = (req) => ({
  requestId: String(req.headers['x-performance-audit-id'] || randomUUID()).slice(0, 96),
  startedAtNs: nowNs(),
  method: req.method,
  originalUrl: req.originalUrl,
  requestBytes: Number(req.headers['content-length'] || 0),
  responseBytes: 0,
  dbConnectionWaitMs: 0,
  dbExecutionMs: 0,
  dbQueries: [],
  externalDependencyMs: 0,
  externalDependencies: [],
  segments: new Map(),
  poolQueryDepth: 0,
});

export const runWithPerformanceAudit = (store, callback) => storage.run(store, callback);

export const recordDbConnectionWait = (durationMs) => {
  const store = getPerformanceAuditStore();
  if (!store) return;
  store.dbConnectionWaitMs += Number(durationMs || 0);
};

export const recordDbQuery = ({ sql, durationMs, connectionWaitMs = 0, source = 'query' }) => {
  const store = getPerformanceAuditStore();
  if (!store) return;
  store.dbExecutionMs += Number(durationMs || 0);
  store.dbQueries.push({
    sql: normalizeSql(sql),
    durationMs: round(durationMs),
    connectionWaitMs: round(connectionWaitMs),
    source,
  });
};

export const recordExternalDependency = ({ name, durationMs }) => {
  const store = getPerformanceAuditStore();
  if (!store) return;
  store.externalDependencyMs += Number(durationMs || 0);
  store.externalDependencies.push({ name: String(name || 'external'), durationMs: round(durationMs) });
};

export const startPerformanceSegment = (name) => {
  const store = getPerformanceAuditStore();
  if (!store) return () => {};
  const startedAt = nowNs();
  let finished = false;
  return () => {
    if (finished) return;
    finished = true;
    const duration = elapsedMs(startedAt);
    const current = store.segments.get(name) || { count: 0, durationMs: 0 };
    current.count += 1;
    current.durationMs += duration;
    store.segments.set(name, current);
  };
};

export const withPerformanceSegment = (name, middleware) => (req, res, next) => {
  const finish = startPerformanceSegment(name);
  let finished = false;
  const finishOnce = () => {
    if (finished) return;
    finished = true;
    finish();
  };
  const timedNext = (error) => {
    finishOnce();
    return next(error);
  };

  try {
    const result = middleware(req, res, timedNext);
    if (result && typeof result.then === 'function') {
      return result.finally(finishOnce);
    }
    finishOnce();
    return result;
  } catch (error) {
    finishOnce();
    throw error;
  }
};

export const buildPerformanceSnapshot = (store, req, res) => {
  const backendInclusiveMs = elapsedMs(store.startedAtNs);
  const dbConnectionWaitMs = store.dbConnectionWaitMs;
  const dbExecutionMs = store.dbExecutionMs;
  const externalDependencyMs = store.externalDependencyMs;
  const backendExclusiveMs = Math.max(
    0,
    backendInclusiveMs - dbConnectionWaitMs - dbExecutionMs - externalDependencyMs,
  );
  const fingerprints = new Map();
  for (const query of store.dbQueries) {
    const key = query.sql;
    const value = fingerprints.get(key) || { count: 0, durationMs: 0 };
    value.count += 1;
    value.durationMs += query.durationMs;
    fingerprints.set(key, value);
  }

  return {
    requestId: store.requestId,
    method: store.method,
    path: store.originalUrl,
    routePath: req.route?.path || null,
    status: res.statusCode,
    role: req.user?.role || null,
    backendInclusiveMs: round(backendInclusiveMs),
    backendExclusiveMs: round(backendExclusiveMs),
    dbConnectionWaitMs: round(dbConnectionWaitMs),
    dbExecutionMs: round(dbExecutionMs),
    dbQueryCount: store.dbQueries.length,
    duplicateDbQueryCount: [...fingerprints.values()].reduce(
      (count, value) => count + Math.max(0, value.count - 1),
      0,
    ),
    externalDependencyMs: round(externalDependencyMs),
    requestBytes: store.requestBytes,
    responseBytes: store.responseBytes,
    segments: Object.fromEntries(
      [...store.segments.entries()].map(([name, value]) => [name, {
        count: value.count,
        durationMs: round(value.durationMs),
      }]),
    ),
    queries: store.dbQueries,
    externalDependencies: store.externalDependencies,
  };
};

