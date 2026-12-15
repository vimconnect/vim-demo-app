import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { DEFAULT_ACCOUNT_SETTINGS, parseAccountSettings, type AccountSettings } from './account-settings';

let settingsByAccount: Map<string, AccountSettings> | null = null;

/** `SETTINGS_STORE_FILE` names a JSON file read once and rewritten on each change; unset keeps settings in memory only. */
function storeFile(): string | null {
  return process.env.SETTINGS_STORE_FILE || null;
}

function load(): Map<string, AccountSettings> {
  if (settingsByAccount) return settingsByAccount;
  settingsByAccount = new Map();
  const file = storeFile();
  if (!file || !existsSync(file)) return settingsByAccount;
  try {
    const saved: unknown = JSON.parse(readFileSync(file, 'utf8'));
    for (const [accountId, value] of Object.entries((saved ?? {}) as Record<string, unknown>)) {
      const settings = parseAccountSettings(value);
      if (settings) settingsByAccount.set(accountId, settings);
    }
  } catch (error) {
    console.error('[settings] store file unreadable, starting empty:', error instanceof Error ? error.message : 'unknown');
  }
  return settingsByAccount;
}

function persist(all: Map<string, AccountSettings>): void {
  const file = storeFile();
  if (!file) return;
  const temp = `${file}.tmp`;
  writeFileSync(temp, JSON.stringify(Object.fromEntries(all), null, 2));
  renameSync(temp, file);
}

/** One entry per account, in memory, or in `SETTINGS_STORE_FILE` when set. */
export class AccountSettingsStore {
  static get(accountId: string): AccountSettings {
    return load().get(accountId) ?? DEFAULT_ACCOUNT_SETTINGS;
  }

  static update(accountId: string, change: Partial<AccountSettings>): AccountSettings {
    const all = load();
    const next = { ...AccountSettingsStore.get(accountId), ...change };
    all.set(accountId, next);
    persist(all);
    return next;
  }

  /** Tests only: forget what was loaded, so the next call reads the store file again. */
  static resetForTests(): void {
    settingsByAccount = null;
  }
}
