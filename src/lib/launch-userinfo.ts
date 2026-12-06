import { timingSafeEqual } from 'node:crypto';
import { decodeJwtClaims } from '@/lib/jwt-claims';
import { LAUNCH_ID_CLAIM } from '@/lib/userinfo';

const TTL_MS = 60 * 60 * 1000;
const MAX_ENTRIES = 200;
const FETCH_TIMEOUT_MS = 3000;

type Entry = { idToken: string; info: Record<string, unknown>; storedAt: number };

/** Per server process: a second instance has no entry and answers "not found". */
const store: Map<string, Entry> = ((globalThis as { __launchUserinfo?: Map<string, Entry> }).__launchUserinfo ??= new Map());

function sameToken(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

function prune(now: number): void {
  for (const [key, entry] of store) if (now - entry.storedAt > TTL_MS) store.delete(key);
  while (store.size >= MAX_ENTRIES) {
    const oldest = store.keys().next().value;
    if (oldest === undefined) break;
    store.delete(oldest);
  }
}

function launchIdOf(idToken: string): string | null {
  const id = decodeJwtClaims(idToken)?.[LAUNCH_ID_CLAIM];
  return typeof id === 'string' && id !== '' ? id : null;
}

/**
 * Calls `/app-auth/userinfo` with the access token and keeps the answer under the launch the ID token names.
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
    const now = Date.now();
    prune(now);
    store.set(launchId, { idToken, info: info as Record<string, unknown>, storedAt: now });
  } catch (error) {
    console.error('Userinfo capture error:', error instanceof Error ? error.message : 'unknown');
  }
}

/** The stored `/userinfo` answer for the launch this ID token belongs to, only for the exact token that was issued. */
export function readLaunchUserinfo(idToken: string): Record<string, unknown> | null {
  const launchId = launchIdOf(idToken);
  const entry = launchId ? store.get(launchId) : undefined;
  if (!entry || Date.now() - entry.storedAt > TTL_MS || !sameToken(entry.idToken, idToken)) return null;
  return entry.info;
}
