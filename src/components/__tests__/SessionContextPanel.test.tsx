import '@testing-library/jest-dom/vitest';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { SessionContextPanel } from '../SessionContextPanel';

/** Spies on the clipboard the shared CopyButton writes to. Call after `userEvent.setup()`, which installs its own. */
const spyClipboard = () => vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined);

/** Matches the live shape: five data fields plus getIdToken(). */
function sessionContext(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    userId: 'f3e819c5-3736-4820-a221-073559ca576d',
    account: { id: 'ab2c8289-0234-403e-8672-6aa2128bf073', name: 'Yaniv dev 7' },
    ehrType: 'sandbox_ehr_next',
    sessionId: '68c27eef-68c7-4aa5-88b5-dcb0e1502829',
    deviceId: '405a9e0b-0cfe-43b6-bf54-869e490da206',
    getIdToken: vi.fn().mockResolvedValue({ idToken: 'x'.repeat(1217) }),
    ...overrides,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const renderPanel = (ctx: any, addLog = vi.fn()) => {
  render(<SessionContextPanel sessionContext={ctx} addLog={addLog} />);
  return addLog;
};

const getIdTokenButton = () =>
  screen.getByRole('button', { name: /fetching|refresh id token/i });

describe('SessionContextPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows each field once, as a row, with no header repeating the account and EHR', () => {
    renderPanel(sessionContext());
    expect(screen.getAllByText('Yaniv dev 7')).toHaveLength(1);
    expect(screen.getAllByText('sandbox_ehr_next')).toHaveLength(1);
  });

  it('shows a field a newer SDK adds, such as ehrUsername, without a code change', () => {
    renderPanel(sessionContext({ ehrUsername: 'dr.smith' }));
    expect(screen.getByText('EHR username')).toBeInTheDocument();
    expect(screen.getByText('dr.smith')).toBeInTheDocument();
    expect(document.querySelectorAll('.session-id')).toHaveLength(7);
  });

  it('renders all six fields, with the account name and id on their own rows', () => {
    const ctx = sessionContext();
    renderPanel(ctx);

    for (const label of ['User ID', 'Account name', 'Account ID', 'EHR', 'Session ID', 'Device ID']) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
    expect(screen.getByText(ctx.userId)).toBeInTheDocument();
    expect(screen.getByText('Yaniv dev 7')).toBeInTheDocument();
    expect(screen.getByText(ctx.account.id)).toBeInTheDocument();
    expect(screen.getByText(ctx.sessionId)).toBeInTheDocument();
    expect(screen.getByText(ctx.deviceId)).toBeInTheDocument();
  });

  it('shows values as plain text with nothing to click', () => {
    renderPanel(sessionContext());
    expect(screen.queryByTitle(/^Copy /)).not.toBeInTheDocument();
    expect(
      screen
        .getAllByRole('button')
        .filter((b) => !b.classList.contains('info-tip') && !/^(Expand|Collapse) /.test(b.getAttribute('aria-label') ?? '')),
    ).toHaveLength(2);
  });

  describe('with no session context', () => {
    it('shows the empty state and names the cause', () => {
      renderPanel(null);
      expect(screen.getByText(/No session context/)).toHaveTextContent(
        /older\s+extension builds send none/,
      );
    });

    it('disables Refresh ID Token', () => {
      renderPanel(null);
      expect(getIdTokenButton()).toBeDisabled();
    });
  });

  describe('user info', () => {
    const b64url = (value: unknown) =>
      btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const jwt = `${b64url({ alg: 'RS256' })}.${b64url({ sub: 'user-1' })}.signature`;
    const ctxWithJwt = () => sessionContext({ getIdToken: vi.fn().mockResolvedValue({ idToken: jwt }) });

    afterEach(() => vi.unstubAllGlobals());

    it('loads on its own and shows each field, with the scope that gates it', async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ sub: 'user-1', system_username: 'dr.smith', clinical_roles: [{ key: 'nurse', label: 'Nurse', type: 'standard' }], npi: null }),
      });
      vi.stubGlobal('fetch', fetchMock);
      renderPanel(ctxWithJwt());

      expect(await screen.findByText('dr.smith')).toBeInTheDocument();
      expect(screen.getByText('Nurse')).toBeInTheDocument();
      expect(screen.getByText('Not set')).toBeInTheDocument();
      expect(screen.getByText('scope: system_identity')).toBeInTheDocument();
      expect(screen.getByText('scope: clinical_roles')).toBeInTheDocument();
      expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ idToken: jwt });
    });

    it('shows the picture as a photo and an Open link, never the raw URL', async () => {
      const picture = 'https://lh3.googleusercontent.com/a-/very-long-avatar-path=s96-c';
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ sub: 'user-1', picture }) }));
      renderPanel(ctxWithJwt());

      const link = await screen.findByRole('link', { name: 'Open' });
      expect(link).toHaveAttribute('href', picture);
      expect(link).toHaveAttribute('target', '_blank');
      expect(screen.getByRole('img', { name: 'User picture' }).querySelector('img')).toHaveAttribute('src', picture);
      expect(screen.queryByText(picture)).not.toBeInTheDocument();
    });

    it('shows Not set, with no photo or link, when there is no picture', async () => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ sub: 'user-1', picture: null }) }));
      renderPanel(ctxWithJwt());

      expect(await screen.findByText('Not set')).toBeInTheDocument();
      expect(screen.queryByRole('link', { name: 'Open' })).not.toBeInTheDocument();
      expect(screen.queryByRole('img', { name: 'User picture' })).not.toBeInTheDocument();
    });

    it('says so when the server has no answer for the launch', async () => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 404, json: async () => ({}) }));
      renderPanel(ctxWithJwt());
      expect(await screen.findByText(/No \/userinfo answer for this launch/)).toBeInTheDocument();
    });

    it('refreshes on Refresh user info', async () => {
      const user = userEvent.setup();
      const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ sub: 'info-user' }) });
      vi.stubGlobal('fetch', fetchMock);
      renderPanel(ctxWithJwt());
      await screen.findByText('info-user');

      await user.click(screen.getByRole('button', { name: 'Refresh user info' }));
      await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    });

    it('is disabled with no session context', () => {
      renderPanel(null);
      expect(screen.getByRole('button', { name: 'Refresh user info' })).toBeDisabled();
    });
  });

  describe('ID token', () => {
    const b64url = (value: unknown) =>
      btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const jwt = `${b64url({ alg: 'RS256' })}.${b64url({ sub: 'user-1', aud: 'demo', exp: 0 })}.signature`;

    beforeEach(() => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 404, json: async () => ({}) }));
    });
    afterEach(() => vi.unstubAllGlobals());

    it('loads on its own, shows the decoded claims and logs the length, never the token', async () => {
      const writeText = spyClipboard();
      const ctx = sessionContext({ getIdToken: vi.fn().mockResolvedValue({ idToken: jwt }) });
      const addLog = renderPanel(ctx);

      await waitFor(() => expect(screen.getByText('ID token claims')).toBeInTheDocument());
      expect(screen.getByText('sub')).toBeInTheDocument();
      expect(screen.getByText('user-1')).toBeInTheDocument();
      expect(screen.getByText('demo')).toBeInTheDocument();
      expect(screen.getByText(`0 (${new Date(0).toLocaleString()})`)).toBeInTheDocument();
      const [message, level] = addLog.mock.calls[0];
      expect(level).toBe('success');
      expect(message).toContain(`${jwt.length}-char JWT, 3 claims`);
      expect(message).not.toContain(jwt);
      expect(writeText).not.toHaveBeenCalled();
    });

    it('copies the raw token only from Copy token', async () => {
      const user = userEvent.setup();
      const writeText = spyClipboard();
      renderPanel(sessionContext({ getIdToken: vi.fn().mockResolvedValue({ idToken: jwt }) }));

      await user.click(await screen.findByRole('button', { name: 'Copy token' }));

      expect(writeText).toHaveBeenCalledWith(jwt);
      await waitFor(() => expect(screen.getByRole('button', { name: 'token copied' })).toBeInTheDocument());
    });

    it('says a non-JWT token has no claims', async () => {
      renderPanel(sessionContext());
      await waitFor(() => expect(screen.getByText(/isn.t a JWT/)).toBeInTheDocument());
    });

    it('shows and logs the SDK error code on rejection', async () => {
      const ctx = sessionContext({ getIdToken: vi.fn().mockRejectedValue({ code: 'ID_TOKEN_UNAVAILABLE' }) });
      const addLog = renderPanel(ctx);

      await waitFor(() => expect(screen.getByText(/rejected: ID_TOKEN_UNAVAILABLE/)).toBeInTheDocument());
      expect(addLog.mock.calls[0][0]).toContain('ID_TOKEN_UNAVAILABLE');
      expect(addLog.mock.calls[0][1]).toBe('error');
      expect(screen.queryByText('ID token claims')).not.toBeInTheDocument();
    });

    it('fetches once on load and again only on Refresh ID Token', async () => {
      const user = userEvent.setup();
      const getIdToken = vi.fn().mockResolvedValue({ idToken: jwt });
      renderPanel(sessionContext({ getIdToken }));
      await waitFor(() => expect(getIdTokenButton()).toHaveTextContent('Refresh ID Token'));
      expect(getIdToken).toHaveBeenCalledTimes(1);

      await user.click(getIdTokenButton());
      await waitFor(() => expect(getIdToken).toHaveBeenCalledTimes(2));
    });
  });
});
