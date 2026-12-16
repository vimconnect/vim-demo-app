import { DEFAULT_ACCOUNT_SETTINGS, parseAccountSettings, type AccountSettings } from './account-settings';
import { settingsDb } from './settings-db';

const memory: Map<string, AccountSettings> = ((globalThis as { __accountSettings?: Map<string, AccountSettings> }).__accountSettings ??= new Map());

/** Stored fields over the defaults; a stored value that no longer parses reads as the defaults. */
function withDefaults(stored: unknown): AccountSettings {
  const fields = stored !== null && typeof stored === 'object' && !Array.isArray(stored) ? stored : {};
  return parseAccountSettings({ ...DEFAULT_ACCOUNT_SETTINGS, ...fields }) ?? DEFAULT_ACCOUNT_SETTINGS;
}

/** One entry per account: in Postgres when `POSTGRES_*` is set, otherwise in this process's memory. */
export class AccountSettingsStore {
  static async get(accountId: string): Promise<AccountSettings> {
    const db = await settingsDb();
    if (!db) return memory.get(accountId) ?? DEFAULT_ACCOUNT_SETTINGS;
    const { rows } = await db.query<{ settings: unknown }>('SELECT settings FROM account_settings WHERE account_id = $1', [accountId]);
    return withDefaults(rows[0]?.settings);
  }

  /** Writes only the fields in `change`, so two settings saved at once never overwrite each other. */
  static async update(accountId: string, change: Partial<AccountSettings>): Promise<AccountSettings> {
    const db = await settingsDb();
    if (!db) {
      const next = { ...(memory.get(accountId) ?? DEFAULT_ACCOUNT_SETTINGS), ...change };
      memory.set(accountId, next);
      return next;
    }
    const { rows } = await db.query<{ settings: unknown }>(
      `INSERT INTO account_settings (account_id, settings) VALUES ($1, $2::jsonb)
       ON CONFLICT (account_id) DO UPDATE SET settings = account_settings.settings || EXCLUDED.settings, updated_at = now()
       RETURNING settings`,
      [accountId, JSON.stringify(change)],
    );
    return withDefaults(rows[0]?.settings);
  }

  /** Tests only: forget the settings held in memory. */
  static resetForTests(): void {
    memory.clear();
  }
}
