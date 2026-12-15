import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('@/lib/config', () => ({ getServerConfig: () => ({ clientSecret: 'test-secret' }) }));

import { GET } from '@/app/api/settings/members/route';
import { issueSettingsSessionToken } from '@/lib/settings-session-token';

const get = (token?: string) =>
  GET(new NextRequest('http://localhost/api/settings/members', { headers: token ? { authorization: `Bearer ${token}` } : {} }));

describe('GET /api/settings/members', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('answers 401 without a settings session', async () => {
    expect((await get()).status).toBe(401);
  });

  it('answers 503 members_unavailable until the members API is connected', async () => {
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
