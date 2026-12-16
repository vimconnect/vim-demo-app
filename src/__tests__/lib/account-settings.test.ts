import { describe, expect, it } from 'vitest';
import { DEFAULT_ACCOUNT_SETTINGS, parseAccountSettings, parseAccountSettingsChange } from '@/lib/account-settings';
import { AccountSettingsStore } from '@/lib/account-settings-store';
import { accountOfSettingsSessionToken, issueSettingsSessionToken } from '@/lib/settings-session-token';

describe('parseAccountSettings', () => {
  it('accepts a hex color and an access mode, lower-casing the color', async () => {
    expect(parseAccountSettings({ brandColor: '#AA00FF', access: 'read-only' })).toEqual({ brandColor: '#aa00ff', access: 'read-only' });
  });

  it.each([
    null,
    {},
    { brandColor: 'red', access: 'all' },
    { brandColor: '#fff', access: 'all' },
    { brandColor: '#aa00ff', access: 'admin' },
  ])('rejects %j', (value) => {
    expect(parseAccountSettings(value)).toBeNull();
  });
});

describe('parseAccountSettingsChange', () => {
  it('accepts either field on its own, or both', async () => {
    expect(parseAccountSettingsChange({ brandColor: '#112233' })).toEqual({ brandColor: '#112233' });
    expect(parseAccountSettingsChange({ access: 'read-only' })).toEqual({ access: 'read-only' });
    expect(parseAccountSettingsChange({ brandColor: '#112233', access: 'all' })).toEqual({ brandColor: '#112233', access: 'all' });
  });

  it.each([null, {}, { brandColor: 'blue' }, { access: 'write' }, { brandColor: '#112233', access: 1 }])('rejects %j', (value) => {
    expect(parseAccountSettingsChange(value)).toBeNull();
  });
});

describe('AccountSettingsStore', () => {
  it('answers the defaults until an account saves, saves each field on its own, and keeps accounts apart', async () => {
    await AccountSettingsStore.update('acct-a', { brandColor: '#112233' });
    expect(await AccountSettingsStore.update('acct-a', { access: 'read-only' })).toEqual({ brandColor: '#112233', access: 'read-only' });
    expect(await AccountSettingsStore.get('acct-b')).toEqual(DEFAULT_ACCOUNT_SETTINGS);
  });
});

describe('settings session token', () => {
  const now = 1_000_000;

  it('names the account it was issued for', async () => {
    expect(accountOfSettingsSessionToken(issueSettingsSessionToken('acct-a', 's3cret', now), 's3cret', now + 10)).toBe('acct-a');
  });

  it('refuses a token signed with another secret, a changed account, or an expired one', async () => {
    const token = issueSettingsSessionToken('acct-a', 's3cret', now);
    expect(accountOfSettingsSessionToken(token, 'other', now)).toBeNull();
    const [, exp, sig] = token.split('.');
    const forged = `${Buffer.from('acct-b').toString('base64url')}.${exp}.${sig}`;
    expect(accountOfSettingsSessionToken(forged, 's3cret', now)).toBeNull();
    expect(accountOfSettingsSessionToken(token, 's3cret', now + 3601)).toBeNull();
    expect(accountOfSettingsSessionToken('garbage', 's3cret', now)).toBeNull();
  });
});

describe('isWriteAllowed', () => {
  it('allows writes only once settings say so', async () => {
    const { isWriteAllowed } = await import('@/lib/account-settings');
    expect(isWriteAllowed(null)).toBe(false);
    expect(isWriteAllowed({ brandColor: '#2ba8e0', access: 'read-only' })).toBe(false);
    expect(isWriteAllowed({ brandColor: '#2ba8e0', access: 'all' })).toBe(true);
  });
});
