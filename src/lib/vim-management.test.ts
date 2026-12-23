import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchInstallationMembers, managementConfigFromEnv, resetManagementCacheForTests, type ManagementConfig } from './vim-management';

const config: ManagementConfig = { vimBackendUrl: 'https://vim.test', clientId: 'mgmt', clientSecret: 'secret', ownerAccountId: 'owner', appId: 'app-1' };
const amy = { userId: 'u1', name: 'Amy', email: 'a@x.test', clinicalRoles: [{ key: 'nurse', label: 'Nurse', type: 'standard' }] };
const json = (body: unknown, status = 200, headers: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers });

const installs = { items: [{ installationId: 'inst 1', accountId: 'acct a', accountName: 'A', inviter: null }], total: 1 };

/** Token and installations answer as given; `members` answers each members call in turn. */
function stubBackend(members: (call: number) => Response, installations: () => Response = () => json(installs)) {
  let call = 0;
  const fetchMock = vi.fn(async (url: string, _init?: RequestInit) => {
    if (url.endsWith('/app-auth/token')) return json({ access_token: 'tok', expires_in: 3600 });
    if (url.endsWith('/installations')) return installations();
    return members(call++);
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('managementConfigFromEnv', () => {
  it('needs all four values', () => {
    const env = { MANAGEMENT_CLIENT_ID: 'mgmt', MANAGEMENT_CLIENT_SECRET: 'secret', MANAGEMENT_OWNER_ACCOUNT_ID: 'owner', DEMO_APP_ID: 'app-1' } as unknown as NodeJS.ProcessEnv;
    expect(managementConfigFromEnv('https://vim.test', env)).toEqual(config);
    expect(managementConfigFromEnv('https://vim.test', { ...env, DEMO_APP_ID: '' } as NodeJS.ProcessEnv)).toBeNull();
  });
});

describe('fetchInstallationMembers', () => {
  beforeEach(() => resetManagementCacheForTests());
  afterEach(() => vi.unstubAllGlobals());

  it('gets an owner-pinned token, finds the account\'s install, then reads its members', async () => {
    const fetchMock = stubBackend(() => json({ items: [amy], total: 1 }));
    expect(await fetchInstallationMembers(config, 'acct a')).toEqual({ status: 'ok', members: [{ ...amy, clinicalRoles: [{ key: 'nurse', label: 'Nurse' }] }] });
    expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))).toEqual({ grant_type: 'client_credentials', client_id: 'mgmt', client_secret: 'secret', account_id: 'owner' });
    expect(fetchMock.mock.calls[1]?.[0]).toBe('https://vim.test/api/apps/app-1/installations');
    expect(fetchMock.mock.calls[2]?.[0]).toBe('https://vim.test/api/apps/app-1/installations/inst%201/members');
    expect(fetchMock.mock.calls[2]?.[1]?.headers).toEqual({ Authorization: 'Bearer tok', 'x-account-id': 'owner' });
  });

  it('caches the install list for 5 minutes and reuses the token, but reads members on every call', async () => {
    const fetchMock = stubBackend(() => json({ items: [amy], total: 1 }));
    await fetchInstallationMembers(config, 'acct a', 0);
    await fetchInstallationMembers(config, 'acct a', 60_000);
    expect(fetchMock).toHaveBeenCalledTimes(4);
    await fetchInstallationMembers(config, 'acct a', 5 * 60_000 + 1);
    expect(fetchMock).toHaveBeenCalledTimes(6);
  });

  it('retries a 429 once', async () => {
    vi.useFakeTimers();
    stubBackend((call) => (call === 0 ? json({}, 429, { 'retry-after': '1' }) : json({ items: [amy], total: 1 })));
    const result = fetchInstallationMembers(config, 'acct a');
    await vi.advanceTimersByTimeAsync(1000);
    expect((await result).status).toBe('ok');
    vi.useRealTimers();
  });

  it('is not-installed for an account with no active install, without reading members', async () => {
    const fetchMock = stubBackend(() => json({ items: [amy], total: 1 }));
    expect(await fetchInstallationMembers(config, 'owner')).toEqual({ status: 'not-installed' });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('is not-installed when the install ended since the list was read, and reads the list again next time', async () => {
    const fetchMock = stubBackend(() => json({}, 404));
    expect(await fetchInstallationMembers(config, 'acct a')).toEqual({ status: 'not-installed' });
    await fetchInstallationMembers(config, 'acct a');
    expect(fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/installations'))).toHaveLength(2);
  });

  it('re-reads a cached list once when it lacks the account, so a new install shows at once', async () => {
    let list = installs;
    const fetchMock = stubBackend(() => json({ items: [amy], total: 1 }), () => json(list));
    await fetchInstallationMembers(config, 'acct a', 0);
    list = { items: [...installs.items, { installationId: 'inst 2', accountId: 'acct b', accountName: 'B', inviter: null }], total: 2 };
    expect((await fetchInstallationMembers(config, 'acct b', 60_000)).status).toBe('ok');
    expect(fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/installations'))).toHaveLength(2);
    expect(fetchMock.mock.calls.at(-1)?.[0]).toBe('https://vim.test/api/apps/app-1/installations/inst%202/members');
  });

  it('re-reads a cached list once when the cached install answers 404, and reads the new install', async () => {
    let list = installs;
    const fetchMock = stubBackend((call) => (call === 1 ? json({}, 404) : json({ items: [amy], total: 1 })), () => json(list));
    await fetchInstallationMembers(config, 'acct a', 0);
    list = { items: [{ installationId: 'inst 3', accountId: 'acct a', accountName: 'A', inviter: null }], total: 1 };
    expect((await fetchInstallationMembers(config, 'acct a', 60_000)).status).toBe('ok');
    expect(fetchMock.mock.calls.at(-1)?.[0]).toBe('https://vim.test/api/apps/app-1/installations/inst%203/members');
  });

  it('drops the cached token after a 401, so the next call mints a new one', async () => {
    const fetchMock = stubBackend((call) => (call === 0 ? json({}, 401) : json({ items: [amy], total: 1 })));
    expect((await fetchInstallationMembers(config, 'acct a', 0)).status).toBe('failed');
    expect((await fetchInstallationMembers(config, 'acct a', 1_000)).status).toBe('ok');
    expect(fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/app-auth/token'))).toHaveLength(2);
  });

  it('fails without throwing when the list or the members are refused, or the network is down', async () => {
    stubBackend(() => json({ items: [amy], total: 1 }), () => json({}, 403));
    expect(await fetchInstallationMembers(config, 'acct a')).toEqual({ status: 'failed' });
    resetManagementCacheForTests();
    stubBackend(() => json({}, 403));
    expect(await fetchInstallationMembers(config, 'acct a')).toEqual({ status: 'failed' });
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    expect(await fetchInstallationMembers(config, 'other')).toEqual({ status: 'failed' });
  });

  it('fails when the token request is refused', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ error: 'invalid_client' }, 401)));
    expect(await fetchInstallationMembers(config, 'acct')).toEqual({ status: 'failed' });
  });
});
