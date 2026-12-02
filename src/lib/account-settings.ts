export type AccountAccess = 'all' | 'read-only';

export interface AccountSettings {
  /** `#rrggbb`. */
  brandColor: string;
  /** `read-only` turns every Update button in the EHR view off. */
  access: AccountAccess;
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

/** The settings in `value`, or null when it is not a complete, valid set. */
export function parseAccountSettings(value: unknown): AccountSettings | null {
  if (value === null || typeof value !== 'object') return null;
  const brandColor = parseBrandColor((value as Record<string, unknown>).brandColor);
  const access = parseAccess((value as Record<string, unknown>).access);
  return brandColor && access ? { brandColor, access } : null;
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
  return Object.keys(change).length > 0 ? change : null;
}

const settingsByAccount = new Map<string, AccountSettings>();

/** In memory: one per account, lost on restart. */
export class AccountSettingsStore {
  static get(accountId: string): AccountSettings {
    return settingsByAccount.get(accountId) ?? DEFAULT_ACCOUNT_SETTINGS;
  }

  static update(accountId: string, change: Partial<AccountSettings>): AccountSettings {
    const next = { ...AccountSettingsStore.get(accountId), ...change };
    settingsByAccount.set(accountId, next);
    return next;
  }
}
