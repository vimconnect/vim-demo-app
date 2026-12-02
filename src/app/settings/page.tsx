'use client';

import { useEffect, useState } from 'react';
import { Notice } from '@/components/Notice';
import type { SettingsSession } from '@/lib/settings-token';

/** Must match the Console's `SETTINGS_READY_MESSAGE` and `SETTINGS_ERROR_MESSAGE`. */
const SETTINGS_READY_MESSAGE = 'vim-settings-ready';
const SETTINGS_ERROR_MESSAGE = 'vim-settings-error';

/** Tells the Console how the check ended; only the Console that framed this page hears it. */
function tellConsole(message: { type: string; reason?: string }) {
  const origin = parentOrigin();
  if (origin && window.parent !== window) window.parent.postMessage(message, origin);
}

/** Reads `id_token` from the fragment, then drops the fragment so the token doesn't stay in the URL or history. */
function takeIdTokenFromFragment(): string | null {
  const token = new URLSearchParams(window.location.hash.slice(1)).get('id_token');
  if (token) window.history.replaceState(null, '', window.location.pathname + window.location.search);
  return token;
}

/** The Console that framed this page; the ready message goes only there. */
function parentOrigin(): string | null {
  try {
    return document.referrer ? new URL(document.referrer).origin : null;
  } catch {
    return null;
  }
}

type PageState =
  | { status: 'checking' }
  | { status: 'no-token' }
  | { status: 'rejected'; reason: string }
  | { status: 'verified'; session: SettingsSession };

/** One check per page load: the token is single-use, and a re-run of the effect must reuse this result. */
let verification: Promise<PageState> | null = null;

function verifyOnce(): Promise<PageState> {
  verification ??= (async (): Promise<PageState> => {
    const idToken = takeIdTokenFromFragment();
    if (!idToken) return { status: 'no-token' };
    try {
      const res = await fetch('/api/settings/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      });
      const body = await res.json();
      if (!res.ok) {
        tellConsole({ type: SETTINGS_ERROR_MESSAGE, reason: 'token_rejected' });
        return { status: 'rejected', reason: body.error ?? `HTTP ${res.status}` };
      }
      tellConsole({ type: SETTINGS_READY_MESSAGE });
      return { status: 'verified', session: body as SettingsSession };
    } catch {
      tellConsole({ type: SETTINGS_ERROR_MESSAGE, reason: 'server_unreachable' });
      return { status: 'rejected', reason: 'Could not reach the server' };
    }
  })();
  return verification;
}


/**
 * The demo app's settings page, shown inside the Vim Console. It sends the id
 * token to its own backend to verify, and tells the Console it is ready once
 * that passes, or that it failed, so the Console shows its error at once.
 */
export default function SettingsPage() {
  const [state, setState] = useState<PageState>({ status: 'checking' });

  useEffect(() => {
    let mounted = true;
    verifyOnce().then((next) => { if (mounted) setState(next); });
    return () => { mounted = false; };
  }, []);

  return (
    <main style={{ padding: 'var(--space-lg, 24px)' }}>
      <h1>Demo app settings</h1>
      {state.status === 'checking' && <Notice>Checking your access…</Notice>}
      {state.status === 'no-token' && <Notice tone="error">Open this page from the app&apos;s Settings in the Vim Console.</Notice>}
      {state.status === 'rejected' && <Notice tone="error">Access check failed: {state.reason}</Notice>}
      {state.status === 'verified' && (
        <Notice>
          Verified. Account {state.session.accountId}, user {state.session.userId}
          {state.session.surface ? `, opened from ${state.session.surface}` : ''}.
        </Notice>
      )}
    </main>
  );
}
