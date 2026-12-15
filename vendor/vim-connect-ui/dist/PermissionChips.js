'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import React from 'react';
import { Building2, Eye, Pencil, Users } from 'lucide-react';
import { cn } from './cn.js';
import { Badge } from './Badge.js';
import { HoverCard } from './HoverCard.js';
const AREAS = [
    { key: 'account', label: 'Account', Icon: Building2 },
    { key: 'users', label: 'Users', Icon: Users },
];
const levelWords = (level) => (level === 'write' ? 'Read, Write' : 'Read');
/** One area's level: its icon and name, an eye for Read, a pencil for Write (faded on Read, amber on Write). */
export const PermissionChip = React.forwardRef(function PermissionChip({ area, level, className, ...rest }, ref) {
    const { label, Icon } = AREAS.find((a) => a.key === area);
    return (_jsxs("span", { ref: ref, role: "img", "aria-label": `${label}: ${levelWords(level)}`, "data-ui": "permission-chip", "data-area": area, "data-level": level, className: cn('inline-flex items-center gap-[4px] whitespace-nowrap px-[7px] py-[4px] rounded-[var(--radius-md)]', '[background:var(--glass-bg-subtle)] border border-solid [border-color:var(--glass-border-base)]', '[&_svg]:size-[13px] [&_svg]:shrink-0', className), ...rest, children: [_jsx(Icon, { "aria-hidden": "true", className: "[color:var(--color-text-muted)]" }), _jsx("span", { className: "mr-[3px] text-[11.5px] [color:var(--color-text-secondary)]", children: label }), _jsx(Eye, { "aria-hidden": "true", className: "[color:var(--color-cyan)]" }), _jsx(Pencil, { "aria-hidden": "true", "data-write": level === 'write' ? 'on' : 'off', className: level === 'write' ? '[color:var(--color-warning-text)]' : 'opacity-[0.35] [color:var(--color-text-subtle)]' })] }));
});
/**
 * One chip per area that holds permissions, Account then Users, with the levels in words on hover;
 * "—" when nothing is held. A grant that holds some of an area's write actions but not all is `read`.
 */
export const PermissionChips = ({ levels, className, ...rest }) => {
    const held = AREAS.filter((a) => levels[a.key]);
    if (held.length === 0) {
        return (_jsx("span", { role: "img", "aria-label": "No permissions", "data-ui": "permission-chips-none", className: cn('[color:var(--color-text-subtle)]', className), ...rest, children: "\u2014" }));
    }
    const summary = held.map((a) => `${a.label}: ${levelWords(levels[a.key])}`).join('; ');
    return (_jsx(HoverCard, { label: `Permissions: ${summary}`, panelRole: "tooltip", width: 200, content: _jsx("div", { className: "flex flex-col", children: AREAS.map(({ key, label }) => {
                const level = levels[key];
                return (_jsxs("div", { className: "flex items-center gap-[var(--space-sm)] py-[5px] text-[length:var(--text-sm)] whitespace-nowrap", children: [_jsx("span", { className: "min-w-[80px] [color:var(--color-text-muted)]", children: label }), level ? (_jsxs("span", { className: "inline-flex items-center gap-[3px]", children: [_jsx(Badge, { variant: "info", size: "sm", children: "Read" }), level === 'write' && _jsx(Badge, { variant: "warning", size: "sm", children: "Write" })] })) : (_jsx("span", { className: "[color:var(--color-text-subtle)]", children: "\u2014" }))] }, key));
            }) }), children: _jsx("span", { "data-ui": "permission-chips", className: cn('inline-flex items-center gap-[var(--space-sm)]', className), ...rest, children: held.map((a) => (_jsx(PermissionChip, { area: a.key, level: levels[a.key] }, a.key))) }) }));
};
