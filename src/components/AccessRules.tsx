'use client';

import { useState } from 'react';
import { Accordion, AccordionItem, Badge, Button, List, ListRow, Select, SearchInput } from '@vim-connect/ui';
import type { AccountSettings } from '@/lib/account-settings';
import {
  ACCESS_LABEL,
  INHERIT,
  filterMembers,
  inheritedAccess,
  orphanRuleCount,
  reasonLabel,
  resolveForMember,
  rolesOnAccount,
  type MemberFilter,
} from '@/lib/access-rules-view';
import type { InstallationMember } from '@/lib/installation-members';

export type MembersState =
  | { status: 'loading' }
  | { status: 'unavailable' }
  | { status: 'ok'; members: InstallationMember[]; sample: boolean };

const PAGE_SIZE = 8;

function accessOptions(inheritLabel: string) {
  return [
    { value: INHERIT, label: inheritLabel },
    { value: 'all', label: ACCESS_LABEL.all },
    { value: 'read-only', label: ACCESS_LABEL['read-only'] },
  ];
}

function RoleRules({ settings, members, onRole }: { settings: AccountSettings; members: InstallationMember[]; onRole: (ruleKey: string, value: string) => void }) {
  const roles = rolesOnAccount(members);
  const withoutRole = members.filter((member) => member.clinicalRoles.length === 0).length;
  const orphans = orphanRuleCount(settings.roleAccess, new Set(roles.map((r) => r.ruleKey)));
  return (
    <div className="settings-rules">
      {roles.length === 0 && <p className="settings-muted settings-rules-foot">No one on this account has a clinical role yet.</p>}
      {roles.length > 0 && (
        <List>
          {roles.map(({ ruleKey, role, members: count }) => (
            <ListRow
              key={ruleKey}
              iconColumn={false}
              title={role.label}
              badge={role.key === null ? <Badge size="sm">Custom</Badge> : undefined}
              meta={`${count} ${count === 1 ? 'user' : 'users'}`}
              actions={
                <Select
                  ariaLabel={`Access for ${role.label}`}
                  value={settings.roleAccess?.[ruleKey] ?? INHERIT}
                  options={accessOptions(`Default (${ACCESS_LABEL[settings.access]})`)}
                  onChange={(value) => onRole(ruleKey, value)}
                />
              }
            />
          ))}
        </List>
      )}
      {withoutRole > 0 && (
        <p className="settings-muted settings-rules-foot">
          {withoutRole} {withoutRole === 1 ? 'user has' : 'users have'} no clinical role and {withoutRole === 1 ? 'follows' : 'follow'} the default.
        </p>
      )}
      {orphans > 0 && (
        <p className="settings-muted settings-rules-foot">
          {orphans} saved {orphans === 1 ? 'rule is' : 'rules are'} for a role no one on this account holds now.
        </p>
      )}
    </div>
  );
}

function UserRules({ settings, members, onUser }: { settings: AccountSettings; members: InstallationMember[]; onUser: (userId: string, value: string) => void }) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<MemberFilter>('all');
  const [shown, setShown] = useState(PAGE_SIZE);
  const rows = filterMembers(members, settings, query, filter);
  return (
    <div className="settings-rules">
      <div className="settings-rules-toolbar">
        <SearchInput value={query} onChange={(value) => { setQuery(value); setShown(PAGE_SIZE); }} placeholder="Search name or role" width="100%" />
        <Select
          ariaLabel="Filter users"
          value={filter}
          onChange={(value) => { setFilter(value as MemberFilter); setShown(PAGE_SIZE); }}
          options={[
            { value: 'all', label: `All users (${members.length})` },
            { value: 'own', label: 'Set for the user' },
            { value: 'read-only', label: 'Read only' },
          ]}
        />
      </div>
      {rows.length > 0 && (
        <List>
          {rows.slice(0, shown).map((member) => {
            const { reason } = resolveForMember(settings, member);
            return (
              <ListRow
                key={member.userId}
                iconColumn={false}
                title={member.name}
                meta={member.clinicalRoles.length > 0 ? member.clinicalRoles.map((role) => role.label).join(' · ') : 'No clinical role'}
                actions={
                  <>
                    <Badge size="sm" variant={reason.kind === 'user' ? 'info' : reason.kind === 'role' ? 'purple' : 'neutral'}>{reasonLabel(reason)}</Badge>
                    <Select
                      ariaLabel={`Access for ${member.name}`}
                      value={settings.userAccess?.[member.userId] ?? INHERIT}
                      options={accessOptions(`Inherit (${ACCESS_LABEL[inheritedAccess(settings, member)]})`)}
                      onChange={(value) => onUser(member.userId, value)}
                    />
                  </>
                }
              />
            );
          })}
        </List>
      )}
      {rows.length === 0 && <p className="settings-muted settings-rules-foot">No users match.</p>}
      {rows.length > shown && (
        <div>
          <Button variant="secondary" size="sm" onClick={() => setShown(shown + PAGE_SIZE)}>Show more ({rows.length - shown})</Button>
        </div>
      )}
    </div>
  );
}

/**
 * Role and user rules on top of the account default. The roles listed are the ones the account's
 * members hold, never a fixed list.
 */
export function AccessRules({
  settings,
  members,
  onRoleRule,
  onUserRule,
}: {
  settings: AccountSettings;
  members: MembersState;
  /** `value` is `all`, `read-only` or `INHERIT`. */
  onRoleRule: (ruleKey: string, value: string) => void;
  onUserRule: (userId: string, value: string) => void;
}) {
  if (members.status === 'loading') return <p className="settings-muted">Loading the account&apos;s users…</p>;
  if (members.status === 'unavailable') {
    return <p className="settings-muted">Rules by role and user need the account&apos;s user list, which isn&apos;t available yet. Everyone gets the default above.</p>;
  }
  const roleRules = Object.keys(settings.roleAccess ?? {}).length;
  const userRules = Object.keys(settings.userAccess ?? {}).length;
  const roleCount = rolesOnAccount(members.members).length;
  return (
    <>
      <Accordion className="settings-rules-accordion">
        <AccordionItem id="roles" title="By clinical role" count={roleCount} hint={roleRules ? `${roleRules} set · others follow the default` : 'All roles follow the default'}>
          <RoleRules settings={settings} members={members.members} onRole={onRoleRule} />
        </AccordionItem>
        <AccordionItem id="users" title="By user" count={members.members.length} hint={userRules ? `${userRules} set for a user` : 'Everyone inherits'}>
          <UserRules settings={settings} members={members.members} onUser={onUserRule} />
        </AccordionItem>
      </Accordion>
      <p className="settings-muted settings-rules-foot">
        A user&apos;s own rule wins, then the most open of their roles, then the default.
        {members.sample && ' Sample users: the installation members API is not connected.'}
      </p>
    </>
  );
}
