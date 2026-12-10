import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const output = path.join(root, 'performance-audit', 'RAW_MEASUREMENTS.json');
const instrumentedBase = process.env.PERFORMANCE_AUDIT_BASE_URL || 'http://127.0.0.1:5001';
const baselineBase = process.env.PERFORMANCE_AUDIT_BASELINE_URL || 'http://127.0.0.1:5000';

const percentile = (values, fraction) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * fraction) - 1)] ?? null;
};
const stats = (values) => ({
  samples: values.length,
  medianMs: percentile(values, 0.5),
  p95Ms: percentile(values, 0.95),
  minMs: Math.min(...values),
  maxMs: Math.max(...values),
  averageMs: values.reduce((sum, value) => sum + value, 0) / values.length,
});
const timedFetch = async (url) => {
  const started = performance.now();
  const response = await fetch(url, { headers: { 'X-Performance-Audit-ID': `audit-batch-${Date.now()}-${Math.random()}` } });
  await response.arrayBuffer();
  return { durationMs: performance.now() - started, status: response.status };
};

const concurrency = [];
for (const level of [1, 5, 10]) {
  const rows = [];
  for (let batch = 1; batch <= 5; batch += 1) {
    const results = await Promise.all(Array.from({ length: level }, () => timedFetch(`${instrumentedBase}/api/community/content`)));
    rows.push(...results.map((result) => ({ ...result, batch })));
  }
  concurrency.push({
    endpoint: 'GET /api/community/content',
    concurrency: level,
    ...stats(rows.map((row) => row.durationMs)),
    errorCount: rows.filter((row) => row.status !== 200).length,
  });
}

const overhead = {};
for (const [label, base] of [['baseline', baselineBase], ['instrumented', instrumentedBase]]) {
  const rows = [];
  for (let run = 1; run <= 50; run += 1) rows.push(await timedFetch(`${base}/`));
  overhead[label] = { ...stats(rows.map((row) => row.durationMs)), errorCount: rows.filter((row) => row.status !== 200).length };
}
overhead.estimatedMedianOverheadMs = overhead.instrumented.medianMs - overhead.baseline.medianMs;
overhead.method = 'Difference between 50 sequential loopback GET / samples on the existing non-instrumented port and audit-enabled port; includes run-to-run process variance.';

const raw = JSON.parse(fs.readFileSync(output, 'utf8'));
raw.concurrency = concurrency;
raw.instrumentationOverhead = overhead;
fs.writeFileSync(output, `${JSON.stringify(raw, null, 2)}\n`);
process.stdout.write(`${JSON.stringify({ concurrency, instrumentationOverhead: overhead }, null, 2)}\n`);
