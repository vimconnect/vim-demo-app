export type AccountAccess = 'all' | 'read-only';

/** Keyed by `roleRuleKey`. */
export type RoleAccessRules = Record<string, AccountAccess>;
/** Keyed by the user's `sub` from `/userinfo`. */
export type UserAccessRules = Record<string, AccountAccess>;

export interface AccountSettings {
  /** `#rrggbb`. */
  brandColor: string;
  /** The account default. `read-only` turns every Update button in the EHR view off. */
  access: AccountAccess;
  /** Overrides the default for users holding a role. */
  roleAccess?: RoleAccessRules;
  /** Overrides the default and every role rule for one user. */
  userAccess?: UserAccessRules;
}

/** What anyone may read for an account: no user ids, no role rules. */
export type PublicAccountSettings = Pick<AccountSettings, 'brandColor' | 'access'>;

export function publicAccountSettings({ brandColor, access }: AccountSettings): PublicAccountSettings {
  return { brandColor, access };
}

/** A clinical role as `/userinfo` and the installation members API return it; `key` is null for a custom role. */
export interface ClinicalRole {
  key: string | null;
  label: string;
}

/** A custom role has no key, so its rule is keyed by its label and is lost if the label changes. */
export function roleRuleKey(role: ClinicalRole): string {
  return role.key ?? `custom:${role.label}`;
}

export type AccessReason =
  | { kind: 'user' }
  | { kind: 'role'; role: ClinicalRole }
  | { kind: 'default' }
  /** The launch's user could not be confirmed. */
  | { kind: 'unverified' };

const OPENNESS: Record<AccountAccess, number> = { 'read-only': 0, all: 1 };

/**
 * The access one user gets: their own rule, else the most open rule among their roles, else the
 * account default. A rule for a role or user not on the account is ignored.
 */
export function resolveAccess(
  settings: AccountSettings,
  user: { userId: string | null; roles: ClinicalRole[] },
): { access: AccountAccess; reason: AccessReason } {
  const own = user.userId ? settings.userAccess?.[user.userId] : undefined;
  if (own) return { access: own, reason: { kind: 'user' } };
  let best: { access: AccountAccess; role: ClinicalRole } | null = null;
  for (const role of user.roles) {
    const access = settings.roleAccess?.[roleRuleKey(role)];
    if (access && (!best || OPENNESS[access] > OPENNESS[best.access])) best = { access, role };
  }
  if (best) return { access: best.access, reason: { kind: 'role', role: best.role } };
  return { access: settings.access, reason: { kind: 'default' } };
}

/** For a user who can't be identified: the most restrictive of the default and every rule, so no rule is bypassed. */
export function unverifiedAccess(settings: AccountSettings): AccountAccess {
  const all = [settings.access, ...Object.values(settings.roleAccess ?? {}), ...Object.values(settings.userAccess ?? {})];
  return all.includes('read-only') ? 'read-only' : 'all';
}

/** What a disabled write says, for the rule that made the user read only. */
export function readOnlyHint(reason: AccessReason): string {
  if (reason.kind === 'user') return 'Read only: your clinic turned off actions in this app for you';
  if (reason.kind === 'role') return `Read only: your clinic turned off actions in this app for the ${reason.role.label} role`;
  if (reason.kind === 'unverified') return "Read only: this launch couldn't confirm your role. Relaunch the app to try again";
  return 'Read only: your clinic turned off actions for this app';
}

/** The clinical roles in a `/userinfo` answer; anything malformed is skipped. */
export function clinicalRolesOf(info: Record<string, unknown>): ClinicalRole[] {
  const raw = info.clinical_roles;
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((role): ClinicalRole[] => {
    const { key, label } = (role ?? {}) as { key?: unknown; label?: unknown };
    if (typeof label !== 'string' || label === '') return [];
    return [{ key: typeof key === 'string' && key !== '' ? key : null, label }];
  });
}

export const DEFAULT_ACCOUNT_SETTINGS: AccountSettings = { brandColor: '#2ba8e0', access: 'all' };

/** Whether the EHR view may write. Settings not yet known allow nothing. */
export function isWriteAllowed(settings: AccountSettings | null): boolean {
  return settings !== null && settings.access !== 'read-only';
}

export const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

function parseBrandColor(value: unknown): string | null {
  return typeof value === 'string' && HEX_COLOR.test(value) ? value.toLowerCase() : null;
}

function parseAccess(value: unknown): AccountAccess | null {
  return value === 'all' || value === 'read-only' ? value : null;
}

/** Bounds what one PUT can store for an account. */
export const MAX_RULES = 500;
const MAX_RULE_KEY_LENGTH = 200;

function parseRules(value: unknown): Record<string, AccountAccess> | null {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return null;
  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length > MAX_RULES) return null;
  const rules: Record<string, AccountAccess> = {};
  for (const [key, raw] of entries) {
    const access = parseAccess(raw);
    if (!access || key === '' || key.length > MAX_RULE_KEY_LENGTH) return null;
    rules[key] = access;
  }
  return rules;
}

/** The settings in `value`, or null when it is not a complete, valid set. Rule maps are optional. */
export function parseAccountSettings(value: unknown): AccountSettings | null {
  if (value === null || typeof value !== 'object') return null;
  const raw = value as Record<string, unknown>;
  const brandColor = parseBrandColor(raw.brandColor);
  const access = parseAccess(raw.access);
  if (!brandColor || !access) return null;
  const rules = parseRuleMaps(raw);
  return rules ? { brandColor, access, ...rules } : null;
}

/** The rule maps `raw` sets; null when any is invalid. */
function parseRuleMaps(raw: Record<string, unknown>): Pick<AccountSettings, 'roleAccess' | 'userAccess'> | null {
  const maps: Pick<AccountSettings, 'roleAccess' | 'userAccess'> = {};
  for (const key of ['roleAccess', 'userAccess'] as const) {
    if (raw[key] === undefined) continue;
    const rules = parseRules(raw[key]);
    if (!rules) return null;
    maps[key] = rules;
  }
  return maps;
}

/** The fields `value` sets, each saved on its own; null when it sets none or any is invalid. */
export function parseAccountSettingsChange(value: unknown): Partial<AccountSettings> | null {
  if (value === null || typeof value !== 'object') return null;
  const raw = value as Record<string, unknown>;
  const change: Partial<AccountSettings> = {};
  if ('brandColor' in raw) {
    const brandColor = parseBrandColor(raw.brandColor);
    if (!brandColor) return null;
    change.brandColor = brandColor;
  }
  if ('access' in raw) {
    const access = parseAccess(raw.access);
    if (!access) return null;
    change.access = access;
  }
  // A rule map replaces the stored one whole.
  const rules = parseRuleMaps(raw);
  if (!rules) return null;
  Object.assign(change, rules);
  return Object.keys(change).length > 0 ? change : null;
}
