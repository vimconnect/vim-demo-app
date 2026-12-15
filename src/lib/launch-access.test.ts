import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchLaunchAccess } from './launch-access';

const token = async () => ({ idToken: 'tok' });
const respond = (status: number, body: unknown = {}) => vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: status < 400, status, json: async () => body }));

describe('fetchLaunchAccess', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('sends the ID token and account, and returns the resolved access', async () => {
    respond(200, { access: 'read-only', reason: { kind: 'role', role: { key: null, label: 'Scribe' } } });
    expect(await fetchLaunchAccess('acct', token)).toEqual({ access: 'read-only', reason: { kind: 'role', role: { key: null, label: 'Scribe' } } });
    expect(fetch).toHaveBeenCalledWith('/api/access', expect.objectContaining({ method: 'POST', body: JSON.stringify({ idToken: 'tok', accountId: 'acct' }) }));
  });

  it('asks without an ID token when the launch has none', async () => {
    respond(200, { access: 'read-only', reason: { kind: 'unverified' } });
    expect(await fetchLaunchAccess('acct', () => Promise.reject(new Error('ID_TOKEN_UNAVAILABLE')))).toEqual({ access: 'read-only', reason: { kind: 'unverified' } });
    expect(fetch).toHaveBeenCalledWith('/api/access', expect.objectContaining({ body: JSON.stringify({ accountId: 'acct' }) }));
  });

  it('is null on a server error, a malformed answer or no network, so writes stay off', async () => {
    respond(500);
    expect(await fetchLaunchAccess('acct', token)).toBeNull();
    respond(200, { access: 'admin', reason: { kind: 'default' } });
    expect(await fetchLaunchAccess('acct', token)).toBeNull();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    expect(await fetchLaunchAccess('acct', token)).toBeNull();
  });
});
