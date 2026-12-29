import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { cn } from './cn.js';
import { cardVariants } from './Card.js';
/** The surface is `Card`'s; this adds only the tile's own layout and padding. */
const CARD = cn(cardVariants({ hover: 'shadow' }), 
// Small screens: icon tile above the label/value; from `sm` up beside them, starting at the label.
'flex flex-1 min-w-[180px] flex-col items-start sm:flex-row gap-[var(--space-md)] p-[var(--space-lg)]');
/** The `<button>` form: no native chrome, left-aligned. */
const BUTTON = [
    'm-0 text-left cursor-pointer',
    'focus-visible:outline-none focus-visible:[box-shadow:var(--shadow-focus)]',
].join(' ');
const PRESSED = '[border-color:var(--color-cyan)] [box-shadow:0_0_0_3px_var(--color-cyan-15)] hover:[box-shadow:0_0_0_3px_var(--color-cyan-15)]';
/** From `sm` up the 4px drop puts the tile's top edge level with the label's capitals. */
const ICON_TILE = 'flex shrink-0 items-center justify-center size-[36px] rounded-[10px] border border-solid sm:mt-[var(--space-xs)]';
/** Tile fill (15%), border (30%) and glyph per tone; `info` keeps the original cyan tile. */
const TILE_TONE = {
    info: '[background:color-mix(in_srgb,var(--color-cyan)_15%,transparent)] [border-color:var(--color-cyan-30)] [color:var(--color-cyan)]',
    success: '[background:color-mix(in_srgb,var(--color-success)_15%,transparent)] [border-color:color-mix(in_srgb,var(--color-success)_30%,transparent)] [color:var(--color-success-text,var(--color-success-dark))]',
    warning: '[background:color-mix(in_srgb,var(--color-warning)_15%,transparent)] [border-color:color-mix(in_srgb,var(--color-warning)_30%,transparent)] [color:var(--color-warning-text,var(--color-warning-text-strong))]',
    error: '[background:color-mix(in_srgb,var(--color-error)_15%,transparent)] [border-color:color-mix(in_srgb,var(--color-error)_30%,transparent)] [color:var(--color-error-text,var(--color-error))]',
    neutral: '[background:var(--glass-bg-subtle)] [border-color:var(--color-border-light)] [color:var(--color-text-muted)]',
};
/** Value text per tone: the same label tokens the shared Badge reads (neutral = secondary text, like the neutral Badge). */
const VALUE_TONE = {
    info: '[color:var(--color-cyan-text)]',
    success: '[color:var(--color-success-text,var(--color-success-dark))]',
    warning: '[color:var(--color-warning-text,var(--color-warning-text-strong))]',
    error: '[color:var(--color-error-text,var(--color-error))]',
    neutral: '[color:var(--color-text-secondary)]',
};
const LABEL = [
    'm-0 uppercase tracking-[0.04em]',
    'text-[length:var(--text-link)] [font-weight:var(--font-semibold)] [color:var(--color-text-muted)]',
].join(' ');
/** Detail lines inside `value` keep the normal line height; `:where` lets a child's own `leading-*` win. */
const VALUE = 'm-0 text-[length:var(--text-3xl)] leading-[1.2] [:where(&>*)]:leading-[1.5] [font-weight:var(--font-bold)]';
export function StatCard({ icon: Icon, label, value, tone = 'info', valueTone, onClick, pressed = false, className, }) {
    const body = (_jsxs(_Fragment, { children: [Icon ? (_jsx("span", { className: cn(ICON_TILE, TILE_TONE[tone]), "aria-hidden": "true", children: _jsx(Icon, { className: "size-[16px]" }) })) : null, _jsxs("span", { className: "min-w-0 block", children: [_jsx("span", { className: cn(LABEL, 'block'), children: label }), _jsx("span", { className: cn(VALUE, 'block', valueTone ? VALUE_TONE[valueTone] : '[color:var(--color-text-primary)]'), children: value })] })] }));
    if (onClick) {
        return (_jsx("button", { type: "button", "data-ui": "stat-card", onClick: onClick, "aria-pressed": pressed, className: cn(CARD, BUTTON, pressed && PRESSED, className), "data-stat-card": "", "data-pressed": pressed || undefined, children: body }));
    }
    return (_jsx("div", { className: cn(CARD, className), "data-ui": "stat-card", "data-stat-card": "", children: body }));
}
