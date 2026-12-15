import type { AccessReason, AccountAccess } from './account-settings';

export type LaunchAccess = { access: AccountAccess; reason: AccessReason };

function parseLaunchAccess(body: unknown): LaunchAccess | null {
  const { access, reason } = (body ?? {}) as { access?: unknown; reason?: { kind?: unknown; role?: { key?: unknown; label?: unknown } } };
  if (access !== 'all' && access !== 'read-only') return null;
  if (reason?.kind === 'user' || reason?.kind === 'default' || reason?.kind === 'unverified') return { access, reason: { kind: reason.kind } };
  const role = reason?.role;
  if (reason?.kind === 'role' && role && typeof role.label === 'string') {
    return { access, reason: { kind: 'role', role: { key: typeof role.key === 'string' ? role.key : null, label: role.label } } };
  }
  return null;
}

/**
 * Asks the demo app's server what this launch's user may do. A launch with no ID token is sent
 * without one, and the server answers for an unconfirmed user. Null on any failure, so writes stay off.
 */
export async function fetchLaunchAccess(accountId: string, getIdToken: () => Promise<{ idToken: string }>): Promise<LaunchAccess | null> {
  const idToken = await getIdToken().then(({ idToken: token }) => token, () => undefined);
  try {
    const res = await fetch('/api/access', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken, accountId }),
    });
    if (!res.ok) return null;
    return parseLaunchAccess(await res.json());
  } catch {
    return null;
  }
}
