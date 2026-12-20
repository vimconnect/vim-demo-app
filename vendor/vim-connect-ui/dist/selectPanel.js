'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useCallback, useEffect, useRef, useState } from 'react';
import { cn } from './cn.js';
import { computeDropdownRect } from './dropdownRect.js';
import { useFloatingLayer } from './floatingLayers.js';
import { zFloatingPanel } from './floatingLayersShared.js';
import { Spinner } from './Spinner.js';
/**
 * Select's panel (vim-ai DS → Select): the floating surface, its search pill, its empty line, its
 * chevron, and the open / place / dismiss behaviour behind them. `Select` and `MultiSelect` both draw
 * their panel from here, so the two cannot drift.
 */
/** Past this many options a Select is searchable unless `searchable={false}` (DS: past ~8). */
export const SEARCHABLE_FROM = 9;
/** The panel's max height. */
const DROPDOWN_MAX_HEIGHT = 220;
/** A searchable panel: the 32px search field and its 4px gap below (`SEARCH_FIELD`), then rows up to 260px (DS). */
const SEARCH_FIELD_BLOCK = 32 + 4;
const SEARCHABLE_MAX_HEIGHT = 260 + SEARCH_FIELD_BLOCK;
/** The footer under the rows (MultiSelect's "N selected" and Clear). Its height is `FOOTER_BLOCK`: change both together. */
export const PANEL_FOOTER = [
    'flex shrink-0 items-center justify-between gap-[var(--space-sm)] mt-[var(--space-xs)]',
    'pt-[var(--space-sm)] px-[var(--space-md)] pb-[var(--space-xs)]',
    'border-0 border-t border-solid [border-color:var(--color-border-light)]',
    '[font-family:var(--font-sans)] text-[length:var(--text-sm)] leading-[20px] [color:var(--color-text-muted)]',
].join(' ');
/** `PANEL_FOOTER`'s height: 4px gap, 8px and 4px padding, a 20px line, a 1px hairline. */
const FOOTER_BLOCK = 4 + 8 + 20 + 4 + 1;
/** Enough for ~3 rows — below this, flipping is better than shrinking. */
const DROPDOWN_MIN_HEIGHT = 120;
/** One option's height, for estimating the list before it exists. */
const OPTION_HEIGHT = 34;
/** The panel's own padding (`--space-xs`, 4px), top and bottom. */
const DROPDOWN_PADDING_Y = 4;
export const PANEL = [
    'select-dropdown m-0 list-none p-[var(--space-xs)] min-w-[96px] overflow-y-auto',
    'rounded-[var(--radius-md)] border border-solid [border-color:var(--glass-border-raised)]',
    '[background:var(--color-bg-primary)]',
    '[box-shadow:var(--glass-shadow-raised)]',
    '[&::-webkit-scrollbar]:w-[4px] [&::-webkit-scrollbar-track]:[background:transparent]',
    '[&::-webkit-scrollbar-thumb]:[background:var(--glass-border-base)] [&::-webkit-scrollbar-thumb]:rounded-[var(--radius-full)]',
].join(' ');
/** A panel holding more than the rows (a search pill, a footer): the rows scroll, the rest stays in view. */
export const PANEL_STACKED = cn(PANEL, 'flex flex-col overflow-hidden');
export const PANEL_LIST = 'm-0 min-h-0 flex-1 list-none overflow-y-auto p-0';
// The DS searchable panel's field: the bordered `.search-field` pill, never a flat row with a rule.
const SEARCH_FIELD = [
    'search-field flex shrink-0 items-center gap-[var(--space-sm)] h-[32px] px-[10px] mb-[var(--space-xs)]',
    'rounded-[var(--radius-full)] border border-solid [border-color:var(--color-border-medium)] [background:var(--color-bg-field)]',
    'focus-within:[border-color:var(--color-cyan-40)] focus-within:[box-shadow:var(--shadow-focus)]',
].join(' ');
const SEARCH_INPUT = [
    'min-w-0 flex-1 border-0 p-0 outline-none [background:none] shadow-none',
    '[font-family:var(--font-sans)] text-[length:var(--text-base)] [color:var(--color-text-primary)]',
    'placeholder:[color:var(--color-text-muted)] placeholder:opacity-100',
].join(' ');
/** The searchable panel's keyboard highlight, drawn over the selected tint too (DS). */
export const SEARCH_HIGHLIGHT = '[background:var(--color-bg-secondary)] [box-shadow:inset_0_0_0_1px_var(--color-cyan-30)]';
const NO_MATCH = 'm-0 px-[var(--space-md)] py-[var(--space-sm)] text-[length:var(--text-base)] [color:var(--color-text-muted)]';
/** The search pill at the top of a searchable panel. */
export function SelectSearchField({ inputRef, value, onChange, onKeyDown, placeholder, listboxId, activeDescendant, dataUi }) {
    return (_jsxs("div", { className: SEARCH_FIELD, children: [_jsxs("svg", { width: "13", height: "13", viewBox: "0 0 24 24", fill: "none", "aria-hidden": true, className: "shrink-0 [color:var(--color-text-muted)]", children: [_jsx("circle", { cx: "11", cy: "11", r: "7", stroke: "currentColor", strokeWidth: "2" }), _jsx("path", { d: "M21 21l-4-4", stroke: "currentColor", strokeWidth: "2", strokeLinecap: "round" })] }), _jsx("input", { ref: inputRef, "data-ui": dataUi, type: "text", value: value, onChange: (e) => onChange(e.target.value), onKeyDown: onKeyDown, placeholder: placeholder, "aria-label": placeholder, "aria-controls": listboxId, "aria-activedescendant": activeDescendant, className: SEARCH_INPUT })] }));
}
/** Whether a picker is in error: its `invalid` prop, or `aria-invalid` on its own. */
export const isInvalid = (invalid, ariaInvalid) => invalid || ariaInvalid === true || ariaInvalid === 'true';
/** An option's text in a row: its label (or `labelNode`), and its muted `description` line under it. */
export function SelectOptionLabel({ option }) {
    if (!option.description)
        return _jsx("span", { children: option.labelNode ?? option.label });
    return (_jsxs("span", { className: "min-w-0", children: [_jsx("span", { className: "block", children: option.labelNode ?? option.label }), _jsx("span", { className: "block text-[length:var(--text-sm)] [font-weight:var(--font-normal)] [color:var(--color-text-muted)]", children: option.description })] }));
}
/** The options whose label or description holds `query`, ignoring case; all of them while it is blank. */
export function filterOptions(options, query) {
    const term = query.trim().toLowerCase();
    if (!term)
        return options;
    return options.filter((o) => o.label.toLowerCase().includes(term) || !!o.description?.toLowerCase().includes(term));
}
/** The panel's line when it has no row to show: a spinner while `loading`, else `message`; null when there are rows. */
export function renderPanelEmpty({ loading = false, hasRows, message }) {
    if (loading) {
        return (_jsxs("p", { className: cn(NO_MATCH, 'flex items-center gap-[var(--space-sm)]'), role: "status", children: [_jsx(Spinner, { size: "xs", color: "current" }), "Loading\u2026"] }));
    }
    return hasRows ? null : _jsx("p", { className: NO_MATCH, children: message });
}
/** The trigger's chevron; it turns over while the panel is open. */
export function SelectChevron({ open }) {
    return (_jsx("svg", { className: cn('select-chevron shrink-0 [color:var(--color-text-muted)] [transition:transform_var(--transition-fast)]', open && 'rotate-180'), width: "14", height: "14", viewBox: "0 0 16 16", fill: "none", "aria-hidden": true, children: _jsx("path", { d: "M4 6l4 4 4-4", stroke: "currentColor", strokeWidth: "1.5", strokeLinecap: "round", strokeLinejoin: "round" }) }));
}
/**
 * The panel's open state, its fixed placement beside the trigger (flipped above when there's no room
 * below), and its dismissal: a press outside it, or a page scroll that carries the trigger away.
 * While open it joins the floating-layer stack and focuses the search field, if it has one.
 */
export function useSelectPanel({ triggerRef, optionCount, searchable, footer = false, focusedIdx, onClose }) {
    const [open, setOpen] = useState(false);
    const [rect, setRect] = useState(null);
    const panelRef = useRef(null);
    const listRef = useRef(null);
    const searchInputRef = useRef(null);
    // Where the trigger sat when the list opened: a scroll that didn't move it (one already
    // in flight when the user clicked, or in an unrelated container) leaves the list open.
    const openedAtRef = useRef(null);
    const onCloseRef = useRef(onClose);
    onCloseRef.current = onClose;
    // Joins the floating-layer stack while open, so a Popover around it closes only the list.
    useFloatingLayer(open, (node) => !!panelRef.current?.contains(node));
    // Must run after useFloatingLayer above: focusing before the layer joins the stack closes a parent Popover.
    useEffect(() => {
        if (open)
            searchInputRef.current?.focus();
    }, [open]);
    const computeRect = useCallback(() => {
        if (!triggerRef.current)
            return null;
        const at = triggerRef.current.getBoundingClientRect();
        openedAtRef.current = { top: at.top, left: at.left };
        // The list hasn't rendered yet, so estimate it from the option count; the cap applies.
        const below = footer ? FOOTER_BLOCK : 0;
        const cap = (searchable ? SEARCHABLE_MAX_HEIGHT : DROPDOWN_MAX_HEIGHT) + below;
        const field = searchable ? SEARCH_FIELD_BLOCK : 0;
        const wanted = Math.min(cap, field + optionCount * OPTION_HEIGHT + 2 * DROPDOWN_PADDING_Y + below);
        return computeDropdownRect(triggerRef.current.getBoundingClientRect(), wanted, {
            maxHeight: cap,
            minHeight: DROPDOWN_MIN_HEIGHT,
        });
    }, [optionCount, searchable, footer, triggerRef]);
    const show = useCallback(() => {
        setRect(computeRect());
        setOpen(true);
    }, [computeRect]);
    const close = useCallback(({ refocus = false } = {}) => {
        setOpen(false);
        setRect(null);
        onCloseRef.current?.();
        if (refocus)
            triggerRef.current?.focus();
    }, [triggerRef]);
    useEffect(() => {
        if (!open)
            return;
        function handlePointerDown(e) {
            if (!panelRef.current?.contains(e.target) && !triggerRef.current?.contains(e.target))
                close();
        }
        function handleScroll(e) {
            // Ignore scrolls inside the panel itself (e.g. keeping the focused row in view).
            if (panelRef.current?.contains(e.target))
                return;
            // Close only when the scroll carried the trigger away from the open list.
            const at = triggerRef.current?.getBoundingClientRect();
            const was = openedAtRef.current;
            if (at && was && Math.abs(at.top - was.top) < 1 && Math.abs(at.left - was.left) < 1)
                return;
            close();
        }
        document.addEventListener('mousedown', handlePointerDown);
        window.addEventListener('scroll', handleScroll, true);
        return () => {
            document.removeEventListener('mousedown', handlePointerDown);
            window.removeEventListener('scroll', handleScroll, true);
        };
    }, [open, close, triggerRef]);
    // Keep the focused row in view, scrolling the panel only (a page scroll would close it).
    useEffect(() => {
        if (!open || focusedIdx < 0)
            return;
        const list = listRef.current;
        const li = list?.children[focusedIdx];
        if (!list || !li)
            return;
        if (li.offsetTop < list.scrollTop)
            list.scrollTop = li.offsetTop;
        else if (li.offsetTop + li.clientHeight > list.scrollTop + list.clientHeight) {
            list.scrollTop = li.offsetTop + li.clientHeight - list.clientHeight;
        }
    }, [focusedIdx, open]);
    const position = rect
        ? {
            position: 'fixed',
            // Exactly one of top/bottom is set — see DropdownRect.
            top: rect.top,
            bottom: rect.bottom,
            left: rect.left,
            width: rect.width,
            maxHeight: rect.maxHeight,
            zIndex: zFloatingPanel(),
        }
        : undefined;
    return { open, placed: open && rect !== null, position, panelRef, listRef, searchInputRef, show, close };
}
