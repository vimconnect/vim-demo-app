import { NextRequest, NextResponse } from 'next/server';
import { readLaunchUserinfo } from '@/lib/launch-userinfo';

/**
 * The `/app-auth/userinfo` answer captured when this launch's code was exchanged. The caller proves the
 * launch by presenting the ID token it was issued; the access token never reaches the browser.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const body: unknown = await request.json().catch(() => null);
  const idToken = (body as { idToken?: unknown } | null)?.idToken;
  if (typeof idToken !== 'string' || idToken === '') {
    return NextResponse.json({ error: 'Missing idToken' }, { status: 400, headers: { 'Cache-Control': 'no-store' } });
  }
  const info = await readLaunchUserinfo(idToken);
  if (!info) {
    return NextResponse.json({ error: 'userinfo_unavailable' }, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  }
  return NextResponse.json(info, { headers: { 'Cache-Control': 'no-store' } });
}
