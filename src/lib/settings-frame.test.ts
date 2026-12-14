import { describe, expect, it } from 'vitest';
import { CONSOLE_ORIGINS, SETTINGS_COLOR_SCHEME_MESSAGE, consoleColorScheme } from './settings-frame';

const parent = {} as Window;
const CONSOLE = 'https://console.getvim.ai';

function message(data: unknown, { origin = CONSOLE, source = parent as Window | null } = {}) {
  return new MessageEvent('message', { data, origin, source: source as MessageEventSource | null });
}

describe('consoleColorScheme', () => {
  const origins = CONSOLE_ORIGINS.production;

  it('takes the scheme from the framing Console', () => {
    expect(consoleColorScheme(message({ type: SETTINGS_COLOR_SCHEME_MESSAGE, colorScheme: 'dark' }), parent, origins)).toBe('dark');
    expect(consoleColorScheme(message({ type: SETTINGS_COLOR_SCHEME_MESSAGE, colorScheme: 'light' }), parent, origins)).toBe('light');
  });

  it('ignores a page that frames this one from an origin that is not a Console', () => {
    expect(consoleColorScheme(message({ type: SETTINGS_COLOR_SCHEME_MESSAGE, colorScheme: 'dark' }, { origin: 'https://evil.example.com' }), parent, origins)).toBeNull();
  });

  it('ignores the staging Console in production', () => {
    expect(consoleColorScheme(message({ type: SETTINGS_COLOR_SCHEME_MESSAGE, colorScheme: 'dark' }, { origin: 'https://console.stage.getvim.ai' }), parent, origins)).toBeNull();
  });

  it('ignores a sender that is not the parent window', () => {
    expect(consoleColorScheme(message({ type: SETTINGS_COLOR_SCHEME_MESSAGE, colorScheme: 'dark' }, { source: null }), parent, origins)).toBeNull();
  });

  it('ignores another message type and an unknown scheme', () => {
    expect(consoleColorScheme(message({ type: 'vim-settings-ready', colorScheme: 'dark' }), parent, origins)).toBeNull();
    expect(consoleColorScheme(message({ type: SETTINGS_COLOR_SCHEME_MESSAGE, colorScheme: 'contrast' }), parent, origins)).toBeNull();
    expect(consoleColorScheme(message(null), parent, origins)).toBeNull();
  });

  it("lists only that environment's Console when deployed", () => {
    expect(CONSOLE_ORIGINS.production).toEqual(['https://console.getvim.ai']);
    expect(CONSOLE_ORIGINS.staging).toEqual(['https://console.stage.getvim.ai']);
  });
});
