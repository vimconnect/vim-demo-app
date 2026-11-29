import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { cn } from './cn.js';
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
/**
 * Top bar (DS → App shell): the bar above the content column. `--color-bg-primary` with a
 * `--color-border-light` hairline below, `--space-xl` side padding, children from the left (search,
 * a title) and `actions` at the right. It fills its slot's height (`AppShell` gives it 64px) and is a
 * size container named `topbar`, so what's in it can drop detail as the bar narrows: an Account Menu chip
 * hides its muted detail under 680px of bar and its text under 520px, leaving avatar and chevron.
 *
 * Hooks: `data-ui="top-bar"`, `top-bar-actions`.
 */
export function TopBar({ actions, className, children, ...rest }) {
    return (_jsxs(_Fragment, { children: [_jsxs("header", { ...rest, "data-ui": "top-bar", className: cn('flex h-full items-center gap-[var(--space-lg)] px-[var(--space-xl)] [container:topbar/inline-size]', '[background:var(--color-bg-primary)] border-0 border-b border-solid [border-color:var(--color-border-light)]', '[font-family:var(--font-sans)]', className), children: [children, actions && (_jsx("div", { "data-ui": "top-bar-actions", className: "ml-auto flex shrink-0 items-center gap-[var(--space-xs)]", children: actions }))] }), _jsx("style", { href: "vc-top-bar-narrow", precedence: "default", children: TOP_BAR_CSS })] }));
}
