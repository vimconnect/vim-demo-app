import { Badge } from '@vim-connect/ui';

/** What a disabled write says while the account's Read only setting is on. */
export const READ_ONLY_HINT = 'Read only: your clinic turned off actions for this app';

export function ReadOnlyBadge() {
  return <div style={{ marginBottom: 8 }}><Badge variant="warning" dot>Read only</Badge></div>;
}
