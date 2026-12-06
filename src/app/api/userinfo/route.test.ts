import { describe, it, expect, vi, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { captureLaunchUserinfo } from '@/lib/launch-userinfo';
import { POST } from './route';

const b64url = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
const idToken = (launchId: string) => `${b64url({ alg: 'RS256' })}.${b64url({ 'https://getvim.ai/launch_id': launchId })}.sig`;
const call = (body: unknown) =>
  POST(new NextRequest('http://localhost/api/userinfo', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) }));

describe('POST /api/userinfo', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('400s without an idToken', async () => {
    expect((await call({})).status).toBe(400);
    expect((await call('not json')).status).toBe(400);
  });

  it('404s for a token with no captured answer', async () => {
    expect((await call({ idToken: idToken('route-none') })).status).toBe(404);
  });

  it('returns the captured answer, uncached, for the exact token', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ sub: 'u1' }) }));
    const token = idToken('route-ok');
    await captureLaunchUserinfo('https://vim.test', 'access', token);
    const response = await call({ idToken: token });
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(await response.json()).toEqual({ sub: 'u1' });
  });
});
