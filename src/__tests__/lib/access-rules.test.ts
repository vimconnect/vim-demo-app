import { describe, expect, it } from 'vitest';
import {
  clinicalRolesOf,
  parseAccountSettings,
  parseAccountSettingsChange,
  publicAccountSettings,
  readOnlyHint,
  resolveAccess,
  roleRuleKey,
  unverifiedAccess,
  MAX_RULES,
  type AccountSettings,
} from '@/lib/account-settings';

const physician = { key: 'physician', label: 'Physician' };
const nurse = { key: 'nurse', label: 'Nurse' };
const scribe = { key: null, label: 'Scribe' };
const base: AccountSettings = { brandColor: '#2ba8e0', access: 'read-only' };

describe('resolveAccess', () => {
  it('uses the account default when no rule matches', () => {
    expect(resolveAccess(base, { userId: 'u1', roles: [physician] })).toEqual({ access: 'read-only', reason: { kind: 'default' } });
  });

  it('a role rule overrides the default', () => {
    const settings = { ...base, roleAccess: { physician: 'all' as const } };
    expect(resolveAccess(settings, { userId: 'u1', roles: [physician] })).toEqual({ access: 'all', reason: { kind: 'role', role: physician } });
  });

  it('the most open role wins when two roles disagree', () => {
    const settings = { ...base, access: 'all' as const, roleAccess: { physician: 'read-only' as const, nurse: 'all' as const } };
    expect(resolveAccess(settings, { userId: 'u1', roles: [physician, nurse] })).toEqual({ access: 'all', reason: { kind: 'role', role: nurse } });
    expect(resolveAccess(settings, { userId: 'u1', roles: [nurse, physician] }).access).toBe('all');
  });

  it("a user's own rule beats every role rule, in either direction", () => {
    const settings = { ...base, roleAccess: { physician: 'all' as const }, userAccess: { u1: 'read-only' as const, u2: 'all' as const } };
    expect(resolveAccess(settings, { userId: 'u1', roles: [physician] })).toEqual({ access: 'read-only', reason: { kind: 'user' } });
    expect(resolveAccess(settings, { userId: 'u2', roles: [] })).toEqual({ access: 'all', reason: { kind: 'user' } });
  });

  it('matches a custom role by its label', () => {
    const settings = { ...base, roleAccess: { 'custom:Scribe': 'all' as const } };
    expect(resolveAccess(settings, { userId: null, roles: [scribe] }).access).toBe('all');
    expect(resolveAccess(settings, { userId: null, roles: [{ key: null, label: 'Medical scribe' }] }).access).toBe('read-only');
  });

  it('a user with no roles and no id gets the default', () => {
    const settings = { ...base, roleAccess: { physician: 'all' as const }, userAccess: { u1: 'all' as const } };
    expect(resolveAccess(settings, { userId: null, roles: [] })).toEqual({ access: 'read-only', reason: { kind: 'default' } });
  });
});

describe('unverifiedAccess', () => {
  it('is read only when the default or any rule is', () => {
    expect(unverifiedAccess({ ...base, access: 'all' })).toBe('all');
    expect(unverifiedAccess({ ...base, access: 'all', userAccess: { u1: 'all' } })).toBe('all');
    expect(unverifiedAccess({ ...base, access: 'all', roleAccess: { physician: 'read-only' } })).toBe('read-only');
    expect(unverifiedAccess({ ...base, access: 'all', userAccess: { u9: 'read-only' } })).toBe('read-only');
    expect(unverifiedAccess(base)).toBe('read-only');
  });
});

describe('roleRuleKey', () => {
  it('uses the key, or the label for a custom role', () => {
    expect(roleRuleKey(physician)).toBe('physician');
    expect(roleRuleKey(scribe)).toBe('custom:Scribe');
  });
});

describe('clinicalRolesOf', () => {
  it('reads key and label, treating a missing or empty key as custom, and skips malformed entries', () => {
    expect(clinicalRolesOf({ clinical_roles: [{ key: 'physician', label: 'Physician', type: 'standard' }, { key: '', label: 'Scribe' }, { key: 'x' }, null, 'nurse'] }))
      .toEqual([physician, scribe]);
    expect(clinicalRolesOf({})).toEqual([]);
    expect(clinicalRolesOf({ clinical_roles: 'physician' })).toEqual([]);
  });
});

describe('rule parsing', () => {
  it('keeps valid rule maps on full settings and rejects bad ones', () => {
    expect(parseAccountSettings({ ...base, roleAccess: { physician: 'all' }, userAccess: { u1: 'read-only' } }))
      .toEqual({ ...base, roleAccess: { physician: 'all' }, userAccess: { u1: 'read-only' } });
    expect(parseAccountSettings({ ...base, roleAccess: { physician: 'admin' } })).toBeNull();
    expect(parseAccountSettings({ ...base, userAccess: ['u1'] })).toBeNull();
  });

  it('a change may set one rule map on its own, replacing it whole', () => {
    expect(parseAccountSettingsChange({ roleAccess: {} })).toEqual({ roleAccess: {} });
    expect(parseAccountSettingsChange({ userAccess: { u1: 'all' } })).toEqual({ userAccess: { u1: 'all' } });
  });

  it('rejects an empty key, an over-long key, or too many rules', () => {
    expect(parseAccountSettingsChange({ userAccess: { '': 'all' } })).toBeNull();
    expect(parseAccountSettingsChange({ userAccess: { ['x'.repeat(201)]: 'all' } })).toBeNull();
    const many = Object.fromEntries(Array.from({ length: MAX_RULES + 1 }, (_, i) => [`u${i}`, 'all']));
    expect(parseAccountSettingsChange({ userAccess: many })).toBeNull();
  });
});

describe('publicAccountSettings', () => {
  it('drops the rule maps', () => {
    expect(publicAccountSettings({ ...base, roleAccess: { physician: 'all' }, userAccess: { u1: 'all' } })).toEqual(base);
  });
});

describe('readOnlyHint', () => {
  it('names what made the user read only', () => {
    expect(readOnlyHint({ kind: 'default' })).toMatch(/for this app/);
    expect(readOnlyHint({ kind: 'role', role: physician })).toMatch(/Physician role/);
    expect(readOnlyHint({ kind: 'user' })).toMatch(/for you/);
    expect(readOnlyHint({ kind: 'unverified' })).toMatch(/Relaunch/);
  });
});
