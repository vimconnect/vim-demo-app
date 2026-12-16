import { NextResponse, type NextRequest } from 'next/server';
import { clinicalRolesOf, resolveAccess, unverifiedAccess } from '@/lib/account-settings';
import { AccountSettingsStore } from '@/lib/account-settings-store';
import { readLaunchUserinfo } from '@/lib/launch-userinfo';

const NO_STORE = { 'Cache-Control': 'no-store' };

/**
 * POST /api/access {idToken?, accountId} — the access this launch's user gets.
 *
 * With an ID token whose `/userinfo` this server captured, the user, roles and account come from that
 * answer and the request's `accountId` is ignored. Without one, the user is unknown and gets
 * `unverifiedAccess` for `accountId`: never more than any rule on that account allows.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const body = ((await request.json().catch(() => null)) ?? {}) as { idToken?: unknown; accountId?: unknown };
  const info = typeof body.idToken === 'string' && body.idToken !== '' ? await readLaunchUserinfo(body.idToken) : null;
  const verifiedAccount = typeof info?.account_id === 'string' ? info.account_id : null;
  if (info && verifiedAccount) {
    const userId = typeof info.sub === 'string' ? info.sub : null;
    const resolved = resolveAccess(await AccountSettingsStore.get(verifiedAccount), { userId, roles: clinicalRolesOf(info) });
    return NextResponse.json({ accountId: verifiedAccount, ...resolved }, { headers: NO_STORE });
  }
  if (typeof body.accountId !== 'string' || body.accountId === '') {
    return NextResponse.json({ error: 'accountId is required when the launch has no captured userinfo' }, { status: 400, headers: NO_STORE });
  }
  const access = unverifiedAccess(await AccountSettingsStore.get(body.accountId));
  return NextResponse.json({ accountId: body.accountId, access, reason: { kind: 'unverified' } }, { headers: NO_STORE });
}
