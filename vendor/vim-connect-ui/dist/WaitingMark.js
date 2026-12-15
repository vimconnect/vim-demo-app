'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import React from 'react';
import { Clock } from 'lucide-react';
import { cn } from './cn.js';
import { HoverCard } from './HoverCard.js';
/** An amber clock and a count after a record's name: how many things about it wait for an answer. Nothing at 0. */
export const WaitingMark = React.forwardRef(function WaitingMark({ count, label, items, footer, className, type = 'button', ...rest }, ref) {
    if (!Number.isFinite(count) || count <= 0)
        return null;
    const button = (_jsxs("button", { ref: ref, type: type, "aria-label": label, "data-ui": "waiting-mark", className: cn('inline-flex shrink-0 items-center gap-[3px] pl-[5px] pr-[7px] py-[1px] rounded-[var(--radius-full)] cursor-pointer', '[background:var(--color-warning-15)] border border-solid [border-color:var(--color-warning-30)]', '[color:var(--color-warning-text)] text-[length:var(--text-xs)] [font-weight:var(--font-semibold)] leading-none [font-variant-numeric:tabular-nums]', 'focus-visible:outline-none focus-visible:[box-shadow:var(--shadow-focus)]', className), ...rest, children: [_jsx(Clock, { "aria-hidden": "true", className: "size-[12px] shrink-0" }), _jsx("span", { "aria-hidden": "true", children: count })] }));
    if (!items?.length)
        return button;
    return (_jsx(HoverCard, { asChild: true, label: label, width: 280, content: _jsxs("div", { className: "flex flex-col", children: [_jsx("div", { className: "pb-[6px] text-[length:var(--text-xs)] [font-weight:var(--font-bold)] [color:var(--color-text-secondary)]", children: label }), items.map((item) => (_jsxs("div", { className: "flex items-center gap-[var(--space-sm)] py-[5px] text-[length:var(--text-sm)] [color:var(--color-text-primary)] whitespace-nowrap", children: [item.icon, _jsx("span", { className: "min-w-0 truncate", children: item.name }), _jsx("span", { className: "ml-auto pl-[14px] text-[length:var(--text-xs)] [color:var(--color-warning-text)]", children: item.status })] }, item.key))), footer && (_jsx("div", { className: "mt-[4px] pt-[6px] border-t border-solid [border-color:var(--color-border-medium)] text-[length:var(--text-xs)] [color:var(--color-text-muted)]", children: footer }))] }), children: button }));
});
