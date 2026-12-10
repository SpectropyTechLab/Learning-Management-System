// backend/config/db.js
import { Pool } from 'pg';
import dotenv from 'dotenv';
import './loadEnv.js';
import {
  getPerformanceAuditStore,
  performanceAuditEnabled,
  recordDbConnectionWait,
  recordDbQuery,
} from '../diagnostics/performanceAudit.js';
dotenv.config();

const parseInteger = (value, fallback) => {
  const parsed = Number.parseInt(String(value ?? ''), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const parseBoolean = (value, fallback = false) => {
  if (value === undefined || value === null || value === '') return fallback;
  const normalized = String(value).trim().toLowerCase();
  if (['1', 'true', 'yes', 'on'].includes(normalized)) return true;
  if (['0', 'false', 'no', 'off'].includes(normalized)) return false;
  return fallback;
};

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.LOCAL_DEV === 'true' ? false : { rejectUnauthorized: false },
  // Keep each application process well below the hosted pooler's 15-client
  // session-mode ceiling. Deployments with a larger database can override it.
  max: parseInteger(process.env.PG_POOL_MAX, 5),
  min: parseInteger(process.env.PG_POOL_MIN, 0),
  idleTimeoutMillis: parseInteger(process.env.PG_IDLE_TIMEOUT_MS, 10000),
  connectionTimeoutMillis: parseInteger(process.env.PG_CONNECTION_TIMEOUT_MS, 15000),
  maxUses: parseInteger(process.env.PG_MAX_USES, 7500),
  allowExitOnIdle: parseBoolean(process.env.PG_ALLOW_EXIT_ON_IDLE, false),
  keepAlive: parseBoolean(process.env.PG_KEEP_ALIVE, true),
  keepAliveInitialDelayMillis: parseInteger(process.env.PG_KEEP_ALIVE_DELAY_MS, 10000),
});

pool.on('error', (error) => {
  console.error('Postgres pool error:', error);
});

if (performanceAuditEnabled()) {
  const originalConnect = pool.connect.bind(pool);
  const originalQuery = pool.query.bind(pool);

  pool.connect = async (...args) => {
    const waitStartedAt = process.hrtime.bigint();
    const client = await originalConnect(...args);
    const waitMs = Number(process.hrtime.bigint() - waitStartedAt) / 1_000_000;
    recordDbConnectionWait(waitMs);

    const store = getPerformanceAuditStore();
    if (store?.poolQueryDepth > 0) return client;

    return new Proxy(client, {
      get(target, property, receiver) {
        if (property === 'query') {
          return async (text, params, callback) => {
            const startedAt = process.hrtime.bigint();
            try {
              return await target.query(text, params, callback);
            } finally {
              const durationMs = Number(process.hrtime.bigint() - startedAt) / 1_000_000;
              recordDbQuery({ sql: typeof text === 'string' ? text : text?.text, durationMs, source: 'client.query' });
            }
          };
        }
        const value = Reflect.get(target, property, receiver);
        return typeof value === 'function' ? value.bind(target) : value;
      },
    });
  };

  pool.query = async (...args) => {
    const store = getPerformanceAuditStore();
    const waitBefore = store?.dbConnectionWaitMs || 0;
    if (store) store.poolQueryDepth += 1;
    const startedAt = process.hrtime.bigint();
    try {
      return await originalQuery(...args);
    } finally {
      const totalMs = Number(process.hrtime.bigint() - startedAt) / 1_000_000;
      const waitAfter = store?.dbConnectionWaitMs || waitBefore;
      const connectionWaitMs = Math.max(0, waitAfter - waitBefore);
      recordDbQuery({
        sql: typeof args[0] === 'string' ? args[0] : args[0]?.text,
        durationMs: Math.max(0, totalMs - connectionWaitMs),
        connectionWaitMs,
        source: 'pool.query',
      });
      if (store) store.poolQueryDepth = Math.max(0, store.poolQueryDepth - 1);
    }
  };
}

export default pool;
