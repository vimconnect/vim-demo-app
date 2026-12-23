import { describe, expect, it } from 'vitest';
import type { AccountSettings, ClinicalRole } from './account-settings';
import { combinedSaveStatus, filterMembers, inheritedAccess, orphanRuleCount, reasonLabel, roleSummary, rolesOnAccount, withRule, INHERIT } from './access-rules-view';
import type { InstallationMember } from './installation-members';

const md = { key: 'md', label: 'Physician' };
const rn = { key: 'rn', label: 'Nurse' };
const coach = { key: null, label: 'Health coach' };
const m = (userId: string, name: string, clinicalRoles: ClinicalRole[] = [md]): InstallationMember => ({ userId, name, email: null, clinicalRoles });
const members = [m('a', 'Amy', [md]), m('b', 'Ben', [md, rn]), m('c', 'Cleo', [coach]), m('d', 'Dov', [])];
const settings: AccountSettings = { brandColor: '#2ba8e0', access: 'read-only', roleAccess: { md: 'all' }, userAccess: { a: 'read-only' } };

describe('rolesOnAccount', () => {
  it('lists each role members hold with its count, most-held first, custom roles by label', () => {
    expect(rolesOnAccount(members).map((r) => [r.ruleKey, r.members])).toEqual([['md', 2], ['custom:Health coach', 1], ['rn', 1]]);
    expect(rolesOnAccount([])).toEqual([]);
  });
});

describe('inheritedAccess', () => {
  it("is what a member gets without their own rule", () => {
    expect(inheritedAccess(settings, members[0])).toBe('all');
    expect(inheritedAccess(settings, members[3])).toBe('read-only');
  });

  it('follows a change to the default', () => {
    expect(inheritedAccess({ ...settings, access: 'all' }, members[3])).toBe('all');
  });
});

describe('filterMembers', () => {
  it('matches a name or a role label, case-insensitively', () => {
    expect(filterMembers(members, settings, 'NUR', 'all').map((x) => x.userId)).toEqual(['b']);
    expect(filterMembers(members, settings, 'cleo', 'all').map((x) => x.userId)).toEqual(['c']);
  });

  it('matches an email, so two users with the same name or address can both be found', () => {
    const withEmail = [{ ...m('e', 'Yaniv Gal'), email: 'yaniv@x.test' }, { ...m('f', 'yaniv@x.test'), email: 'yaniv@x.test' }];
    expect(filterMembers(withEmail, settings, 'YANIV@x', 'all').map((x) => x.userId)).toEqual(['e', 'f']);
  });

  it('filters to users with their own rule, or who end up read only', () => {
    expect(filterMembers(members, settings, '', 'own').map((x) => x.userId)).toEqual(['a']);
    expect(filterMembers(members, settings, '', 'read-only').map((x) => x.userId)).toEqual(['a', 'c', 'd']);
  });
});

describe('withRule', () => {
  it('sets or removes a rule without touching the original', () => {
    const rules = { md: 'all' as const };
    expect(withRule(rules, 'rn', 'read-only')).toEqual({ md: 'all', rn: 'read-only' });
    expect(withRule(rules, 'md', INHERIT)).toEqual({});
    expect(withRule(undefined, 'md', 'all')).toEqual({ md: 'all' });
    expect(rules).toEqual({ md: 'all' });
  });
});

describe('orphanRuleCount', () => {
  it('counts rules whose role or user is not on the account', () => {
    expect(orphanRuleCount({ md: 'all', gone: 'read-only' }, new Set(['md']))).toBe(1);
    expect(orphanRuleCount(undefined, new Set())).toBe(0);
  });
});

describe('reasonLabel', () => {
  it('names the source', () => {
    expect(reasonLabel({ kind: 'user' })).toBe('Set for this user');
    expect(reasonLabel({ kind: 'role', role: rn })).toBe('Nurse');
    expect(reasonLabel({ kind: 'default' })).toBe('Default');
  });
});

describe('combinedSaveStatus', () => {
  it('shows the most urgent of several', () => {
    expect(combinedSaveStatus(['idle', 'idle'])).toBe('idle');
    expect(combinedSaveStatus(['saved', 'idle'])).toBe('saved');
    expect(combinedSaveStatus(['saved', 'pending'])).toBe('pending');
    expect(combinedSaveStatus(['pending', 'saving'])).toBe('saving');
    expect(combinedSaveStatus(['saving', 'error', 'saved'])).toBe('error');
  });
});

describe('roleSummary', () => {
  it('shows the first two roles and hides the rest', () => {
    const roles = [{ label: 'Physician' }, { label: 'Nurse' }, { label: 'MA' }, { label: 'Scribe' }];
    expect(roleSummary(roles)).toEqual({ shown: ['Physician', 'Nurse'], hidden: ['MA', 'Scribe'] });
    expect(roleSummary(roles.slice(0, 2))).toEqual({ shown: ['Physician', 'Nurse'], hidden: [] });
  });
});
