import { createRemoteJWKSet, customFetch, errors, jwtVerify, type JWTPayload } from 'jose';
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
  issuer: string;
  allowMlDsa65?: boolean;
  now?: number;
}

const keySets = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

function keysFor(jwksUrl: string) {
  let keys = keySets.get(jwksUrl);
  if (!keys) {
    keys = createRemoteJWKSet(new URL(jwksUrl), {
      cooldownDuration: 60_000,
      [customFetch]: (url, options) => fetch(url, { ...options, cache: 'no-store' }),
    });
    keySets.set(jwksUrl, keys);
  }
  return keys;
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
 * Verifies the id token the Vim Console put in the settings page URL:
 * signature from Vim's JWKS, not expired, issued for this app, a settings
 * launch, and not used before. Throws SettingsTokenError when any check fails.
 */
export async function verifySettingsToken(
  token: string,
  { jwksUrl, clientId, issuer, allowMlDsa65, now = Math.floor(Date.now() / 1000) }: VerifyOptions,
): Promise<SettingsSession> {
  let claims: JWTPayload;
  try {
    ({ payload: claims } = await jwtVerify(token, (header, jws) => {
      if (typeof header.kid !== 'string' || !header.kid.trim()) throw new errors.JWSInvalid('Missing signing key ID');
      return keysFor(jwksUrl)(header, jws);
    }, {
      issuer,
      audience: clientId,
      algorithms: allowMlDsa65 ? ['RS256', 'ML-DSA-65'] : ['RS256'],
      requiredClaims: ['exp'],
      currentDate: new Date(now * 1000),
    }));
  } catch (cause) {
    if (
      cause instanceof errors.JWTExpired ||
      cause instanceof errors.JWTClaimValidationFailed ||
      cause instanceof errors.JWTInvalid ||
      cause instanceof errors.JWSInvalid ||
      cause instanceof errors.JWSSignatureVerificationFailed ||
      cause instanceof errors.JWKSNoMatchingKey ||
      cause instanceof errors.JWKSMultipleMatchingKeys ||
      cause instanceof errors.JOSEAlgNotAllowed
    ) {
      throw new SettingsTokenError('Invalid settings token');
    }
    throw cause;
  }

  if (claims[`${CLAIM_NS}/launch_type`] !== 'settings') throw new SettingsTokenError('Not a settings token');
  if (typeof claims.exp !== 'number' || typeof claims.jti !== 'string' || !(await claimJti(claims.jti, claims.exp, now))) throw new SettingsTokenError('Token already used');

  const userId = claims[`${CLAIM_NS}/user_id`];
  const accountId = claims[`${CLAIM_NS}/account_id`];
  const appId = claims[`${CLAIM_NS}/app_id`];
  if (typeof userId !== 'string' || typeof accountId !== 'string' || typeof appId !== 'string') {
    throw new SettingsTokenError('Missing claims');
  }
  const surface = claims[`${CLAIM_NS}/surface`];
  return { userId, accountId, appId, surface: typeof surface === 'string' ? surface : null };
}
