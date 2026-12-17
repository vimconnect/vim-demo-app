'use client';
import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import React from 'react';
import { BUTTON_ICON_ONLY_PADDING, Button } from './Button.js';
import { cn } from './cn.js';
import { TAB_BUTTON_LABEL_INSET_CLASS, tabButtonVariants } from './TabButton.js';
/**
 * Expanding Icon Button (DS → Expanding Icon Button): icon-only at rest; the
 * label opens left-to-right (`scaleX` from the left) on hover, keyboard focus,
 * press, or when `expanded` / `selected` is set. A measured-width slot pushes
 * siblings while the label itself scales (not a clip wipe). No tooltip — the
 * accessible name is always `aria-label` from `label` / `ariaLabel`. Nothing is
 * selected by default — `selected` is opt-in, not a radio/tabs group.
 *
 * `variant="tab"` reuses Tab Button paint (`tabButtonVariants`). For a real
 * tablist, render it through `TabBar expanding` (which sets `role="tab"` and
 * the id / aria wiring); a lone `role="tab"` is only for that seam.
 *
 * Hooks: Button's `data-ui="button"` (or `tab-button` for `variant="tab"`), plus
 * `data-expanding-icon-button`, optional `data-expanded` / `data-selected` /
 * `data-active` (tab), and `data-open` while the label is showing. Does not set
 * `data-icon-only` — square icon padding is applied on the control so product
 * skins that size `[data-icon-only]` as a square leave it alone.
 */
export const ExpandingIconButton = React.forwardRef(function ExpandingIconButton({ label, ariaLabel, icon, iconColor, expanded = false, selected = false, variant = 'ghost', size = 'default', className, style, type = 'button', onMouseEnter, onMouseLeave, onFocus, onBlur, disabled, role, ...rest }, ref) {
    const [hovered, setHovered] = React.useState(false);
    const [focused, setFocused] = React.useState(false);
    const labelTextRef = React.useRef(null);
    const [labelWidth, setLabelWidth] = React.useState(0);
    const open = expanded || selected || hovered || focused;
    const isTab = variant === 'tab';
    const isTabRole = role === 'tab';
    const selectionProps = isTabRole
        ? { 'aria-selected': selected }
        : { 'aria-pressed': selected || undefined };
    React.useLayoutEffect(() => {
        const node = labelTextRef.current;
        if (!node)
            return;
        const measure = () => setLabelWidth(node.scrollWidth);
        measure();
        if (typeof ResizeObserver === 'undefined')
            return;
        const ro = new ResizeObserver(measure);
        ro.observe(node);
        return () => ro.disconnect();
    }, [label]);
    const expandHandlers = {
        onMouseEnter: (e) => {
            setHovered(true);
            onMouseEnter?.(e);
        },
        onMouseLeave: (e) => {
            setHovered(false);
            onMouseLeave?.(e);
        },
        onFocus: (e) => {
            setFocused(true);
            onFocus?.(e);
        },
        onBlur: (e) => {
            setFocused(false);
            onBlur?.(e);
        },
    };
    const mergedStyle = {
        ...style,
        ...(iconColor ? { ['--eib-icon-color']: iconColor } : undefined),
    };
    const content = (_jsxs(_Fragment, { children: [_jsx("span", { "data-ui": "eib-icon", className: "inline-flex shrink-0 [color:var(--eib-icon-color,currentColor)]", "aria-hidden": "true", children: icon }), _jsx("span", { "data-ui": "eib-label", className: cn(
                // Clip x only: the 1em-tall slot must not cut descenders (p, g).
                'relative inline-flex items-center shrink-0 overflow-x-clip overflow-y-visible origin-left', 'motion-safe:[transition:width_var(--transition-base)]', !isTab && 'h-[1em]'), style: { width: open ? labelWidth : 0 }, "aria-hidden": "true", children: _jsx("span", { ref: labelTextRef, "data-ui": "eib-label-text", className: cn('inline-block whitespace-nowrap origin-left motion-safe:[transition:transform_var(--transition-base)]', 
                    // Tab: TAB_BUTTON_LABEL_INSET_CLASS must match TabButton's gap (collapse must stay flush).
                    isTab ? TAB_BUTTON_LABEL_INSET_CLASS : 'pl-[var(--space-sm)]'), style: {
                        transform: open ? 'scaleX(1)' : 'scaleX(0)',
                        transformOrigin: 'left center',
                    }, children: label }) })] }));
    const shared = {
        ref,
        type,
        role,
        disabled,
        'aria-label': ariaLabel ?? label,
        ...selectionProps,
        'data-expanding-icon-button': '',
        'data-expanded': expanded || undefined,
        'data-selected': selected || undefined,
        'data-open': open || undefined,
        style: mergedStyle,
        ...expandHandlers,
        ...rest,
    };
    if (isTab) {
        return (_jsx("button", { ...shared, "data-ui": "tab-button", "data-variant": "tab", "data-active": selected ? '' : undefined, className: cn(tabButtonVariants({ active: selected }), 'gap-0', 'disabled:opacity-40 disabled:cursor-not-allowed disabled:pointer-events-none', className), children: content }));
    }
    return (_jsx(Button, { ...shared, variant: variant, size: size, className: cn(BUTTON_ICON_ONLY_PADDING[size], 'gap-0', selected && '[--btn-bg:var(--color-cyan-10)]', className), children: content }));
});
ExpandingIconButton.displayName = 'ExpandingIconButton';
