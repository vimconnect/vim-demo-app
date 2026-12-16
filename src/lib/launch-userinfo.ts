import { createHash, timingSafeEqual } from 'node:crypto';
import { decodeJwtClaims } from '@/lib/jwt-claims';
import { LAUNCH_ID_CLAIM } from '@/lib/userinfo';
import { settingsDb } from '@/lib/settings-db';

const TTL_MS = 60 * 60 * 1000;
const MAX_ENTRIES = 200;
const FETCH_TIMEOUT_MS = 3000;

type Entry = { idTokenHash: string; info: Record<string, unknown>; storedAt: number };

/** Used only without Postgres: per server process, so a second instance answers "not found". */
const memory: Map<string, Entry> = ((globalThis as { __launchUserinfo?: Map<string, Entry> }).__launchUserinfo ??= new Map());

const hashToken = (idToken: string) => createHash('sha256').update(idToken).digest('hex');

function sameHash(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

function pruneMemory(now: number): void {
  for (const [key, entry] of memory) if (now - entry.storedAt > TTL_MS) memory.delete(key);
  while (memory.size >= MAX_ENTRIES) {
    const oldest = memory.keys().next().value;
    if (oldest === undefined) break;
    memory.delete(oldest);
  }
}

function launchIdOf(idToken: string): string | null {
  const id = decodeJwtClaims(idToken)?.[LAUNCH_ID_CLAIM];
  return typeof id === 'string' && id !== '' ? id : null;
}

async function store(launchId: string, entry: Entry): Promise<void> {
  const db = await settingsDb();
  if (!db) {
    pruneMemory(entry.storedAt);
    memory.set(launchId, entry);
    return;
  }
  await db.query(`DELETE FROM launch_userinfo WHERE stored_at < now() - make_interval(secs => $1)`, [TTL_MS / 1000]);
  await db.query(
    `INSERT INTO launch_userinfo (launch_id, id_token_hash, info) VALUES ($1, $2, $3::jsonb)
     ON CONFLICT (launch_id) DO UPDATE SET id_token_hash = EXCLUDED.id_token_hash, info = EXCLUDED.info, stored_at = now()`,
    [launchId, entry.idTokenHash, JSON.stringify(entry.info)],
  );
}

/**
 * Calls `/app-auth/userinfo` with the access token and keeps the answer under the launch the ID token names, for an hour.
 * Never throws: the sign-in must not depend on it.
 */
export async function captureLaunchUserinfo(vimBackendUrl: string, accessToken: unknown, idToken: unknown): Promise<void> {
  if (typeof accessToken !== 'string' || typeof idToken !== 'string') return;
  const launchId = launchIdOf(idToken);
  if (!launchId) return;
  try {
    const response = await fetch(`${vimBackendUrl}/app-auth/userinfo`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!response.ok) {
      console.error('Userinfo capture failed:', response.status);
      return;
    }
    const info: unknown = await response.json();
    if (info === null || typeof info !== 'object' || Array.isArray(info)) return;
    await store(launchId, { idTokenHash: hashToken(idToken), info: info as Record<string, unknown>, storedAt: Date.now() });
  } catch (error) {
    console.error('Userinfo capture error:', error instanceof Error ? error.message : 'unknown');
  }
}

/** The stored `/userinfo` answer for the launch this ID token belongs to, only for the exact token that was issued. */
export async function readLaunchUserinfo(idToken: string): Promise<Record<string, unknown> | null> {
  const launchId = launchIdOf(idToken);
  if (!launchId) return null;
  const db = await settingsDb();
  let entry: Entry | undefined;
  if (!db) {
    entry = memory.get(launchId);
    if (entry && Date.now() - entry.storedAt > TTL_MS) entry = undefined;
  } else {
    const { rows } = await db.query<{ id_token_hash: string; info: Record<string, unknown> }>(
      `SELECT id_token_hash, info FROM launch_userinfo WHERE launch_id = $1 AND stored_at > now() - make_interval(secs => $2)`,
      [launchId, TTL_MS / 1000],
    );
    entry = rows[0] ? { idTokenHash: rows[0].id_token_hash, info: rows[0].info, storedAt: Date.now() } : undefined;
  }
  return entry && sameHash(entry.idTokenHash, hashToken(idToken)) ? entry.info : null;
}
