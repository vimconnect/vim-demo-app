import { humanize } from '@/lib/session-context-rows';

/**
 * What the launch pages ask `/app-auth/authorize` for. `launch openid` alone leaves the EHR login,
 * teams and NPI off `/userinfo`: each of those three has its own scope.
 */
export const LAUNCH_SCOPE = 'launch openid system_identity teams npi';

/** The ID token claim that names the launch a token belongs to. */
export const LAUNCH_ID_CLAIM = 'https://getvim.ai/launch_id';

export type UserinfoRow = { key: string; label: string; scope: string | null; value: string };

type Field = { key: string; label: string; scope?: string };

/** Display order. A field `/userinfo` gains later is appended after these. */
const FIELDS: Field[] = [
  { key: 'sub', label: 'User ID' },
  { key: 'name', label: 'Name' },
  { key: 'given_name', label: 'First name' },
  { key: 'middle_name', label: 'Middle name' },
  { key: 'family_name', label: 'Last name' },
  { key: 'email', label: 'Email' },
  { key: 'email_verified', label: 'Email verified' },
  { key: 'picture', label: 'Picture' },
  { key: 'account_id', label: 'Account ID' },
  { key: 'account_name', label: 'Account name' },
  { key: 'system_username', label: 'EHR username', scope: 'system_identity' },
  { key: 'system_instance_id', label: 'EHR instance ID', scope: 'system_identity' },
  { key: 'system_type', label: 'EHR system type', scope: 'system_identity' },
  { key: 'teams', label: 'Teams', scope: 'teams' },
  { key: 'npi', label: 'NPI', scope: 'npi' },
  { key: 'npi_verification_status', label: 'NPI verification', scope: 'npi' },
];

function formatValue(key: string, value: unknown): string {
  if (value === null) return 'Not set';
  if (key === 'teams' && Array.isArray(value)) {
    const names = value.map((team) => (team as { name?: unknown } | null)?.name).filter((name): name is string => typeof name === 'string');
    return names.length > 0 ? names.join(', ') : 'No teams';
  }
  return typeof value === 'string' ? value : JSON.stringify(value);
}

/** One row per field `/userinfo` returned. A field it left out, for want of a scope or a login, has no row. */
export function userinfoRows(info: Record<string, unknown>): UserinfoRow[] {
  const known = new Set(FIELDS.map(({ key }) => key));
  const rows: UserinfoRow[] = [];
  for (const { key, label, scope } of FIELDS) {
    if (key in info) rows.push({ key, label, scope: scope ?? null, value: formatValue(key, info[key]) });
  }
  for (const key of Object.keys(info)) {
    if (!known.has(key)) rows.push({ key, label: humanize(key), scope: null, value: formatValue(key, info[key]) });
  }
  return rows;
}
