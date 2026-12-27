import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import React from 'react';
import { cva } from 'class-variance-authority';
import { cn } from './cn.js';
import { SectionIconBadge } from './SectionIconBadge.js';
/**
 * Design-system card — vim-ai `Design System.html` → Cards.
 *
 * Every flavour rests on `--color-border-medium`, and all but `raised` on `--shadow-sm`. Four flavours: `default`
 * (solid card surface), `gradient` (highlights), `extractor` (cyan left rule, inline data callouts) and `raised`
 * (`--shadow-lg` on white in light mode and `--color-bg-elevated` in dark, for a toolbar that floats over a list
 * of cards, such as a sticky filter bar).
 * Hover: `lift` (DS default: cyan border, card glow, 2px lift) for a card that
 * is one clickable thing; `shadow` (glow only) for a static container the
 * pointer moves over; `none` for plain containers.
 *
 * `CardHeader` is the one header recipe (DS plugin 1.0.16 / 1.0.21): an
 * optional 28px icon badge + `h3` title 8px apart, an optional 11px uppercase
 * eyebrow above the title, an optional 11px muted hint, and actions on the
 * right — always inside the card, never floating above it. At the default
 * size, when the header is narrower than 480px the actions wrap below the
 * title if the two don't fit on one line; `compact` never wraps and ignores
 * `eyebrow`.
 *
 * Classes mean the same in Tailwind v3 and v4: arbitrary values on DS tokens
 * only and no `!` important marker.
 */
const cardVariants = cva([
    'block border border-solid [border-color:var(--color-border-medium)] [box-shadow:var(--shadow-sm)]',
    '[font-family:var(--font-sans)] [color:var(--color-text-primary)]',
    '[transition:transform_var(--transition-base),box-shadow_var(--transition-base),border-color_var(--transition-base)]',
].join(' '), {
    variants: {
        variant: {
            default: '[background:var(--color-bg-primary)] rounded-[var(--radius-xl)] p-[var(--space-2xl)]',
            gradient: '[background:var(--gradient-card)] rounded-[var(--radius-xl)] p-[var(--space-2xl)]',
            extractor: [
                '[background:var(--color-bg-primary)] rounded-[var(--radius-lg)] p-[var(--space-lg)]',
                'border-l-[3px] [border-left-color:var(--color-cyan)]',
            ].join(' '),
            raised: '[background:var(--color-bg-elevated)] [body.light-mode_&]:[background:var(--color-bg-primary)] [box-shadow:var(--shadow-lg)] rounded-[var(--radius-lg)] p-[var(--space-lg)]',
        },
        hover: {
            lift: '[transform:translateY(0)] hover:[border-color:var(--color-cyan-30)] hover:[box-shadow:var(--shadow-card-hover)] hover:[transform:translateY(-2px)]',
            shadow: 'hover:[box-shadow:var(--shadow-card-hover)]',
            none: '',
        },
        /** `compact`: small tiles (a choice card in a narrow panel). Last, so its padding and radius win. */
        size: {
            default: '',
            compact: 'p-[var(--space-md)] rounded-[var(--radius-lg)]',
        },
    },
    defaultVariants: { variant: 'default', hover: 'none', size: 'default' },
});
/**
 * The card's look and hooks for an element `Card` can't render (a link, a form, a `pre`, a
 * menu): spread it on that element. `data-card` is what tests and page CSS select a card by,
 * so never write the attribute or `cardVariants()` by hand.
 */
export function cardProps({ variant, hover, size, className, } = {}) {
    return {
        'data-variant': variant ?? 'default',
        'data-size': size ?? 'default',
        'data-card': '',
        className: cn(cardVariants({ variant, hover, size }), className),
    };
}
export const Card = React.forwardRef(function Card({ variant, hover, size, as: Tag = 'div', className, ...rest }, ref) {
    return React.createElement(Tag, { ref, ...cardProps({ variant, hover, size, className }), ...rest });
});
const CARD_TITLE_BASE = 'm-0 [font-family:var(--font-sans)] [font-weight:var(--font-semibold)] leading-[1.3] [color:var(--color-text-primary)]';
export const CARD_TITLE_CLASSES = `${CARD_TITLE_BASE} text-[length:var(--text-xl)]`;
const HINT_CLASSES = 'm-0 mt-[2px] text-[length:var(--text-xs)] [color:var(--color-text-muted)]';
const EYEBROW_CLASSES = 'm-0 mb-[2px] text-[length:var(--text-xs)] [font-weight:var(--font-semibold)] uppercase tracking-[0.05em] [color:var(--color-text-muted)]';
export function CardHeader({ title, icon, hint, eyebrow, actions, size = 'default', className, ...rest }) {
    if (size === 'compact') {
        // `card-header-main` is `display: contents` so its children sit on this grid; keep it.
        return (_jsxs("div", { "data-size": "compact", className: cn('grid items-start gap-x-[var(--space-sm)] mb-[var(--space-lg)]', icon ? '[grid-template-columns:auto_minmax(0,1fr)_auto]' : '[grid-template-columns:minmax(0,1fr)_auto]', className), ...rest, children: [_jsxs("div", { "data-ui": "card-header-main", className: "contents", children: [icon && _jsx(SectionIconBadge, { size: "card", icon: icon, className: "[grid-row:1/span_2]" }), _jsx("h3", { className: cn(CARD_TITLE_BASE, 'text-[length:var(--text-lg)] min-w-0 self-center [grid-row:1]'), children: title }), hint && _jsx("p", { className: cn(HINT_CLASSES, '[grid-row:2] [grid-column:-3/-1]'), children: hint })] }), actions && (_jsx("div", { "data-ui": "card-header-actions", className: "flex shrink-0 items-center gap-[var(--space-sm)] min-h-[28px] [grid-row:1] [grid-column:-2] ml-[calc(var(--space-md)-var(--space-sm))]", children: actions }))] }));
    }
    // The wrapper is the size container the row's wrap rule reads; keep `className` and the data-ui hooks on the row.
    return (_jsx("div", { "data-ui": "card-header", className: "@container/card-header", children: _jsxs("div", { className: cn('flex items-center gap-[var(--space-md)] mb-[var(--space-lg)] @max-[480px]/card-header:flex-wrap', className), ...rest, children: [_jsxs("div", { "data-ui": "card-header-main", className: "flex flex-1 min-w-0 items-center gap-[8px] @max-[480px]/card-header:basis-[200px]", children: [icon && _jsx(SectionIconBadge, { size: "card", icon: icon }), _jsxs("div", { className: "min-w-0 flex-1", children: [eyebrow && _jsx("p", { className: EYEBROW_CLASSES, children: eyebrow }), _jsx("h3", { className: CARD_TITLE_CLASSES, children: title }), hint && _jsx("p", { className: HINT_CLASSES, children: hint })] })] }), actions && (_jsx("div", { "data-ui": "card-header-actions", className: "flex shrink-0 items-center gap-[var(--space-sm)]", children: actions }))] }) }));
}
export { cardVariants };
