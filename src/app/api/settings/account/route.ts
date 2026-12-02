import { NextResponse, type NextRequest } from 'next/server';
import { getServerConfig } from '@/lib/config';
import { AccountSettingsStore, parseAccountSettingsChange } from '@/lib/account-settings';
import { accountOfSettingsSessionToken } from '@/lib/settings-session-token';

// GET /api/settings/account?accountId= — what the EHR view applies for an account.
export async function GET(request: NextRequest) {
  const accountId = request.nextUrl.searchParams.get('accountId');
  if (!accountId) return NextResponse.json({ error: 'accountId is required' }, { status: 400 });
  return NextResponse.json(AccountSettingsStore.get(accountId));
}

// PUT /api/settings/account — saves brandColor, access or both for the account the settings session was issued for.
export async function PUT(request: NextRequest) {
  const token = request.headers.get('authorization')?.replace(/^Bearer /, '') ?? '';
  const accountId = accountOfSettingsSessionToken(token, getServerConfig().clientSecret);
  if (!accountId) return NextResponse.json({ error: 'Settings session expired' }, { status: 401 });

  const change = parseAccountSettingsChange(await request.json().catch(() => null));
  if (!change) return NextResponse.json({ error: 'brandColor must be #rrggbb and access all or read-only' }, { status: 400 });

  return NextResponse.json(AccountSettingsStore.update(accountId, change));
}
