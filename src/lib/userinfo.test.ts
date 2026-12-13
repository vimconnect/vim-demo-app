import { describe, it, expect } from 'vitest';
import { userinfoRows } from './userinfo';

describe('userinfoRows', () => {
  it('orders known fields, labels them and tags the scope that gates each', () => {
    const rows = userinfoRows({ npi: '123', sub: 'u1', system_username: 'dr.smith' });
    expect(rows.map((r) => r.key)).toEqual(['sub', 'system_username', 'npi']);
    expect(rows.map((r) => r.scope)).toEqual([null, 'system_identity', 'npi']);
    expect(rows[1].label).toBe('EHR username');
  });

  it('has no row for a field /userinfo left out', () => {
    expect(userinfoRows({ sub: 'u1' }).map((r) => r.key)).toEqual(['sub']);
  });

  it('lists team names, and says when there are none', () => {
    expect(userinfoRows({ teams: [{ name: 'A' }, { name: 'B' }] })[0].value).toBe('A, B');
    expect(userinfoRows({ teams: [] })[0].value).toBe('No teams');
  });

  it('lists clinical role labels, and says when there are none', () => {
    const roles = [{ key: 'nurse', label: 'Nurse', type: 'standard' }, { key: null, label: 'Scribe lead', type: 'custom' }];
    expect(userinfoRows({ clinical_roles: roles })[0]).toMatchObject({ label: 'Clinical roles', scope: 'clinical_roles', value: 'Nurse, Scribe lead' });
    expect(userinfoRows({ clinical_roles: [] })[0].value).toBe('No clinical roles');
  });

  it('appends a field it does not know, humanized', () => {
    const [row] = userinfoRows({ some_new_field: true });
    expect(row).toMatchObject({ key: 'some_new_field', value: 'true', scope: null });
  });
});
