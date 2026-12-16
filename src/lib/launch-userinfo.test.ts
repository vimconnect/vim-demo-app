import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { captureLaunchUserinfo, readLaunchUserinfo } from './launch-userinfo';

const b64url = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
const idToken = (launchId: string, extra = '') =>
  `${b64url({ alg: 'RS256' })}.${b64url({ 'https://getvim.ai/launch_id': launchId })}.sig${extra}`;

describe('launch userinfo store', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ sub: 'u1', system_username: 'dr.smith' }) }));
  });
  afterEach(() => vi.unstubAllGlobals());

  it('returns what /userinfo answered for the exact ID token', async () => {
    const token = idToken('launch-a');
    await captureLaunchUserinfo('https://vim.test', 'access', token);
    expect(fetch).toHaveBeenCalledWith('https://vim.test/app-auth/userinfo', {
      headers: { Authorization: 'Bearer access' },
      signal: expect.any(AbortSignal),
    });
    expect(await readLaunchUserinfo(token)).toEqual({ sub: 'u1', system_username: 'dr.smith' });
  });

  it('refuses an ID token that names the launch but is not the one issued', async () => {
    await captureLaunchUserinfo('https://vim.test', 'access', idToken('launch-b'));
    expect(await readLaunchUserinfo(idToken('launch-b', 'x'))).toBeNull();
  });

  it('stores nothing when /userinfo fails, and does not throw', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 401, json: async () => ({}) }));
    const token = idToken('launch-c');
    await expect(captureLaunchUserinfo('https://vim.test', 'access', token)).resolves.toBeUndefined();
    expect(await readLaunchUserinfo(token)).toBeNull();
  });

  it('ignores an ID token with no launch id', async () => {
    await captureLaunchUserinfo('https://vim.test', 'access', 'not-a-jwt');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('stores nothing when /userinfo times out, and does not throw', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new DOMException('timed out', 'TimeoutError')));
    const token = idToken('launch-d');
    await expect(captureLaunchUserinfo('https://vim.test', 'access', token)).resolves.toBeUndefined();
    expect(await readLaunchUserinfo(token)).toBeNull();
  });

  it('refuses an entry older than an hour', async () => {
    vi.useFakeTimers();
    try {
      const token = idToken('launch-e');
      await captureLaunchUserinfo('https://vim.test', 'access', token);
      vi.advanceTimersByTime(60 * 60 * 1000 + 1);
      expect(await readLaunchUserinfo(token)).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('drops the oldest entry once 200 launches are stored', async () => {
    const first = idToken('cap-0');
    await captureLaunchUserinfo('https://vim.test', 'access', first);
    for (let i = 1; i <= 200; i += 1) await captureLaunchUserinfo('https://vim.test', 'access', idToken(`cap-${i}`));
    expect(await readLaunchUserinfo(first)).toBeNull();
    expect(await readLaunchUserinfo(idToken('cap-200'))).not.toBeNull();
  });
});
