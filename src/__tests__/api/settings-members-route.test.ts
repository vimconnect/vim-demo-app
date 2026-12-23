import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('@/lib/config', () => ({ getServerConfig: () => ({ clientSecret: 'test-secret', vimBackendUrl: 'https://vim.test' }) }));

import { GET } from '@/app/api/settings/members/route';
import { issueSettingsSessionToken } from '@/lib/settings-session-token';

const get = (token?: string) =>
  GET(new NextRequest('http://localhost/api/settings/members', { headers: token ? { authorization: `Bearer ${token}` } : {} }));

describe('GET /api/settings/members', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('answers 401 without a settings session', async () => {
    expect((await get()).status).toBe(401);
  });

  it('answers 503 members_unavailable when the management app is not configured', async () => {
    const res = await get(issueSettingsSessionToken('acct', 'test-secret'));
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: 'members_unavailable' });
  });

  it('serves sample members when SETTINGS_SAMPLE_MEMBERS=true, never in production', async () => {
    vi.stubEnv('SETTINGS_SAMPLE_MEMBERS', 'true');
    const res = await get(issueSettingsSessionToken('acct', 'test-secret'));
    const body = await res.json();
    expect(body.sample).toBe(true);
    expect(body.members.length).toBeGreaterThan(0);

    vi.stubEnv('NODE_ENV', 'production');
    expect((await get(issueSettingsSessionToken('acct', 'test-secret'))).status).toBe(503);
  });
});

describe('GET /api/settings/members with the management app configured', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("answers the members of the session account's install, and not_installed for an account without one", async () => {
    const { resetManagementCacheForTests } = await import('@/lib/vim-management');
    resetManagementCacheForTests();
    vi.stubEnv('MANAGEMENT_CLIENT_ID', 'mgmt');
    vi.stubEnv('MANAGEMENT_CLIENT_SECRET', 'secret');
    vi.stubEnv('MANAGEMENT_OWNER_ACCOUNT_ID', 'owner');
    vi.stubEnv('DEMO_APP_ID', 'app-1');
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.endsWith('/app-auth/token')) return new Response(JSON.stringify({ access_token: 'tok', expires_in: 3600 }));
      if (url.endsWith('/installations')) return new Response(JSON.stringify({ total: 1, items: [{ installationId: 'inst-in', accountId: 'acct-in', accountName: 'In', inviter: null }] }));
      if (url.endsWith('/installations/inst-in/members')) return new Response(JSON.stringify({ total: 1, items: [{ userId: 'u1', name: 'Amy', email: 'a@x.test', clinicalRoles: [] }] }));
      return new Response('{}', { status: 404 });
    }));
    expect(await (await get(issueSettingsSessionToken('acct-in', 'test-secret'))).json()).toEqual({ members: [{ userId: 'u1', name: 'Amy', email: 'a@x.test', clinicalRoles: [] }] });
    const missing = await get(issueSettingsSessionToken('acct-out', 'test-secret'));
    expect(missing.status).toBe(503);
    expect(await missing.json()).toEqual({ error: 'not_installed' });
  });
});
