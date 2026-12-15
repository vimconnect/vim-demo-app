import { NextResponse, type NextRequest } from 'next/server';
import { getServerConfig } from '@/lib/config';
import { SAMPLE_MEMBERS } from '@/lib/sample-members';
import { accountOfSettingsRequest } from '@/lib/settings-session-token';

const NO_STORE = { 'Cache-Control': 'no-store' };

/** Local development only: never in a production build. */
function sampleMembersEnabled(): boolean {
  return process.env.SETTINGS_SAMPLE_MEMBERS === 'true' && process.env.NODE_ENV !== 'production';
}

/**
 * GET /api/settings/members — the users with the app active on the settings session's account,
 * for the role and user rules. 503 `members_unavailable` until the installation members API is called here.
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const accountId = accountOfSettingsRequest(request, getServerConfig().clientSecret);
  if (!accountId) return NextResponse.json({ error: 'Settings session expired' }, { status: 401, headers: NO_STORE });
  if (sampleMembersEnabled()) return NextResponse.json({ members: SAMPLE_MEMBERS, sample: true }, { headers: NO_STORE });
  return NextResponse.json({ error: 'members_unavailable' }, { status: 503, headers: NO_STORE });
}
