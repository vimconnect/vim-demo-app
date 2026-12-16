'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useContext, useLayoutEffect } from 'react';
import { Menu } from 'lucide-react';
import { AppShellNavDrawerContext, AppShellNavDrawerOpenerContext } from './AppShell.js';
import { cn } from './cn.js';
import { IconButton } from './IconButton.js';
/**
 * The bar's account chip (an Account Menu) gives up its detail, then its text, as the bar narrows, so
 * no product has to carry the rule. Container queries on the `topbar` container below.
 */
const TOP_BAR_CSS = `
@container topbar (max-width: 679px) {
  [data-ui='top-bar'] [data-ui='account-menu'] [data-ui='account-menu-detail'] { display: none; }
}
@container topbar (max-width: 519px) {
  [data-ui='top-bar'] [data-ui='account-menu'] [data-ui='account-menu-info'] { display: none; }
}
`;
// The zone cancels the bar's --space-xl left padding so it starts at the bar's edge, and never shrinks
// below its padding + the slot's floor + the hairline, so the field can't run past the hairline.
const ACCOUNT_ZONE = [
    '[--top-bar-account-min:120px] flex flex-[0_1_auto] items-center self-stretch',
    'min-w-[calc(var(--space-xl)+var(--top-bar-account-min)+var(--space-lg)+1px)]',
    'ml-[calc(-1*var(--space-xl))] pl-[var(--space-xl)] pr-[var(--space-lg)]',
    'border-0 border-r border-solid [border-color:var(--color-border-light)]',
].join(' ');
// After the drawer's menu button the zone starts at the bar's gap, not its edge.
const ACCOUNT_ZONE_AFTER_MENU = 'ml-0 min-w-[calc(var(--top-bar-account-min)+var(--space-lg)+1px)] pl-0';
const ACCOUNT_SLOT = 'w-[220px] min-w-[var(--top-bar-account-min)] shrink';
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
export function TopBar({ actions, accountSwitcher, className, children, ...rest }) {
    const drawer = useContext(AppShellNavDrawerContext);
    const registerOpener = useContext(AppShellNavDrawerOpenerContext);
    useLayoutEffect(() => registerOpener?.(), [registerOpener]);
    return (_jsxs(_Fragment, { children: [_jsxs("header", { ...rest, "data-ui": "top-bar", className: cn('flex h-full items-center gap-[var(--space-lg)] px-[var(--space-xl)] [container:topbar/inline-size]', '[background:var(--color-bg-primary)] border-0 border-b border-solid [border-color:var(--color-border-light)]', '[font-family:var(--font-sans)]', drawer && 'gap-[var(--space-md)] px-[var(--space-md)]', className), children: [drawer && (_jsx(IconButton, { "data-ui": "top-bar-menu", label: "Menu", ariaLabel: "Open navigation", "aria-expanded": drawer.open, icon: _jsx(Menu, { "aria-hidden": "true" }), onClick: () => drawer.setOpen(!drawer.open), className: "shrink-0" })), accountSwitcher && (_jsx("div", { "data-ui": "top-bar-account", className: cn(ACCOUNT_ZONE, drawer && ACCOUNT_ZONE_AFTER_MENU), children: _jsx("div", { "data-ui": "top-bar-account-slot", className: ACCOUNT_SLOT, children: accountSwitcher }) })), children, actions && (_jsx("div", { "data-ui": "top-bar-actions", className: "ml-auto flex shrink-0 items-center gap-[var(--space-xs)]", children: actions }))] }), _jsx("style", { href: "vc-top-bar-narrow", precedence: "default", children: TOP_BAR_CSS })] }));
}
