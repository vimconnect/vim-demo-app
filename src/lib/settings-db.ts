import { readFileSync } from 'node:fs';
import { Pool, type PoolConfig } from 'pg';

export interface Queryable {
  query<R = Record<string, unknown>>(text: string, values?: unknown[]): Promise<{ rows: R[] }>;
}

/** One implicit transaction; the advisory lock keeps pods that start together from creating the tables at the same time. */
const SCHEMA = `
SELECT pg_advisory_xact_lock(727274001);
CREATE TABLE IF NOT EXISTS account_settings (
  account_id text PRIMARY KEY,
  settings jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS launch_userinfo (
  launch_id text PRIMARY KEY,
  id_token_hash text NOT NULL,
  info jsonb NOT NULL,
  stored_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS used_settings_jti (
  jti text PRIMARY KEY,
  expires_at timestamptz NOT NULL
);`;

type DbState = { db: Queryable; ready: Promise<void> } | null;
const state = globalThis as { __demoAppSettingsDb?: DbState };

/** The pool config from the `POSTGRES_*` variables the chart mounts from `vim-connect/<env>/demo-app-db`; null when any is unset. */
export function postgresConfigFromEnv(env: NodeJS.ProcessEnv = process.env): PoolConfig | null {
  const host = env.POSTGRES_HOST?.trim();
  const database = env.POSTGRES_DATABASE?.trim();
  const user = env.POSTGRES_USER?.trim();
  const password = env.POSTGRES_PASSWORD;
  if (!host || !database || !user || !password) return null;
  const port = Number(env.POSTGRES_PORT || 5432);
  const caFile = env.POSTGRES_CA_FILE?.trim();
  // The RDS CA is trusted by this pool only, never process-wide.
  const ssl = env.POSTGRES_SSL_ENABLED?.trim().toLowerCase() === 'true'
    ? { rejectUnauthorized: true, ...(caFile ? { ca: readFileSync(caFile, 'utf8') } : {}) }
    : false;
  return { host, port, database, user, password, ssl, max: 5, idleTimeoutMillis: 30_000, connectionTimeoutMillis: 5_000 };
}

/**
 * The settings database once its tables exist. Null when Postgres is not configured, so state stays in this process's memory;
 * throws instead when SETTINGS_STORE=postgres.
 */
export async function settingsDb(): Promise<Queryable | null> {
  if (state.__demoAppSettingsDb === undefined) {
    const config = postgresConfigFromEnv();
    if (!config && process.env.SETTINGS_STORE === 'postgres') {
      throw new Error('[settings-db] SETTINGS_STORE=postgres but the POSTGRES_* variables are incomplete');
    }
    if (!config) {
      state.__demoAppSettingsDb = null;
    } else {
      const pool = new Pool(config);
      // Without a listener, an idle client's error ends the process.
      pool.on('error', (error) => console.error('[settings-db] idle client error:', error.message));
      state.__demoAppSettingsDb = { db: pool, ready: pool.query(SCHEMA).then(() => undefined) };
    }
  }
  const current = state.__demoAppSettingsDb;
  if (!current) return null;
  try {
    await current.ready;
  } catch (error) {
    if (state.__demoAppSettingsDb === current) {
      state.__demoAppSettingsDb = undefined;
      void (current.db as Pool).end?.().catch(() => undefined);
    }
    throw error;
  }
  return current.db;
}

/** Tests only: `db` replaces the database, null forces memory, undefined reads the environment again. */
export function setSettingsDbForTests(db: Queryable | null | undefined): void {
  state.__demoAppSettingsDb = db === undefined ? undefined : db === null ? null : { db, ready: Promise.resolve() };
}
