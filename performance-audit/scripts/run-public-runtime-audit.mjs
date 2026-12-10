import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const outputRoot = path.join(root, 'performance-audit');
const baseUrl = process.env.PERFORMANCE_AUDIT_BASE_URL || 'http://127.0.0.1:5001';
const runs = Number(process.env.PERFORMANCE_AUDIT_RUNS || 20);

const operations = [
  { key: 'root', method: 'GET', path: '/', expectedStatus: 200, label: 'Backend root' },
  { key: 'health', method: 'GET', path: '/health', expectedStatus: 200, label: 'Health: PostgreSQL + Supabase Storage' },
  { key: 'community', method: 'GET', path: '/api/community/content', expectedStatus: 200, label: 'Community content public read' },
  {
    key: 'login-invalid-user', method: 'POST', path: '/api/auth/login', expectedStatus: 401,
    label: 'Login rejection after nonexistent-user lookup',
    body: { email: 'performance-audit-nonexistent@example.invalid', password: 'invalid-audit-value' },
  },
  { key: 'auth-me-unauthorized', method: 'GET', path: '/api/auth/me', expectedStatus: 401, label: 'Auth middleware rejection without credentials' },
];

const numericHeader = (headers, name) => {
  const value = Number(headers.get(name));
  return Number.isFinite(value) ? value : null;
};

const parseServerTiming = (value) => Object.fromEntries(
  String(value || '').split(',').map((entry) => {
    const [name, ...parts] = entry.trim().split(';');
    const duration = parts.map((part) => part.trim()).find((part) => part.startsWith('dur='));
    return [name, duration ? Number(duration.slice(4)) : null];
  }).filter(([name]) => name),
);

const percentile = (values, fraction) => {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * fraction) - 1)];
};

const stats = (values) => {
  const clean = values.filter(Number.isFinite);
  if (!clean.length) return { min: null, max: null, average: null, p50: null, p95: null };
  return {
    min: Math.min(...clean),
    max: Math.max(...clean),
    average: clean.reduce((sum, value) => sum + value, 0) / clean.length,
    p50: percentile(clean, 0.5),
    p95: percentile(clean, 0.95),
  };
};

const roundObject = (value) => Object.fromEntries(
  Object.entries(value).map(([key, entry]) => [key, Number.isFinite(entry) ? Math.round(entry * 1000) / 1000 : entry]),
);

const raw = [];
for (const operation of operations) {
  for (let run = 1; run <= runs; run += 1) {
    const requestBody = operation.body ? JSON.stringify(operation.body) : undefined;
    const requestId = `audit-${operation.key}-${String(run).padStart(2, '0')}`;
    const startedAt = performance.now();
    let response;
    let responseBody = new Uint8Array();
    let error = null;
    try {
      response = await fetch(`${baseUrl}${operation.path}`, {
        method: operation.method,
        headers: {
          'X-Performance-Audit-ID': requestId,
          ...(requestBody ? { 'Content-Type': 'application/json' } : {}),
        },
        body: requestBody,
      });
      responseBody = new Uint8Array(await response.arrayBuffer());
    } catch (caught) {
      error = caught instanceof Error ? caught.message : String(caught);
    }
    const apiRoundTripMs = performance.now() - startedAt;
    const timing = parseServerTiming(response?.headers.get('server-timing'));
    const backendInclusiveMs = numericHeader(response?.headers, 'x-performance-backend-ms');
    const backendExclusiveMs = numericHeader(response?.headers, 'x-performance-backend-exclusive-ms');
    raw.push({
      operation: operation.key,
      label: operation.label,
      method: operation.method,
      endpoint: operation.path,
      run,
      cacheState: run === 1 ? 'cold-process-first-observation' : 'warm-process',
      requestId,
      timestamp: new Date().toISOString(),
      status: response?.status || 0,
      expectedStatus: operation.expectedStatus,
      success: response?.status === operation.expectedStatus,
      error,
      requestBytes: requestBody ? Buffer.byteLength(requestBody) : 0,
      responseBytes: responseBody.byteLength,
      frontendProcessingMs: null,
      networkOverheadMs: Number.isFinite(backendInclusiveMs)
        ? Math.max(0, apiRoundTripMs - backendInclusiveMs)
        : null,
      backendInclusiveMs,
      backendExclusiveMs,
      dbConnectionWaitMs: numericHeader(response?.headers, 'x-performance-db-wait-ms'),
      dbExecutionMs: numericHeader(response?.headers, 'x-performance-db-ms'),
      dbQueryCount: numericHeader(response?.headers, 'x-performance-db-queries'),
      externalDependencyMs: timing.external ?? null,
      apiRoundTripMs,
    });
  }
}

const summaries = operations.map((operation) => {
  const rows = raw.filter((entry) => entry.operation === operation.key);
  const metric = (name) => roundObject(stats(rows.map((entry) => entry[name])));
  return {
    operation: operation.key,
    label: operation.label,
    method: operation.method,
    endpoint: operation.path,
    runs: rows.length,
    successfulRuns: rows.filter((entry) => entry.success).length,
    errorCount: rows.filter((entry) => entry.error || !entry.success).length,
    timeoutCount: rows.filter((entry) => /timeout/i.test(entry.error || '')).length,
    statusCodes: [...new Set(rows.map((entry) => entry.status))].join(';'),
    requestBytes: Math.max(...rows.map((entry) => entry.requestBytes)),
    responseBytes: Math.max(...rows.map((entry) => entry.responseBytes)),
    apiRoundTripMs: metric('apiRoundTripMs'),
    networkOverheadMs: metric('networkOverheadMs'),
    backendInclusiveMs: metric('backendInclusiveMs'),
    backendExclusiveMs: metric('backendExclusiveMs'),
    dbConnectionWaitMs: metric('dbConnectionWaitMs'),
    dbExecutionMs: metric('dbExecutionMs'),
    dbQueryCount: metric('dbQueryCount'),
    externalDependencyMs: metric('externalDependencyMs'),
  };
});

const inventory = JSON.parse(fs.readFileSync(path.join(outputRoot, 'COMPLETE_ENDPOINT_INVENTORY.json'), 'utf8'));
const summaryBySignature = new Map(summaries.map((entry) => [`${entry.method} ${entry.endpoint}`, entry]));
const endpointReport = inventory.map((endpoint) => {
  const measured = summaryBySignature.get(`${endpoint.method} ${endpoint.endpoint}`);
  if (!measured) {
    return {
      ...endpoint,
      runs: 0,
      frontendProcessingMs: null,
      networkOverheadP50Ms: null,
      backendInclusiveP50Ms: null,
      backendExclusiveP50Ms: null,
      dbConnectionWaitP50Ms: null,
      dbExecutionP50Ms: null,
      dbQueryCountP50: null,
      externalDependencyP50Ms: null,
      apiRoundTripP50Ms: null,
      apiRoundTripP95Ms: null,
      minMs: null,
      maxMs: null,
      averageMs: null,
      requestBytes: null,
      responseBytes: null,
      cacheState: null,
      errorCount: 0,
      timeoutCount: 0,
      runtimeStatus: 'Not Measured',
      bottleneck: endpoint.testStatus,
      evidenceReference: 'AUDIT_COVERAGE_AND_BLOCKERS.md',
    };
  }
  const validSuccess = measured.successfulRuns === measured.runs;
  return {
    ...endpoint,
    runs: measured.runs,
    frontendProcessingMs: null,
    networkOverheadP50Ms: measured.networkOverheadMs.p50,
    backendInclusiveP50Ms: measured.backendInclusiveMs.p50,
    backendExclusiveP50Ms: measured.backendExclusiveMs.p50,
    dbConnectionWaitP50Ms: measured.dbConnectionWaitMs.p50,
    dbExecutionP50Ms: measured.dbExecutionMs.p50,
    dbQueryCountP50: measured.dbQueryCount.p50,
    externalDependencyP50Ms: measured.externalDependencyMs.p50,
    apiRoundTripP50Ms: measured.apiRoundTripMs.p50,
    apiRoundTripP95Ms: measured.apiRoundTripMs.p95,
    minMs: measured.apiRoundTripMs.min,
    maxMs: measured.apiRoundTripMs.max,
    averageMs: measured.apiRoundTripMs.average,
    requestBytes: measured.requestBytes,
    responseBytes: measured.responseBytes,
    cacheState: '1 cold-process observation; remaining warm-process',
    errorCount: measured.errorCount,
    timeoutCount: measured.timeoutCount,
    runtimeStatus: validSuccess ? 'Measured' : 'Measured with unexpected result',
    bottleneck: measured.dbExecutionMs.p50 > measured.backendExclusiveMs.p50 ? 'Database' : 'Backend/application',
    evidenceReference: 'RAW_MEASUREMENTS.json',
  };
});

const csvCell = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;
const toCsv = (rows) => {
  const columns = Object.keys(rows[0]);
  return `${[columns.map(csvCell).join(','), ...rows.map((row) => columns.map((column) => csvCell(
    typeof row[column] === 'object' && row[column] !== null ? JSON.stringify(row[column]) : row[column],
  )).join(','))].join('\n')}\n`;
};

fs.writeFileSync(path.join(outputRoot, 'RAW_MEASUREMENTS.json'), `${JSON.stringify({
  generatedAt: new Date().toISOString(),
  baseUrl,
  runsPerOperation: runs,
  raw,
  summaries,
}, null, 2)}\n`);
fs.writeFileSync(path.join(outputRoot, 'ENDPOINT_RUNTIME_PERFORMANCE.json'), `${JSON.stringify(endpointReport, null, 2)}\n`);
fs.writeFileSync(path.join(outputRoot, 'ENDPOINT_RUNTIME_PERFORMANCE.csv'), toCsv(endpointReport));
process.stdout.write(`${JSON.stringify(summaries, null, 2)}\n`);

