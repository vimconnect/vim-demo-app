import { createPublicKey, verify, type JsonWebKey } from 'crypto';
import { settingsDb } from '@/lib/settings-db';

const CLAIM_NS = 'https://getvim.ai';

/** What the settings page may trust once its id token checks out. */
export interface SettingsSession {
  userId: string;
  accountId: string;
  appId: string;
  surface: string | null;
}

export class SettingsTokenError extends Error {}

interface VerifyOptions {
  /** `<vim backend>/app-auth/.well-known/jwks.json` */
  jwksUrl: string;
  /** This app's client id; the token must be issued for it. */
  clientId: string;
  /** Optional: reject tokens from any other issuer. */
  issuer?: string;
  now?: number;
}

type JwtHeader = { alg?: string; kid?: string };
type JwtPayload = Record<string, unknown> & { aud?: string | string[]; exp?: number; iss?: string; jti?: string };

/** A kid miss refetches at most this often, so unauthenticated callers cannot drive requests to the JWKS endpoint. */
const JWKS_REFETCH_COOLDOWN_MS = 60_000;
let lastFetchAt = 0;

let cachedKeys: { url: string; keys: Array<JsonWebKey & { kid?: string }> } | null = null;

async function signingKey(jwksUrl: string, kid: string) {
  const find = () => cachedKeys?.url === jwksUrl ? cachedKeys.keys.find((k) => k.kid === kid) : undefined;
  if (!find() && (cachedKeys?.url !== jwksUrl || Date.now() - lastFetchAt >= JWKS_REFETCH_COOLDOWN_MS)) {
    lastFetchAt = Date.now();
    const res = await fetch(jwksUrl, { cache: 'no-store' });
    if (!res.ok) throw new Error(`JWKS fetch failed: ${res.status}`);
    cachedKeys = { url: jwksUrl, keys: ((await res.json()) as { keys: Array<JsonWebKey & { kid?: string }> }).keys };
  }
  const jwk = find();
  if (!jwk) throw new SettingsTokenError('Unknown signing key');
  return createPublicKey({ key: jwk, format: 'jwk' });
}

function decodePart<T>(part: string): T {
  return JSON.parse(Buffer.from(part, 'base64url').toString('utf8')) as T;
}

/**
 * Each token opens one session: a second use of the same `jti` is refused until it would have expired anyway.
 * The record lives in the settings database so every replica sees it; memory is used only without one.
 */
const usedJtis = new Map<string, number>();

async function claimJti(jti: string, exp: number, now: number): Promise<boolean> {
  const db = await settingsDb();
  if (db) {
    await db.query('DELETE FROM used_settings_jti WHERE expires_at <= now()');
    const { rows } = await db.query(
      'INSERT INTO used_settings_jti (jti, expires_at) VALUES ($1, to_timestamp($2)) ON CONFLICT (jti) DO NOTHING RETURNING jti',
      [jti, exp],
    );
    return rows.length === 1;
  }
  usedJtis.forEach((expiry, id) => { if (expiry <= now) usedJtis.delete(id); });
  if (usedJtis.has(jti)) return false;
  usedJtis.set(jti, exp);
  return true;
}

/**
 * Verifies the id token the Vim Console put in the settings page URL: RS256
 * signature from Vim's JWKS, not expired, issued for this app, a settings
 * launch, and not used before. Throws SettingsTokenError when any check fails.
 */
export async function verifySettingsToken(token: string, { jwksUrl, clientId, issuer, now = Math.floor(Date.now() / 1000) }: VerifyOptions): Promise<SettingsSession> {
  const parts = token.split('.');
  if (parts.length !== 3) throw new SettingsTokenError('Malformed token');
  const [headerPart, payloadPart, signaturePart] = parts;

  const header = decodePart<JwtHeader>(headerPart);
  if (header.alg !== 'RS256') throw new SettingsTokenError('Unexpected algorithm');

  if (typeof header.kid !== 'string' || !header.kid.trim()) throw new SettingsTokenError('Missing signing key ID');
  const key = await signingKey(jwksUrl, header.kid);
  const signedOk = verify('RSA-SHA256', Buffer.from(`${headerPart}.${payloadPart}`), key, Buffer.from(signaturePart, 'base64url'));
  if (!signedOk) throw new SettingsTokenError('Bad signature');

  const claims = decodePart<JwtPayload>(payloadPart);
  if (typeof claims.exp !== 'number' || claims.exp <= now) throw new SettingsTokenError('Token expired');
  if (issuer && claims.iss !== issuer) throw new SettingsTokenError('Wrong issuer');
  const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!audiences.includes(clientId)) throw new SettingsTokenError('Token is for another app');
  if (claims[`${CLAIM_NS}/launch_type`] !== 'settings') throw new SettingsTokenError('Not a settings token');
  if (typeof claims.jti !== 'string' || !(await claimJti(claims.jti, claims.exp, now))) throw new SettingsTokenError('Token already used');

  const userId = claims[`${CLAIM_NS}/user_id`];
  const accountId = claims[`${CLAIM_NS}/account_id`];
  const appId = claims[`${CLAIM_NS}/app_id`];
  if (typeof userId !== 'string' || typeof accountId !== 'string' || typeof appId !== 'string') {
    throw new SettingsTokenError('Missing claims');
  }
  const surface = claims[`${CLAIM_NS}/surface`];
  return { userId, accountId, appId, surface: typeof surface === 'string' ? surface : null };
}
