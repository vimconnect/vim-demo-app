import { describe, expect, it } from 'vitest';
import { parseMembers, parseMembersResponse } from './installation-members';

describe('parseMembers', () => {
  it('reads members and their roles, skipping malformed entries', () => {
    expect(parseMembers([
        { userId: 'u1', name: 'Amy', email: 'amy@x.test', clinicalRoles: [{ key: 'md', label: 'Physician' }, { key: null, label: 'Coach' }, { key: 'x' }] },
        { userId: 'u2', name: 'Ben' },
        { userId: 'u3', name: null, email: 'cleo@x.test', clinicalRoles: [] },
        { userId: 'u4', name: null },
        { userId: '', name: 'Nobody' },
        { name: 'No id' },
        null,
      ])).toEqual([
      { userId: 'u1', name: 'Amy', email: 'amy@x.test', clinicalRoles: [{ key: 'md', label: 'Physician' }, { key: null, label: 'Coach' }] },
      { userId: 'u2', name: 'Ben', email: null, clinicalRoles: [] },
      { userId: 'u3', name: 'cleo@x.test', email: 'cleo@x.test', clinicalRoles: [] },
    ]);
  });

  it('is empty for anything that is not a list', () => {
    expect(parseMembers(null)).toEqual([]);
    expect(parseMembers('x')).toEqual([]);
    expect(parseMembers({ items: [] })).toEqual([]);
  });

  it('reads the members API entry, ignoring the extra name parts and role type', () => {
    expect(parseMembers([{
      userId: 'u1', name: 'Dana Levi', firstName: 'Dana', middleName: null, lastName: 'Levi', email: 'dana@x.test',
      clinicalRoles: [{ key: 'nurse', label: 'Nurse (RN, LPN)', type: 'standard' }, { key: null, label: 'Wound Care Lead', type: 'custom' }],
    }])).toEqual([{
      userId: 'u1', name: 'Dana Levi', email: 'dana@x.test',
      clinicalRoles: [{ key: 'nurse', label: 'Nurse (RN, LPN)' }, { key: null, label: 'Wound Care Lead' }],
    }]);
  });
});

describe('parseMembersResponse', () => {
  it('reports whether the members are samples', () => {
    expect(parseMembersResponse({ members: [{ userId: 'u1', name: 'Amy' }], sample: true })).toMatchObject({ sample: true, members: [{ userId: 'u1' }] });
    expect(parseMembersResponse({ members: [] }).sample).toBe(false);
    expect(parseMembersResponse(null)).toEqual({ members: [], sample: false });
  });
});
