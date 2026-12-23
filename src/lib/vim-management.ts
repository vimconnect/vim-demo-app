import { parseMembers, type InstallationMember } from './installation-members';

/**
 * The demo app's management app: the `backend` app of the account that owns the demo app, a
 * `client_credentials` client with its members option switched on. All four values are needed; with any
 * missing, nothing is called.
 */
export interface ManagementConfig {
  vimBackendUrl: string;
  clientId: string;
  clientSecret: string;
  /** The account that owns the demo app and its management app; sent as `x-account-id`. */
  ownerAccountId: string;
  /** The demo app's own app id, the `{appId}` in the installations and members routes. */
  appId: string;
}

export function managementConfigFromEnv(vimBackendUrl: string, env: NodeJS.ProcessEnv = process.env): ManagementConfig | null {
  const { MANAGEMENT_CLIENT_ID: clientId, MANAGEMENT_CLIENT_SECRET: clientSecret, MANAGEMENT_OWNER_ACCOUNT_ID: ownerAccountId, DEMO_APP_ID: appId } = env;
  if (!clientId || !clientSecret || !ownerAccountId || !appId) return null;
  return { vimBackendUrl, clientId, clientSecret, ownerAccountId, appId };
}

export type MembersResult =
  | { status: 'ok'; members: InstallationMember[] }
  /** The demo app has no active install on that account; its owner account never has one. */
  | { status: 'not-installed' }
  | { status: 'failed' };

const INSTALLATIONS_TTL_MS = 5 * 60 * 1000;
const TOKEN_EARLY_REFRESH_MS = 60 * 1000;
const RETRY_AFTER_CAP_MS = 5000;
const FETCH_TIMEOUT_MS = 5000;

type Cache = {
  token: { value: string; expiresAt: number } | null;
  /** accountId → installationId, for every account the demo app is actively installed on. */
  installations: { byAccount: Map<string, string>; storedAt: number } | null;
};

/** Per server process. */
const cache: Cache = ((globalThis as { __vimManagement?: Cache }).__vimManagement ??= { token: null, installations: null });

export function resetManagementCacheForTests(): void {
  cache.token = null;
  cache.installations = null;
}

async function accessToken(config: ManagementConfig, now: number): Promise<string | null> {
  if (cache.token && cache.token.expiresAt - TOKEN_EARLY_REFRESH_MS > now) return cache.token.value;
  // A backend app's token is minted only for its owner account, and a mint without account_id is refused.
  const res = await fetch(`${config.vimBackendUrl}/app-auth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      grant_type: 'client_credentials',
      client_id: config.clientId,
      client_secret: config.clientSecret,
      account_id: config.ownerAccountId,
    }),
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!res.ok) {
    console.error('[management] token request failed:', res.status);
    return null;
  }
  const body = (await res.json()) as { access_token?: unknown; expires_in?: unknown };
  if (typeof body.access_token !== 'string') return null;
  const expiresIn = typeof body.expires_in === 'number' ? body.expires_in : 300;
  cache.token = { value: body.access_token, expiresAt: now + expiresIn * 1000 };
  return cache.token.value;
}

function managementRequest(config: ManagementConfig, token: string, path: string): Promise<Response> {
  return fetch(`${config.vimBackendUrl}/api/apps/${encodeURIComponent(config.appId)}${path}`, {
    headers: { Authorization: `Bearer ${token}`, 'x-account-id': config.ownerAccountId },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
}

function retryDelayMs(res: Response): number {
  const seconds = Number(res.headers.get('retry-after'));
  return Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds * 1000, RETRY_AFTER_CAP_MS) : 1000;
}

/** One GET, retried once on 429; a 401 or 403 drops the cached token. */
async function getWithRetry(config: ManagementConfig, token: string, path: string): Promise<Response> {
  let res = await managementRequest(config, token, path);
  if (res.status === 429) {
    await new Promise((resolve) => setTimeout(resolve, retryDelayMs(res)));
    res = await managementRequest(config, token, path);
  }
  if (res.status === 401 || res.status === 403) cache.token = null;
  return res;
}

/** The demo app's active installs, as accountId → installationId; null when the list could not be read. */
async function installationsByAccount(config: ManagementConfig, token: string, now: number): Promise<Map<string, string> | null> {
  if (cache.installations && now - cache.installations.storedAt < INSTALLATIONS_TTL_MS) return cache.installations.byAccount;
  const res = await getWithRetry(config, token, '/installations');
  if (!res.ok) {
    console.error('[management] installations request failed:', res.status);
    return null;
  }
  const items = ((await res.json()) as { items?: unknown } | null)?.items;
  const byAccount = new Map<string, string>();
  if (Array.isArray(items)) {
    for (const item of items as Array<{ accountId?: unknown; installationId?: unknown }>) {
      if (typeof item?.accountId === 'string' && typeof item.installationId === 'string') byAccount.set(item.accountId, item.installationId);
    }
  }
  cache.installations = { byAccount, storedAt: now };
  return byAccount;
}

function membersRequest(config: ManagementConfig, token: string, installationId: string): Promise<Response> {
  return getWithRetry(config, token, `/installations/${encodeURIComponent(installationId)}/members`);
}

/**
 * The users with the demo app active on `accountId`: the account's install from the installations
 * route (cached for 5 minutes), then that install's members, read on every call so a role change shows at once.
 * A cached list proves an install exists, never that one doesn't: a miss or a members 404 re-reads the list once. Never throws.
 */
export async function fetchInstallationMembers(config: ManagementConfig, accountId: string, now = Date.now()): Promise<MembersResult> {
  try {
    const token = await accessToken(config, now);
    if (!token) return { status: 'failed' };
    let listIsFresh = !cache.installations || now - cache.installations.storedAt >= INSTALLATIONS_TTL_MS;
    let byAccount = await installationsByAccount(config, token, now);
    if (!byAccount) return { status: 'failed' };
    const reread = async (): Promise<Map<string, string> | null> => {
      cache.installations = null;
      listIsFresh = true;
      return installationsByAccount(config, token, now);
    };
    let installationId = byAccount.get(accountId);
    if (!installationId && !listIsFresh) {
      byAccount = await reread();
      if (!byAccount) return { status: 'failed' };
      installationId = byAccount.get(accountId);
    }
    if (!installationId) return { status: 'not-installed' };
    let res = await membersRequest(config, token, installationId);
    if (res.status === 404 && !listIsFresh) {
      byAccount = await reread();
      if (!byAccount) return { status: 'failed' };
      const current = byAccount.get(accountId);
      if (!current) return { status: 'not-installed' };
      res = await membersRequest(config, token, current);
    }
    if (res.status === 404) {
      cache.installations = null;
      return { status: 'not-installed' };
    }
    if (!res.ok) {
      console.error('[management] members request failed:', res.status);
      return { status: 'failed' };
    }
    const members = parseMembers(((await res.json()) as { items?: unknown } | null)?.items);
    return { status: 'ok', members };
  } catch (error) {
    console.error('[management] members request error:', error instanceof Error ? error.message : 'unknown');
    return { status: 'failed' };
  }
}
