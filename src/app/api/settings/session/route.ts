import { NextResponse, type NextRequest } from 'next/server';
import { getServerConfig } from '@/lib/config';
import { AccountSettingsStore } from '@/lib/account-settings-store';
import { issueSettingsSessionToken } from '@/lib/settings-session-token';
import { SettingsTokenError, verifySettingsToken, type SettingsSession } from '@/lib/settings-token';

/** What the Console sends when VITE_APP_SETTINGS_MOCK points it at this page. */
const MOCK_ID_TOKEN = 'mock-id-token';

/** Console UI work without a backend: SETTINGS_ACCEPT_MOCK_TOKEN=true accepts the mock token, never in production. */
function mockSession(idToken: string): SettingsSession | null {
  const enabled = process.env.SETTINGS_ACCEPT_MOCK_TOKEN === 'true' && process.env.NODE_ENV !== 'production';
  if (!enabled || idToken !== MOCK_ID_TOKEN) return null;
  return { userId: 'mock-user', accountId: 'mock-account', appId: 'mock-app', surface: 'app_page' };
}

// POST /api/settings/session — the settings page hands over the id token from its
// URL fragment; this verifies it server side and answers who and which account.
export async function POST(request: NextRequest) {
  const { idToken } = (await request.json().catch(() => ({}))) as { idToken?: unknown };
  if (typeof idToken !== 'string' || !idToken) {
    return NextResponse.json({ error: 'idToken is required' }, { status: 400 });
  }

  const mocked = mockSession(idToken);
  const { clientId, clientSecret, vimBackendUrl } = getServerConfig();
  const answer = async (session: SettingsSession) => NextResponse.json({
    session,
    sessionToken: issueSettingsSessionToken(session.accountId, clientSecret),
    settings: await AccountSettingsStore.get(session.accountId),
  });
  if (mocked) return answer(mocked);

  try {
    const session = await verifySettingsToken(idToken, {
      jwksUrl: new URL('/app-auth/.well-known/jwks.json', vimBackendUrl).href,
      clientId,
      issuer: process.env.VIM_TOKEN_ISSUER || 'https://connect.getvim.ai',
      allowMlDsa65: process.env.APP_AUTH_ALLOW_ML_DSA_65 === 'true',
    });
    return await answer(session);
  } catch (error) {
    if (error instanceof SettingsTokenError) {
      console.warn('[settings] id token rejected', { reason: error.message });
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    console.error('[settings] id token verification failed', error);
    return NextResponse.json({ error: 'Verification failed' }, { status: 500 });
  }
}
