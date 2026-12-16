import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const userinfo = vi.hoisted(() => ({ byToken: new Map<string, Record<string, unknown>>() }));
vi.mock('@/lib/launch-userinfo', () => ({ readLaunchUserinfo: (token: string) => userinfo.byToken.get(token) ?? null }));

import { POST } from '@/app/api/access/route';
import { AccountSettingsStore } from '@/lib/account-settings-store';

function post(body: unknown) {
  return POST(new NextRequest('http://localhost/api/access', { method: 'POST', body: JSON.stringify(body) }));
}

describe('POST /api/access', () => {
  beforeEach(() => userinfo.byToken.clear());

  it('answers 400 when the launch has no captured userinfo and names no account', async () => {
    expect((await post({})).status).toBe(400);
    expect((await post({ idToken: 'unknown' })).status).toBe(400);
    userinfo.byToken.set('no-account', { sub: 'u1' });
    expect((await post({ idToken: 'no-account' })).status).toBe(400);
  });

  it('gives an unconfirmed user the most restrictive access any rule on the account allows', async () => {
    await AccountSettingsStore.update('acct-unverified', { access: 'all', roleAccess: { physician: 'read-only' } });
    await AccountSettingsStore.update('acct-open-rules', { access: 'all', userAccess: { u1: 'all' } });
    expect(await (await post({ idToken: 'unknown', accountId: 'acct-unverified' })).json())
      .toEqual({ accountId: 'acct-unverified', access: 'read-only', reason: { kind: 'unverified' } });
    expect(await (await post({ accountId: 'acct-open-rules' })).json()).toMatchObject({ access: 'all', reason: { kind: 'unverified' } });
  });

  it("resolves from the launch's own userinfo and the account's rules", async () => {
    await AccountSettingsStore.update('acct-access', { access: 'read-only', roleAccess: { physician: 'all' }, userAccess: { u2: 'read-only' } });
    userinfo.byToken.set('t1', { sub: 'u1', account_id: 'acct-access', clinical_roles: [{ key: 'physician', label: 'Physician' }] });
    userinfo.byToken.set('t2', { sub: 'u2', account_id: 'acct-access', clinical_roles: [{ key: 'physician', label: 'Physician' }] });

    const one = await post({ idToken: 't1' });
    expect(one.headers.get('cache-control')).toBe('no-store');
    expect(await one.json()).toEqual({ accountId: 'acct-access', access: 'all', reason: { kind: 'role', role: { key: 'physician', label: 'Physician' } } });
    expect(await (await post({ idToken: 't2' })).json()).toMatchObject({ access: 'read-only', reason: { kind: 'user' } });
  });

  it('ignores an account or user named in the request body', async () => {
    await AccountSettingsStore.update('acct-open', { access: 'all' });
    await AccountSettingsStore.update('acct-closed', { access: 'read-only' });
    userinfo.byToken.set('t3', { sub: 'u3', account_id: 'acct-closed' });
    expect(await (await post({ idToken: 't3', accountId: 'acct-open', userId: 'x' })).json()).toMatchObject({ accountId: 'acct-closed', access: 'read-only' });
  });
});
