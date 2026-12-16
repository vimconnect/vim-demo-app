import React from 'react';
export interface TopBarProps extends React.HTMLAttributes<HTMLElement> {
    /** Right-aligned controls: the account menu, a few icon buttons. */
    actions?: React.ReactNode;
    /**
     * The account switcher (a field), first in the bar in its own zone: from the bar's left edge to a
     * full-height hairline. Its slot is 220px and shrinks to 120px on a narrow bar. Pass it only when the
     * person can switch accounts.
     */
    accountSwitcher?: React.ReactNode;
}
/**
 * Top bar (DS → App shell): the bar above the content column. `--color-bg-primary` with a
 * `--color-border-light` hairline below, `--space-xl` side padding, children from the left (search,
 * a title) and `actions` at the right. It fills its slot's height (`AppShell` gives it 64px) and is a
 * size container named `topbar`, so what's in it can drop detail as the bar narrows: an Account Menu chip
 * hides its muted detail under 680px of bar and its text under 520px, leaving avatar and chevron.
 * `accountSwitcher` goes first, in its own zone up to a full-height `--color-border-light` hairline
 * (DS → App shell, top bar layout). While its `AppShell` shows the side nav as a drawer, a menu
 * button that opens it comes first, and the bar's side padding is `--space-md`.
 *
 * Hooks: `data-ui="top-bar"`, `top-bar-menu`, `top-bar-account`, `top-bar-account-slot`, `top-bar-actions`.
 */
export declare function TopBar({ actions, accountSwitcher, className, children, ...rest }: TopBarProps): React.JSX.Element;
