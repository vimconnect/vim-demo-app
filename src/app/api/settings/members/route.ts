import { NextResponse, type NextRequest } from 'next/server';
import { getServerConfig } from '@/lib/config';
import { SAMPLE_MEMBERS } from '@/lib/sample-members';
import { accountOfSettingsRequest } from '@/lib/settings-session-token';
import { fetchInstallationMembers, managementConfigFromEnv } from '@/lib/vim-management';

const NO_STORE = { 'Cache-Control': 'no-store' };

/** Local development only: never in a production build. */
function sampleMembersEnabled(): boolean {
  return process.env.SETTINGS_SAMPLE_MEMBERS === 'true' && process.env.NODE_ENV !== 'production';
}

/**
 * GET /api/settings/members — the users with the app active on the settings session's account, for the
 * role and user rules, from the installation members API. 503 `members_unavailable` when the management
 * app is not configured or the call fails; 503 `not_installed` when the API has no install for the account.
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const { clientSecret, vimBackendUrl } = getServerConfig();
  const accountId = accountOfSettingsRequest(request, clientSecret);
  if (!accountId) return NextResponse.json({ error: 'Settings session expired' }, { status: 401, headers: NO_STORE });
  if (sampleMembersEnabled()) return NextResponse.json({ members: SAMPLE_MEMBERS, sample: true }, { headers: NO_STORE });

  const config = managementConfigFromEnv(vimBackendUrl);
  if (!config) return NextResponse.json({ error: 'members_unavailable' }, { status: 503, headers: NO_STORE });
  const result = await fetchInstallationMembers(config, accountId);
  if (result.status === 'ok') return NextResponse.json({ members: result.members }, { headers: NO_STORE });
  const error = result.status === 'not-installed' ? 'not_installed' : 'members_unavailable';
  return NextResponse.json({ error }, { status: 503, headers: NO_STORE });
}
