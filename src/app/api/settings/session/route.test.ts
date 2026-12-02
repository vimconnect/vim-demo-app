import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { SettingsTokenError } from '@/lib/settings-token';

const verifySettingsToken = vi.fn();

vi.mock('@/lib/settings-token', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/settings-token')>()),
  verifySettingsToken: (...args: unknown[]) => verifySettingsToken(...args),
}));
vi.mock('@/lib/config', () => ({
  getServerConfig: () => ({ clientId: 'client-1', clientSecret: 'secret-1', vimBackendUrl: 'https://vim.example.com' }),
}));

import { POST } from './route';

function post(body: unknown) {
  return POST(new NextRequest('http://localhost/api/settings/session', {
    method: 'POST',
    body: typeof body === 'string' ? body : JSON.stringify(body),
  }));
}

const SESSION = { userId: 'u1', accountId: 'a1', appId: 'app1', surface: 'app_page' };

describe('POST /api/settings/session', () => {
  beforeEach(() => {
    verifySettingsToken.mockReset();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('answers 400 when the body has no id token', async () => {
    expect((await post({})).status).toBe(400);
    expect((await post('not json')).status).toBe(400);
    expect((await post({ idToken: '' })).status).toBe(400);
    expect(verifySettingsToken).not.toHaveBeenCalled();
  });

  it('answers the verified session', async () => {
    verifySettingsToken.mockResolvedValue(SESSION);
    const response = await post({ idToken: 'real-token' });
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.session).toEqual(SESSION);
    expect(typeof body.sessionToken).toBe('string');
    expect(body.settings).toBeDefined();
  });

  it('accepts the mock token only with the flag on, outside production', async () => {
    verifySettingsToken.mockRejectedValue(new SettingsTokenError('bad signature'));

    vi.stubEnv('SETTINGS_ACCEPT_MOCK_TOKEN', 'true');
    vi.stubEnv('NODE_ENV', 'development');
    const accepted = await post({ idToken: 'mock-id-token' });
    expect(accepted.status).toBe(200);
    expect(verifySettingsToken).not.toHaveBeenCalled();

    vi.stubEnv('SETTINGS_ACCEPT_MOCK_TOKEN', 'false');
    expect((await post({ idToken: 'mock-id-token' })).status).toBe(401);

    vi.stubEnv('SETTINGS_ACCEPT_MOCK_TOKEN', 'true');
    vi.stubEnv('NODE_ENV', 'production');
    expect((await post({ idToken: 'mock-id-token' })).status).toBe(401);
  });

  it('answers 401 for a rejected token and 500 for any other failure', async () => {
    verifySettingsToken.mockRejectedValueOnce(new SettingsTokenError('token expired'));
    const rejected = await post({ idToken: 'real-token' });
    expect(rejected.status).toBe(401);
    expect(await rejected.json()).toEqual({ error: 'token expired' });

    verifySettingsToken.mockRejectedValueOnce(new Error('jwks unreachable'));
    const failed = await post({ idToken: 'real-token' });
    expect(failed.status).toBe(500);
    expect(await failed.json()).toEqual({ error: 'Verification failed' });
  });
});
