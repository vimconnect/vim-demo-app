import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AccountSettingsStore } from '@/lib/account-settings-store';
import { captureLaunchUserinfo, readLaunchUserinfo } from '@/lib/launch-userinfo';
import { postgresConfigFromEnv, setSettingsDbForTests, settingsDb, type Queryable } from '@/lib/settings-db';

/** Answers the store's statements the way Postgres would, `||` merging jsonb at the top level. */
function fakeDb() {
  const settings = new Map<string, Record<string, unknown>>();
  const launches = new Map<string, { id_token_hash: string; info: unknown }>();
  const db: Queryable = {
    async query<R>(text: string, values: unknown[] = []) {
      const sql = text.replace(/\s+/g, ' ').trim();
      if (sql.startsWith('SELECT settings FROM account_settings')) {
        const row = settings.get(values[0] as string);
        return { rows: (row ? [{ settings: row }] : []) as R[] };
      }
      if (sql.startsWith('INSERT INTO account_settings')) {
        const merged = { ...(settings.get(values[0] as string) ?? {}), ...JSON.parse(values[1] as string) };
        settings.set(values[0] as string, merged);
        return { rows: [{ settings: merged }] as R[] };
      }
      if (sql.startsWith('DELETE FROM launch_userinfo')) return { rows: [] };
      if (sql.startsWith('INSERT INTO launch_userinfo')) {
        launches.set(values[0] as string, { id_token_hash: values[1] as string, info: JSON.parse(values[2] as string) });
        return { rows: [] };
      }
      if (sql.startsWith('SELECT id_token_hash, info FROM launch_userinfo')) {
        const row = launches.get(values[0] as string);
        return { rows: (row ? [row] : []) as R[] };
      }
      throw new Error(`unexpected SQL: ${sql}`);
    },
  };
  return { db, settings, launches };
}

const b64url = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
const idToken = (launchId: string) => `${b64url({ alg: 'RS256' })}.${b64url({ 'https://getvim.ai/launch_id': launchId })}.sig`;

describe('AccountSettingsStore on Postgres', () => {
  let fake: ReturnType<typeof fakeDb>;
  beforeEach(() => {
    fake = fakeDb();
    setSettingsDbForTests(fake.db);
  });
  afterEach(() => setSettingsDbForTests(undefined));

  it('saves each field on its own, so two settings saved together both stick', async () => {
    await Promise.all([
      AccountSettingsStore.update('acct-p', { brandColor: '#112233' }),
      AccountSettingsStore.update('acct-p', { roleAccess: { physician: 'read-only' } }),
    ]);
    expect(await AccountSettingsStore.get('acct-p')).toEqual({ brandColor: '#112233', access: 'all', roleAccess: { physician: 'read-only' } });
    expect(fake.settings.get('acct-p')).toEqual({ brandColor: '#112233', roleAccess: { physician: 'read-only' } });
  });

  it('reads an account with no row, or an invalid row, as the defaults', async () => {
    expect(await AccountSettingsStore.get('acct-none')).toEqual({ brandColor: '#2ba8e0', access: 'all' });
    fake.settings.set('acct-bad', { access: 'admin' });
    expect(await AccountSettingsStore.get('acct-bad')).toEqual({ brandColor: '#2ba8e0', access: 'all' });
  });

  it("keeps each launch's userinfo there, for the exact ID token only", async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ sub: 'u1' }) }));
    await captureLaunchUserinfo('https://vim.test', 'access', idToken('launch-db'));
    vi.unstubAllGlobals();
    expect(fake.launches.get('launch-db')?.id_token_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(await readLaunchUserinfo(idToken('launch-db'))).toEqual({ sub: 'u1' });
    expect(await readLaunchUserinfo(`${idToken('launch-db')}x`)).toBeNull();
  });
});

describe('AccountSettingsStore without Postgres', () => {
  beforeEach(() => setSettingsDbForTests(null));
  afterEach(() => {
    AccountSettingsStore.resetForTests();
    setSettingsDbForTests(undefined);
  });

  it('keeps settings in memory', async () => {
    await AccountSettingsStore.update('acct-m', { access: 'read-only' });
    expect((await AccountSettingsStore.get('acct-m')).access).toBe('read-only');
  });
});

describe('postgresConfigFromEnv', () => {
  const env = { POSTGRES_HOST: 'db', POSTGRES_PORT: '5433', POSTGRES_DATABASE: 'demo_app', POSTGRES_USER: 'u', POSTGRES_PASSWORD: 'p', POSTGRES_SSL_ENABLED: 'true' } as unknown as NodeJS.ProcessEnv;

  it('reads the chart variables, and needs host, database, user and password', () => {
    expect(postgresConfigFromEnv(env)).toMatchObject({ host: 'db', port: 5433, database: 'demo_app', user: 'u', ssl: { rejectUnauthorized: true } });
    expect(postgresConfigFromEnv({ ...env, POSTGRES_PASSWORD: '' } as NodeJS.ProcessEnv)).toBeNull();
  });

  it('gives the CA file to the pool only when SSL is on', () => {
    const caFile = join(mkdtempSync(join(tmpdir(), 'ca-')), 'ca.pem');
    writeFileSync(caFile, 'test-ca');
    expect(postgresConfigFromEnv({ ...env, POSTGRES_CA_FILE: caFile } as NodeJS.ProcessEnv)?.ssl).toEqual({ rejectUnauthorized: true, ca: 'test-ca' });
    expect(postgresConfigFromEnv({ ...env, POSTGRES_SSL_ENABLED: 'false', POSTGRES_CA_FILE: caFile } as NodeJS.ProcessEnv)?.ssl).toBe(false);
  });
});

describe('settingsDb with SETTINGS_STORE=postgres', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    setSettingsDbForTests(undefined);
  });

  it('refuses to fall back to memory when the Postgres variables are incomplete', async () => {
    setSettingsDbForTests(undefined);
    vi.stubEnv('SETTINGS_STORE', 'postgres');
    vi.stubEnv('POSTGRES_HOST', '');
    await expect(settingsDb()).rejects.toThrow('SETTINGS_STORE=postgres');
    await expect(AccountSettingsStore.get('acct-x')).rejects.toThrow();
  });
});

