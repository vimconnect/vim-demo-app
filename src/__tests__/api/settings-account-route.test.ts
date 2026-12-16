import { describe, it, expect, vi } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('@/lib/config', () => ({ getServerConfig: () => ({ clientSecret: 'test-secret' }) }));

import { GET, PUT } from '@/app/api/settings/account/route';
import { AccountSettingsStore } from '@/lib/account-settings-store';
import { issueSettingsSessionToken } from '@/lib/settings-session-token';

function put(body: unknown, token?: string) {
  return PUT(new NextRequest('http://localhost/api/settings/account', {
    method: 'PUT',
    headers: token ? { authorization: `Bearer ${token}` } : {},
    body: typeof body === 'string' ? body : JSON.stringify(body),
  }));
}

describe('PUT /api/settings/account', () => {
  it('answers 401 without a token or with a forged one', async () => {
    expect((await put({ access: 'read-only' })).status).toBe(401);
    expect((await put({ access: 'read-only' }, issueSettingsSessionToken('acc-401', 'other-secret'))).status).toBe(401);
    expect((await AccountSettingsStore.get('acc-401')).access).toBe('all');
  });

  it('answers 400 for a body that sets no valid field', async () => {
    const token = issueSettingsSessionToken('acc-400', 'test-secret');
    expect((await put({ brandColor: 'orange' }, token)).status).toBe(400);
    expect((await put('not json', token)).status).toBe(400);
  });

  it("saves only for the token's own account", async () => {
    const token = issueSettingsSessionToken('acc-own', 'test-secret');
    const res = await put({ access: 'read-only' }, token);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ access: 'read-only' });
    expect((await AccountSettingsStore.get('acc-own')).access).toBe('read-only');
    expect((await AccountSettingsStore.get('acc-other')).access).toBe('all');
  });
});

describe('GET /api/settings/account', () => {
  it('needs an accountId and answers the saved settings', async () => {
    expect((await GET(new NextRequest('http://localhost/api/settings/account'))).status).toBe(400);
    await AccountSettingsStore.update('acc-get', { brandColor: '#112233' });
    const res = await GET(new NextRequest('http://localhost/api/settings/account?accountId=acc-get'));
    expect(await res.json()).toMatchObject({ brandColor: '#112233' });
  });
});

describe('GET /api/settings/account with rules saved', () => {
  it('returns the brand color and default only, never the rules', async () => {
    const token = issueSettingsSessionToken('acc-rules', 'test-secret');
    await put({ roleAccess: { physician: 'all' }, userAccess: { u1: 'read-only' } }, token);
    const res = await GET(new NextRequest('http://localhost/api/settings/account?accountId=acc-rules'));
    expect(await res.json()).toEqual({ brandColor: '#2ba8e0', access: 'all' });
    expect((await AccountSettingsStore.get('acc-rules')).userAccess).toEqual({ u1: 'read-only' });
  });
});
