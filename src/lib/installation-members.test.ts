import { describe, expect, it } from 'vitest';
import { parseMembers, parseMembersResponse } from './installation-members';

describe('parseMembers', () => {
  it('reads members and their roles, skipping malformed entries', () => {
    expect(parseMembers({
      members: [
        { userId: 'u1', name: 'Amy', email: 'amy@x.test', clinicalRoles: [{ key: 'md', label: 'Physician' }, { key: null, label: 'Coach' }, { key: 'x' }] },
        { userId: 'u2', name: 'Ben' },
        { userId: 'u3', name: null, email: 'cleo@x.test', clinicalRoles: [] },
        { userId: 'u4', name: null },
        { userId: '', name: 'Nobody' },
        { name: 'No id' },
        null,
      ],
    })).toEqual([
      { userId: 'u1', name: 'Amy', email: 'amy@x.test', clinicalRoles: [{ key: 'md', label: 'Physician' }, { key: null, label: 'Coach' }] },
      { userId: 'u2', name: 'Ben', email: null, clinicalRoles: [] },
      { userId: 'u3', name: 'cleo@x.test', email: 'cleo@x.test', clinicalRoles: [] },
    ]);
  });

  it('is empty for anything that is not a members list', () => {
    expect(parseMembers(null)).toEqual([]);
    expect(parseMembers({ members: 'x' })).toEqual([]);
  });
});

describe('parseMembersResponse', () => {
  it('reports whether the members are samples', () => {
    expect(parseMembersResponse({ members: [{ userId: 'u1', name: 'Amy' }], sample: true })).toMatchObject({ sample: true, members: [{ userId: 'u1' }] });
    expect(parseMembersResponse({ members: [] }).sample).toBe(false);
    expect(parseMembersResponse(null)).toEqual({ members: [], sample: false });
  });
});
