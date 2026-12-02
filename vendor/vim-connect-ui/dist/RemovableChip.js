import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import React from 'react';
import { X } from 'lucide-react';
import { cva } from 'class-variance-authority';
import { cn } from './cn.js';
/** Dismissible label pill for a selected value the parent owns. */
const removableChipVariants = cva([
    'inline-flex max-w-full items-center gap-[var(--space-xs)]',
    'py-[3px] pl-[8px] pr-[6px]',
    'rounded-[var(--radius-full)] [font-family:var(--font-sans)]',
    'text-[length:var(--text-xs)] leading-[1.4] [font-weight:var(--font-medium)]',
    '[background:var(--rc-bg)] [color:var(--rc-fg)]',
    'border border-solid [border-color:color-mix(in_srgb,currentColor_24%,transparent)]',
].join(' '), {
    variants: {
        variant: {
            default: '[--rc-bg:var(--glass-bg-base)] [--rc-fg:var(--color-text-secondary)]',
        },
    },
    defaultVariants: { variant: 'default' },
});
const removableChipRemoveClasses = [
    'inline-flex shrink-0 items-center justify-center size-[18px] m-0 p-0',
    'rounded-[var(--radius-full)] border-0 [background:transparent] [color:inherit]',
    'cursor-pointer opacity-70',
    '[transition:opacity_var(--transition-fast),background_var(--transition-fast)]',
    'hover:opacity-100 hover:[background:color-mix(in_srgb,currentColor_12%,transparent)]',
    'focus-visible:outline-none focus-visible:[box-shadow:var(--shadow-focus)] focus-visible:opacity-100',
    'disabled:opacity-40 disabled:cursor-not-allowed disabled:pointer-events-none',
    '[&_svg]:pointer-events-none [&_svg]:size-[12px]',
].join(' ');
export const RemovableChip = React.forwardRef(({ label, onRemove, removeLabel, disabled = false, variant = 'default', className, ...props }, ref) => (_jsxs("span", { ref: ref, "data-ui": "removable-chip", "data-variant": variant, className: cn(removableChipVariants({ variant }), className), ...props, children: [_jsx("span", { className: "min-w-0 truncate", children: label }), _jsx("button", { type: "button", "data-ui": "removable-chip-remove", className: removableChipRemoveClasses, "aria-label": removeLabel ?? `Remove ${label}`, disabled: disabled, onClick: onRemove, children: _jsx(X, { "aria-hidden": true }) })] })));
RemovableChip.displayName = 'RemovableChip';
export { removableChipVariants, removableChipRemoveClasses };
