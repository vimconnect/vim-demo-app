'use client';

import { useEffect, useState, type ReactNode } from 'react';
import type { VimSDK } from '@vimconnect/app-sdk';
import { SectionHeader } from '@/components/SectionHeader';
import { Hint } from '@/components/Hint';
import { Notice } from '@/components/Notice';
import { ExternalLink, ShieldCheck } from 'lucide-react';
import { claimLabel, decodeJwtClaims, formatClaim } from '@/lib/jwt-claims';
import { sessionContextRows } from '@/lib/session-context-rows';
import { userinfoRows } from '@/lib/userinfo';
import { Avatar, Button, Card, CopyButton, KeyValue, KeyValueList, TextLink } from '@vim-connect/ui';

type SessionContext = NonNullable<VimSDK['sessionContext']>;

type SessionContextPanelProps = {
  /** Null until the extension hands off the session seed, and on builds that send none. */
  sessionContext: SessionContext | null;
  addLog: (message: string, type: 'info' | 'success' | 'error') => void;
};

type IdTokenState =
  | { status: 'idle' | 'pending' }
  | { status: 'ok'; token: string; claims: Record<string, unknown> | null }
  | { status: 'error'; code: string };

type UserinfoState =
  | { status: 'idle' | 'pending' }
  | { status: 'ok'; info: Record<string, unknown> }
  | { status: 'error'; message: string };

function isHttpUrl(value: string): boolean {
  return /^https?:\/\/\S+$/i.test(value);
}

/** A URL value renders as a link that opens it; `picture` also shows the photo. */
function UserinfoValue({ field, value }: { field: string; value: string }) {
  if (!isHttpUrl(value)) return <>{value}</>;
  return (
    <span className="userinfo-link-value">
      {field === 'picture' && <Avatar src={value} size="sm" label="User picture" />}
      <TextLink href={value} target="_blank" rel="noopener noreferrer" title={value}>
        Open
        <ExternalLink aria-hidden="true" />
      </TextLink>
    </span>
  );
}

function KvRows({ rows }: { rows: { label: string; hint?: string | null; title?: string; value: ReactNode }[] }) {
  return (
    <KeyValueList>
      {rows.map(({ label, hint, title, value }) => (
        <KeyValue
          key={title ?? label}
          label={
            <>
              <Hint text={title}>
                <span>{label}</span>
              </Hint>
              {hint && <span className="kv-hint">{hint}</span>}
            </>
          }
        >
          {value}
        </KeyValue>
      ))}
    </KeyValueList>
  );
}


export function SessionContextPanel({ sessionContext, addLog }: SessionContextPanelProps) {
  const [collapsed, setCollapsed] = useState(true);
  const [idToken, setIdToken] = useState<IdTokenState>({ status: 'idle' });
  const [userinfo, setUserinfo] = useState<UserinfoState>({ status: 'idle' });

  // Resolves only on the token endpoint flow: an app that passed accessToken to
  // initVimSDK(), or whose token endpoint omitted id_token, has none captured
  // and gets ID_TOKEN_UNAVAILABLE.
  async function fetchIdToken(): Promise<string | null> {
    if (!sessionContext || idToken.status === 'pending') return null;
    setIdToken({ status: 'pending' });
    try {
      const { idToken: token } = await sessionContext.getIdToken();
      const claims = decodeJwtClaims(token);
      setIdToken({ status: 'ok', token, claims });
      // Never log the token itself — length is enough to confirm you got one.
      addLog(
        `getIdToken() resolved — ${token.length}-char JWT${claims ? `, ${Object.keys(claims).length} claims` : ''}. Send it to your backend, verify it, then issue your own session.`,
        'success',
      );
      return token;
    } catch (err: unknown) {
      const e = err as { code?: string; message?: string };
      const code = e?.code ?? e?.message ?? String(err);
      setIdToken({ status: 'error', code });
      addLog(`getIdToken() rejected: ${code}`, 'error');
      return null;
    }
  }

  // The demo app's server captured /userinfo when it exchanged the launch code; the ID token proves the launch.
  async function fetchUserinfo(knownToken?: string) {
    if (!sessionContext || userinfo.status === 'pending') return;
    setUserinfo({ status: 'pending' });
    try {
      const token = knownToken ?? (await sessionContext.getIdToken()).idToken;
      const response = await fetch('/api/userinfo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: token }),
      });
      if (!response.ok) throw new Error(response.status === 404 ? 'No /userinfo answer for this launch — relaunch the app' : `HTTP ${response.status}`);
      const info = (await response.json()) as Record<string, unknown>;
      setUserinfo({ status: 'ok', info });
      addLog(`/userinfo returned ${Object.keys(info).length} fields.`, 'success');
    } catch (err: unknown) {
      const message = (err as { code?: string; message?: string })?.code ?? (err as Error)?.message ?? String(err);
      setUserinfo({ status: 'error', message });
      addLog(`/userinfo unavailable: ${message}`, 'error');
    }
  }

  useEffect(() => {
    if (!sessionContext) return;
    void (async () => {
      const token = await fetchIdToken();
      if (token) await fetchUserinfo(token);
    })();
    // Once per session context: a refresh is the button's job.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionContext]);

  const rows = sessionContextRows(sessionContext);

  return (
    <Card as="section" className="section-collapsible">
      <SectionHeader
        title="Account and user info"
        collapsed={collapsed}
        onToggle={() => setCollapsed(!collapsed)}
        docsHref="/docs/app-sdk/authentication/"
        icon={<ShieldCheck size={12} />}
        subtitle="Who is signed in, and where this session runs"
      />
      <div className={`section-content ${collapsed ? 'collapsed' : ''}`}>
        <div className="section-inner">
          {sessionContext ? (
            <>
              <div className="id-token-bar id-token-bar-first">
                <span className="demo-card-label">Session context</span>
              </div>
              <Card className="session-card">
              <KeyValueList className="session-ids">
                {rows.map(({ key, label, value }) => (
                  // `session-id` has no styles: e2e helpers find a row by it.
                  <KeyValue key={key} className="session-id" label={label}>
                    {value}
                  </KeyValue>
                ))}
              </KeyValueList>
              </Card>
            </>
          ) : (
            <div className="empty-state" style={{ margin: 0 }}>
              No session context — older extension builds send none.
            </div>
          )}
          <div className="id-token-bar">
            <span className="demo-card-label">{idToken.status === 'ok' && idToken.claims ? 'ID token claims' : 'ID token'}</span>
            <div className="id-token-actions">
              {idToken.status === 'ok' && (
                <CopyButton value={idToken.token} label="token" />
              )}
              <Hint text="Resolves only on the token endpoint flow">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => fetchIdToken()}
                  disabled={!sessionContext || idToken.status === 'pending'}
                >
                  {idToken.status === 'pending' ? 'Fetching…' : 'Refresh ID Token'}
                </Button>
              </Hint>
            </div>
          </div>
          {idToken.status === 'error' && (
            <Notice tone="error">
              getIdToken() rejected: {idToken.code}
            </Notice>
          )}
          {idToken.status === 'ok' &&
            (idToken.claims ? (
              <div className="session-panel">
                <KvRows
                  rows={Object.entries(idToken.claims).map(([name, value]) => {
                    const { short, meaning } = claimLabel(name);
                    return { label: short, hint: meaning, title: name, value: formatClaim(name, value) };
                  })}
                />
              </div>
            ) : (
              <p className="empty-state" style={{ margin: 0 }}>
                The token isn&apos;t a JWT, so it has no claims to show.
              </p>
            ))}
          <div className="id-token-bar">
            <span className="demo-card-label">User info</span>
            <div className="id-token-actions">
              <Hint text="Returned by /app-auth/userinfo for the scopes this app asked for">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => fetchUserinfo()}
                  disabled={!sessionContext || userinfo.status === 'pending'}
                >
                  {userinfo.status === 'pending' ? 'Fetching…' : 'Refresh user info'}
                </Button>
              </Hint>
            </div>
          </div>
          {userinfo.status === 'error' && <Notice tone="error">User info unavailable: {userinfo.message}</Notice>}
          {userinfo.status === 'ok' && (
            <div className="session-panel">
              <KvRows
                rows={userinfoRows(userinfo.info).map(({ key, label, scope, value }) => ({
                  label,
                  hint: scope ? `scope: ${scope}` : null,
                  title: key,
                  value: <UserinfoValue field={key} value={value} />,
                }))}
              />
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
