'use client';

import { useEffect, useRef, useState } from 'react';
import { Card, CardHeader, RadioGroup, SaveStatusIndicator } from '@vim-connect/ui';
import { Notice } from '@/components/Notice';
import { AccessRules, type MembersState } from '@/components/AccessRules';
import { SettingsPreview } from '@/components/SettingsPreview';
import { HEX_COLOR, parseAccountSettings, type AccountAccess, type AccountSettings, type RoleAccessRules, type UserAccessRules } from '@/lib/account-settings';
import { combinedSaveStatus, withRule } from '@/lib/access-rules-view';
import { parseMembersResponse } from '@/lib/installation-members';
import type { SettingsSession } from '@/lib/settings-token';
import { applyColorScheme } from '@/lib/color-scheme';
import { getConfig } from '@/lib/client-config';
import { CONSOLE_ORIGINS, consoleColorScheme } from '@/lib/settings-frame';
import { useAutosave } from '@/lib/use-autosave';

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
    if (document.referrer) return new URL(document.referrer).origin;
    return window.location.ancestorOrigins?.[0] ?? null;
  } catch {
    return null;
  }
}

type SettingKey = 'brandColor' | 'access' | 'roleAccess' | 'userAccess';

const TYPING_DELAY_MS = 800;
/** The color picker fires on every step of a drag. */
const PICKER_DELAY_MS = 300;

const PRESET_COLORS: Array<[hex: string, name: string]> = [
  ['#2ba8e0', 'Vim cyan'],
  ['#0e7490', 'Teal'],
  ['#6366f1', 'Indigo'],
  ['#d56767', 'Coral'],
  ['#f59e0b', 'Amber'],
  ['#16a34a', 'Green'],
  ['#111827', 'Ink'],
];

const ACCESS_OPTIONS: Array<{ value: AccountAccess; label: string; description: string }> = [
  { value: 'read-only', label: 'Read only', description: 'Users can view data. Actions are turned off.' },
  { value: 'all', label: 'All access', description: 'Users can view data and use every action.' },
];

type PageState =
  | { status: 'checking' }
  | { status: 'no-token' }
  | { status: 'rejected'; reason: string }
  | { status: 'verified'; session: SettingsSession; sessionToken: string; saved: AccountSettings };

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
      return { status: 'verified', session: body.session, sessionToken: body.sessionToken, saved: body.settings };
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
  const [draft, setDraft] = useState<AccountSettings | null>(null);
  const [colorText, setColorText] = useState('');
  const sessionToken = useRef<string | null>(null);

  async function put<K extends SettingKey>(key: K, value: AccountSettings[K], keepalive: boolean) {
    const res = await fetch('/api/settings/account', {
      method: 'PUT',
      keepalive,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sessionToken.current}` },
      body: JSON.stringify({ [key]: value }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    if (keepalive) return;
    const saved = parseAccountSettings(await res.json());
    if (!saved) throw new Error('Unexpected response');
    // Only this key: responses for different settings can arrive in any order.
    setState((current) => (current.status === 'verified' ? { ...current, saved: { ...current.saved, [key]: saved[key] } } : current));
  }

  const colorSave = useAutosave<string>((value, { keepalive }) => put('brandColor', value, keepalive));
  const accessSave = useAutosave<AccountAccess>((value, { keepalive }) => put('access', value, keepalive));
  const roleSave = useAutosave<RoleAccessRules>((value, { keepalive }) => put('roleAccess', value, keepalive));
  const userSave = useAutosave<UserAccessRules>((value, { keepalive }) => put('userAccess', value, keepalive));
  const permissionsStatus = combinedSaveStatus([accessSave.status, roleSave.status, userSave.status]);
  const [members, setMembers] = useState<MembersState>({ status: 'loading' });

  function retryPermissions() {
    accessSave.retry();
    roleSave.retry();
    userSave.retry();
  }

  function setRoleRule(ruleKey: string, value: string) {
    if (!draft) return;
    const roleAccess = withRule(draft.roleAccess, ruleKey, value);
    setDraft({ ...draft, roleAccess });
    roleSave.schedule(roleAccess);
  }

  function setUserRule(userId: string, value: string) {
    if (!draft) return;
    const userAccess = withRule(draft.userAccess, userId, value);
    setDraft({ ...draft, userAccess });
    userSave.schedule(userAccess);
  }

  function typeColor(text: string) {
    const value = text.startsWith('#') ? text : `#${text}`;
    setColorText(value);
    if (!draft) return;
    if (HEX_COLOR.test(value)) {
      const brandColor = value.toLowerCase();
      setDraft({ ...draft, brandColor });
      colorSave.schedule(brandColor, TYPING_DELAY_MS);
    } else {
      colorSave.cancel();
    }
  }

  function pickColor(hex: string, delayMs = 0) {
    if (!draft) return;
    setColorText(hex);
    setDraft({ ...draft, brandColor: hex });
    colorSave.schedule(hex, delayMs);
  }

  function pickAccess(access: AccountAccess) {
    if (!draft) return;
    setDraft({ ...draft, access });
    accessSave.schedule(access);
  }

  // The page sits on the Console's card: a plain page colour, in the Console's theme. The first
  // paint takes it from the URL (vim_color_scheme); a later switch arrives as a message.
  useEffect(() => {
    document.body.classList.add('settings-page');
    const consoleOrigins = CONSOLE_ORIGINS[getConfig().env];
    const onMessage = (event: MessageEvent) => {
      const scheme = consoleColorScheme(event, window.parent, consoleOrigins);
      if (scheme) applyColorScheme(scheme);
    };
    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('message', onMessage);
      document.body.classList.remove('settings-page');
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    verifyOnce().then((next) => {
      if (!mounted) return;
      setState(next);
      if (next.status === 'verified') {
        sessionToken.current = next.sessionToken;
        fetch('/api/settings/members', { headers: { Authorization: `Bearer ${next.sessionToken}` } })
          .then(async (res) => {
            if (!mounted) return;
            if (!res.ok) return setMembers({ status: 'unavailable' });
            setMembers({ status: 'ok', ...parseMembersResponse(await res.json()) });
          })
          .catch(() => { if (mounted) setMembers({ status: 'unavailable' }); });
        setDraft(next.saved);
        setColorText(next.saved.brandColor);
      }
    });
    return () => { mounted = false; };
  }, []);

  return (
    <main style={{ padding: 'var(--space-md, 16px)' }}>
      {state.status === 'checking' && <Notice>Checking your access…</Notice>}
      {state.status === 'no-token' && <Notice tone="error">Open this page from the app&apos;s Settings in the Vim Console.</Notice>}
      {state.status === 'rejected' && <Notice tone="error">Access check failed: {state.reason}</Notice>}
      {state.status === 'verified' && draft && (
        <div className="settings-layout">
          <div className="settings-stack">
          <Card className="settings-card">
            <CardHeader
              title="Brand color"
              hint="The color your clinic's users see across the demo app in your EHR."
              actions={<SaveStatusIndicator status={colorSave.status} onRetry={colorSave.retry} />}
            />
            <div className="settings-card-body">
            <div className="settings-hexrow">
              <input type="color" aria-label="Pick a color" value={draft.brandColor} onChange={(e) => pickColor(e.target.value, PICKER_DELAY_MS)} />
              <input
                className="settings-hex"
                aria-label="Brand color hex"
                aria-invalid={!HEX_COLOR.test(colorText)}
                maxLength={7}
                spellCheck={false}
                value={colorText}
                onChange={(e) => typeColor(e.target.value.trim())}
              />
            </div>
            {!HEX_COLOR.test(colorText) && <p className="settings-error" role="alert">Enter a 6-digit hex colour, like #2ba8e0.</p>}
            <div className="settings-chips">
              {PRESET_COLORS.map(([hex, name]) => (
                <button key={hex} type="button" title={name} aria-label={`Use ${name} (${hex})`} style={{ background: hex }} onClick={() => pickColor(hex)} />
              ))}
            </div>
            </div>
          </Card>
          <Card className="settings-card">
            <CardHeader
              title="User permissions"
              hint="What your users can do in the demo app."
              actions={<SaveStatusIndicator status={permissionsStatus} onRetry={retryPermissions} />}
            />
            <div className="settings-card-body">
            <p className="settings-subhead">Default for everyone</p>
            <RadioGroup
              variant="card"
              aria-label="Default for everyone"
              options={ACCESS_OPTIONS}
              value={draft.access}
              onChange={pickAccess}
              columns="1fr"
            />
            <AccessRules settings={draft} members={members} onRoleRule={setRoleRule}
              onUserRule={setUserRule}
              roleSave={{ status: roleSave.status, onRetry: roleSave.retry }}
              userSave={{ status: userSave.status, onRetry: userSave.retry }}
            />
            </div>
          </Card>
          </div>
          <SettingsPreview settings={state.saved} />
        </div>
      )}
    </main>
  );
}
