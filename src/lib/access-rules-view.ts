import type { SaveStatus } from '@vim-connect/ui';
import { resolveAccess, roleRuleKey, type AccessReason, type AccountAccess, type AccountSettings, type ClinicalRole } from './account-settings';
import type { InstallationMember } from './installation-members';

export const ACCESS_LABEL: Record<AccountAccess, string> = { all: 'All access', 'read-only': 'Read only' };

/** A Select value for "no rule here". */
export const INHERIT = 'inherit';

export interface AccountRole {
  ruleKey: string;
  role: ClinicalRole;
  members: number;
}

/** Every role a member holds, most-held first. */
export function rolesOnAccount(members: InstallationMember[]): AccountRole[] {
  const byKey = new Map<string, AccountRole>();
  for (const member of members) {
    for (const role of member.clinicalRoles) {
      const ruleKey = roleRuleKey(role);
      const entry = byKey.get(ruleKey) ?? { ruleKey, role, members: 0 };
      entry.members += 1;
      byKey.set(ruleKey, entry);
    }
  }
  return [...byKey.values()].sort((a, b) => b.members - a.members || a.role.label.localeCompare(b.role.label));
}

export function resolveForMember(settings: AccountSettings, member: InstallationMember) {
  return resolveAccess(settings, { userId: member.userId, roles: member.clinicalRoles });
}

/** What a member gets with no rule of their own. */
export function inheritedAccess(settings: AccountSettings, member: InstallationMember): AccountAccess {
  return resolveForMember({ ...settings, userAccess: {} }, member).access;
}

export function reasonLabel(reason: AccessReason): string {
  if (reason.kind === 'user') return 'Set for this user';
  if (reason.kind === 'role') return reason.role.label;
  return 'Default';
}

export type MemberFilter = 'all' | 'own' | 'read-only';

export function filterMembers(members: InstallationMember[], settings: AccountSettings, query: string, filter: MemberFilter): InstallationMember[] {
  const q = query.trim().toLowerCase();
  return members.filter((member) => {
    const matches = q === ''
      || member.name.toLowerCase().includes(q)
      || (member.email?.toLowerCase().includes(q) ?? false)
      || member.clinicalRoles.some((role) => role.label.toLowerCase().includes(q));
    if (!matches) return false;
    if (filter === 'own') return settings.userAccess?.[member.userId] !== undefined;
    if (filter === 'read-only') return resolveForMember(settings, member).access === 'read-only';
    return true;
  });
}

/** `rules` with `key` set to `value`, or removed for `INHERIT`. */
export function withRule(rules: Record<string, AccountAccess> | undefined, key: string, value: string): Record<string, AccountAccess> {
  const next = { ...rules };
  if (value === 'all' || value === 'read-only') next[key] = value;
  else delete next[key];
  return next;
}

/** Rules for roles or users no longer on the account: kept, but they match nobody. */
export function orphanRuleCount(rules: Record<string, AccountAccess> | undefined, liveKeys: Set<string>): number {
  return Object.keys(rules ?? {}).filter((key) => !liveKeys.has(key)).length;
}

const STATUS_RANK: Record<SaveStatus, number> = { idle: 0, saved: 1, pending: 2, saving: 3, error: 4 };

/** One status line for a card that saves several settings: the most urgent one shows. */
export function combinedSaveStatus(statuses: SaveStatus[]): SaveStatus {
  return statuses.reduce<SaveStatus>((worst, status) => (STATUS_RANK[status] > STATUS_RANK[worst] ? status : worst), 'idle');
}

/** The first `limit` role labels, and the rest behind a "+N". */
export function roleSummary(roles: readonly { label: string }[], limit = 2): { shown: string[]; hidden: string[] } {
  const labels = roles.map((role) => role.label);
  return { shown: labels.slice(0, limit), hidden: labels.slice(limit) };
}
