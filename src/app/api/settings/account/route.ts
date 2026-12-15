import { NextResponse, type NextRequest } from 'next/server';
import { getServerConfig } from '@/lib/config';
import { parseAccountSettingsChange, publicAccountSettings } from '@/lib/account-settings';
import { AccountSettingsStore } from '@/lib/account-settings-store';
import { accountOfSettingsSessionToken } from '@/lib/settings-session-token';

// GET /api/settings/account?accountId= — unauthenticated, so only the brand color and the default; the rules stay server-side.
export async function GET(request: NextRequest) {
  const accountId = request.nextUrl.searchParams.get('accountId');
  if (!accountId) return NextResponse.json({ error: 'accountId is required' }, { status: 400 });
  return NextResponse.json(publicAccountSettings(AccountSettingsStore.get(accountId)));
}

// PUT /api/settings/account — saves any of brandColor, access, roleAccess, userAccess for the account the settings session was issued for.
export async function PUT(request: NextRequest) {
  const token = request.headers.get('authorization')?.replace(/^Bearer /, '') ?? '';
  const accountId = accountOfSettingsSessionToken(token, getServerConfig().clientSecret);
  if (!accountId) return NextResponse.json({ error: 'Settings session expired' }, { status: 401 });

  const change = parseAccountSettingsChange(await request.json().catch(() => null));
  if (!change) return NextResponse.json({ error: 'brandColor must be #rrggbb, access all or read-only, and roleAccess/userAccess maps of those' }, { status: 400 });

  return NextResponse.json(AccountSettingsStore.update(accountId, change));
}
