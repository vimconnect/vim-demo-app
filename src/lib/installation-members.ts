import type { ClinicalRole } from './account-settings';

/** One user with the app installed and active on the account, as the installation members API returns them. */
export interface InstallationMember {
  /** Matches `sub` in that user's `/userinfo`. */
  userId: string;
  /** The member's name, or their email when the account has no name for them. */
  name: string;
  email: string | null;
  clinicalRoles: ClinicalRole[];
}

/** The `GET /api/settings/members` answer; malformed members are skipped. */
export function parseMembersResponse(value: unknown): { members: InstallationMember[]; sample: boolean } {
  return { members: parseMembers(value), sample: (value as { sample?: unknown } | null)?.sample === true };
}

/** The members in `value`; anything malformed is skipped. */
export function parseMembers(value: unknown): InstallationMember[] {
  const raw = (value as { members?: unknown } | null)?.members;
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((entry): InstallationMember[] => {
    const { userId, name, email, clinicalRoles } = (entry ?? {}) as Record<string, unknown>;
    if (typeof userId !== 'string' || userId === '') return [];
    const shownName = typeof name === 'string' && name !== '' ? name : typeof email === 'string' && email !== '' ? email : null;
    if (!shownName) return [];
    const roles = Array.isArray(clinicalRoles)
      ? clinicalRoles.flatMap((role): ClinicalRole[] => {
          const { key, label } = (role ?? {}) as { key?: unknown; label?: unknown };
          return typeof label === 'string' && label !== '' ? [{ key: typeof key === 'string' && key !== '' ? key : null, label }] : [];
        })
      : [];
    return [{ userId, name: shownName, email: typeof email === 'string' ? email : null, clinicalRoles: roles }];
  });
}
