import type { ClientConfig } from './client-config';
import { parseColorScheme, type ColorScheme } from './color-scheme';

/** Must match the Console's `SETTINGS_COLOR_SCHEME_MESSAGE`: the Console's theme changed while this page is open. */
export const SETTINGS_COLOR_SCHEME_MESSAGE = 'vim-settings-color-scheme';

/** The Console origins in the app-settings guide; a local Console only in local development. */
export const CONSOLE_ORIGINS: Record<ClientConfig['env'], readonly string[]> = {
  production: ['https://console.getvim.ai'],
  staging: ['https://console.stage.getvim.ai'],
  local: ['http://localhost:3001', 'https://console.stage.getvim.ai'],
};

/**
 * The scheme in a theme message from the Console that frames this page, or null for anything
 * else: another sender, an origin that is not a Console, another message or an unknown scheme.
 */
export function consoleColorScheme(event: MessageEvent, parent: Window, consoleOrigins: readonly string[]): ColorScheme | null {
  if (event.source !== parent || !consoleOrigins.includes(event.origin)) return null;
  const data = event.data as { type?: unknown; colorScheme?: unknown } | null;
  if (data?.type !== SETTINGS_COLOR_SCHEME_MESSAGE) return null;
  return parseColorScheme(typeof data.colorScheme === 'string' ? data.colorScheme : null);
}
