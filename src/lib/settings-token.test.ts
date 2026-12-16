import { generateKeyPairSync, sign, type KeyObject } from 'crypto';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { setSettingsDbForTests, type Queryable } from './settings-db';
import { SettingsTokenError, verifySettingsToken } from './settings-token';

const NS = 'https://getvim.ai';
const JWKS_URL = 'https://vim.example.com/app-auth/.well-known/jwks.json';
const NOW = 1_800_000_000;
const b64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');

let privateKey: KeyObject;
let otherKey: KeyObject;
let jwk: Record<string, unknown>;
let jtiCounter = 0;

function baseClaims(overrides: Record<string, unknown> = {}) {
  return {
    exp: NOW + 60,
    aud: 'client-1',
    iss: 'https://vim.example.com',
    jti: `jti-${++jtiCounter}`,
    [`${NS}/launch_type`]: 'settings',
    [`${NS}/user_id`]: 'u1',
    [`${NS}/account_id`]: 'a1',
    [`${NS}/app_id`]: 'app1',
    [`${NS}/surface`]: 'app_page',
    ...overrides,
  };
}

function makeToken(claims: Record<string, unknown>, { alg = 'RS256', key = privateKey, kid = 'k1' }: { alg?: string; key?: KeyObject; kid?: string | null } = {}) {
  const head = b64({ alg, kid: kid ?? undefined });
  const body = b64(claims);
  const signature = sign('RSA-SHA256', Buffer.from(`${head}.${body}`), key).toString('base64url');
  return `${head}.${body}.${signature}`;
}

const options = { jwksUrl: JWKS_URL, clientId: 'client-1', issuer: 'https://vim.example.com', now: NOW };

beforeAll(() => {
  const pair = generateKeyPairSync('rsa', { modulusLength: 2048 });
  privateKey = pair.privateKey;
  otherKey = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey;
  jwk = { ...pair.publicKey.export({ format: 'jwk' }), kid: 'k1' };
});

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ keys: [jwk] }), { status: 200 })));
});

describe('verifySettingsToken', () => {
  it('returns the session for a valid token', async () => {
    await expect(verifySettingsToken(makeToken(baseClaims()), options)).resolves.toEqual({ userId: 'u1', accountId: 'a1', appId: 'app1', surface: 'app_page' });
  });

  it('accepts the client id inside an audience list', async () => {
    await expect(verifySettingsToken(makeToken(baseClaims({ aud: ['x', 'client-1'] })), options)).resolves.toBeDefined();
  });

  const rejects: Array<[string, () => string, string]> = [
    ['a malformed token', () => 'not.a.jwt.at.all', 'Malformed token'],
    ['a non-RS256 algorithm', () => makeToken(baseClaims(), { alg: 'HS256' }), 'Unexpected algorithm'],
    ['a bad signature', () => makeToken(baseClaims(), { key: otherKey }), 'Bad signature'],
    ['a missing signing key ID', () => makeToken(baseClaims(), { kid: null }), 'Missing signing key ID'],
    ['a blank signing key ID', () => makeToken(baseClaims(), { kid: ' ' }), 'Missing signing key ID'],
    ['an unknown signing key', () => makeToken(baseClaims(), { kid: 'nope' }), 'Unknown signing key'],
    ['an expired token', () => makeToken(baseClaims({ exp: NOW - 1 })), 'Token expired'],
    ['a token with no expiry', () => makeToken(baseClaims({ exp: undefined })), 'Token expired'],
    ['another issuer', () => makeToken(baseClaims({ iss: 'https://evil.example.com' })), 'Wrong issuer'],
    ['another audience', () => makeToken(baseClaims({ aud: 'client-2' })), 'Token is for another app'],
    ['a non-settings launch type', () => makeToken(baseClaims({ [`${NS}/launch_type`]: 'app' })), 'Not a settings token'],
    ['a missing jti', () => makeToken(baseClaims({ jti: undefined })), 'Token already used'],
    ['missing claims', () => makeToken(baseClaims({ [`${NS}/account_id`]: undefined })), 'Missing claims'],
  ];

  it.each(rejects)('rejects %s', async (_name, build, message) => {
    const error = await verifySettingsToken(build(), options).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(SettingsTokenError);
    expect((error as Error).message).toBe(message);
  });

  it('refuses a second use of the same token', async () => {
    const token = makeToken(baseClaims({ jti: 'reused' }));
    await verifySettingsToken(token, options);
    await expect(verifySettingsToken(token, options)).rejects.toThrow('Token already used');
  });

  describe('with the settings database', () => {
    const used = new Map<string, number>();
    const db: Queryable = {
      async query<R>(text: string, values: unknown[] = []) {
        if (text.startsWith('DELETE FROM used_settings_jti')) return { rows: [] };
        if (text.startsWith('INSERT INTO used_settings_jti')) {
          if (used.has(values[0] as string)) return { rows: [] };
          used.set(values[0] as string, values[1] as number);
          return { rows: [{ jti: values[0] }] as R[] };
        }
        throw new Error(`unexpected SQL: ${text}`);
      },
    };
    beforeEach(() => { used.clear(); setSettingsDbForTests(db); });
    afterEach(() => setSettingsDbForTests(undefined));

    it('records the jti in the database with its expiry', async () => {
      const claims = baseClaims({ jti: 'db-1' });
      await verifySettingsToken(makeToken(claims), options);
      expect(used.get('db-1')).toBe(claims.exp);
    });

    it('refuses a token on a second replica after the first used it', async () => {
      const token = makeToken(baseClaims({ jti: 'two-pods' }));
      await verifySettingsToken(token, options);
      vi.resetModules();
      const otherPod = await import('./settings-token');
      await expect(otherPod.verifySettingsToken(token, options)).rejects.toThrow('Token already used');
    });
  });
});
