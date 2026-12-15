import { afterEach, describe, expect, it } from 'vitest';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { AccountSettingsStore } from '@/lib/account-settings-store';

describe('AccountSettingsStore with SETTINGS_STORE_FILE', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'settings-store-'));
  const file = path.join(dir, 'settings.json');

  afterEach(() => {
    delete process.env.SETTINGS_STORE_FILE;
    AccountSettingsStore.resetForTests();
    rmSync(file, { force: true });
  });

  it('writes each change and reads it back after a restart', () => {
    process.env.SETTINGS_STORE_FILE = file;
    AccountSettingsStore.resetForTests();
    AccountSettingsStore.update('acct-f', { access: 'read-only', roleAccess: { physician: 'all' } });
    expect(JSON.parse(readFileSync(file, 'utf8'))['acct-f']).toMatchObject({ access: 'read-only', roleAccess: { physician: 'all' } });

    AccountSettingsStore.resetForTests();
    expect(AccountSettingsStore.get('acct-f')).toMatchObject({ access: 'read-only', roleAccess: { physician: 'all' } });
  });

  it('skips an invalid entry and starts empty on an unreadable file', () => {
    process.env.SETTINGS_STORE_FILE = file;
    writeFileSync(file, JSON.stringify({ good: { brandColor: '#112233', access: 'all' }, bad: { access: 'admin' } }));
    AccountSettingsStore.resetForTests();
    expect(AccountSettingsStore.get('good').brandColor).toBe('#112233');
    expect(AccountSettingsStore.get('bad').brandColor).toBe('#2ba8e0');

    writeFileSync(file, 'not json');
    AccountSettingsStore.resetForTests();
    expect(AccountSettingsStore.get('good').brandColor).toBe('#2ba8e0');
  });
});
