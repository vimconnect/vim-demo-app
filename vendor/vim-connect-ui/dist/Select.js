'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState, useRef, useLayoutEffect, useId } from 'react';
import { createPortal } from 'react-dom';
import { cn } from './cn.js';
import { TRIGGER, TRIGGER_SM, TRIGGER_OPEN, TRIGGER_INVALID, TRIGGER_INVALID_OPEN } from './selectTrigger.js';
import { OptionRow } from './OptionRow.js';
import { markLabellable } from './labellable.js';
import { Tooltip } from './Tooltip.js';
import { PANEL, PANEL_LIST, PANEL_STACKED, SEARCHABLE_FROM, SEARCH_HIGHLIGHT, SelectChevron, SelectOptionLabel, SelectSearchField, filterOptions, isInvalid, renderPanelEmpty, useSelectPanel, } from './selectPanel.js';
export { SEARCHABLE_FROM };
/**
 * Single-choice dropdown — the design system's Select section (vim-ai
 * `Design System.html` → Select / Dropdown): one trigger, one panel.
 *
 * Trigger: 32px full pill (a dropdown, unlike a typed-into field), the field
 * fill and stroke (`--color-bg-field` / `--color-border-field`, the same as
 * `Input`, so a filter row reads as one set), 13px text, and the same cyan focus
 * ring as `Input` while focused or open. Invalid (`invalid` or `aria-invalid`): the `Input` error
 * stroke, and its error ring in place of the cyan one while focused or open. Panel: a floating surface (solid
 * `--color-bg-primary`, `--glass-border-raised`, `--radius-md`, raised shadow)
 * portalled to `<body>` and flipped above the trigger when there's no room below.
 * Rows: transparent at rest, `--color-cyan-05` on hover or keyboard focus;
 * selected = `--color-cyan-text` on `--color-cyan-08` with a checkmark.
 *
 * Accessibility: the trigger is a `combobox` button (`aria-expanded`,
 * `aria-haspopup="listbox"`), the panel a `listbox` of `option`s. Keyboard:
 * Enter/Space/ArrowDown open, arrows move, Enter picks, Escape/Tab close, and
 * typing a letter jumps to the next option starting with it.
 *
 * Tailwind on the shared tokens (the `write-ui-component` recipe), v3/v4-safe.
 * Searching a long or remote list (the combobox case): `searchable`, `onSearchChange` for a
 * server-side search, `loading`, `emptyMessage`, a muted `description` line per option (matched
 * by the search too) and `clearable` for a filter whose empty value means "all".
 *
 * Each part also keeps a plain hook class (`select-root`, `select-trigger`,
 * `select-value`, `select-placeholder`, `select-chevron`, `select-dropdown`,
 * `select-option`, `select-check`) with no styles of its own, so a product can
 * restyle one context (e.g. a compact table pager) without a new variant.
 */
// How long to wait after the last keypress before resetting the type-ahead buffer.
const TYPEAHEAD_RESET_MS = 600;
/** The clear button's size, and the slot the trigger keeps for it, by trigger size. */
const CLEAR_SIZE = { default: 20, sm: 16 };
// A selected option with a `labelNode` (text + pills) grows up to two lines instead of clipping.
const TRIGGER_RICH = 'h-auto min-h-[32px] py-[4px]';
export function Select({ options, value, onChange, placeholder, required, disabled, className, id, ariaLabel, 'aria-describedby': describedBy, 'aria-labelledby': labelledBy, 'data-testid': testId, size = 'default', searchable: searchableProp, searchPlaceholder = 'Type to filter…', onSearchChange, loading = false, emptyMessage = 'No match.', clearable = false, clearLabel = 'Clear', disabledReason, invalid: invalidProp = false, 'aria-invalid': ariaInvalid, }) {
    const invalid = isInvalid(invalidProp, ariaInvalid);
    const searchable = searchableProp ?? (onSearchChange !== undefined || options.length >= SEARCHABLE_FROM);
    const [query, setQuery] = useState('');
    const [focusedIdx, setFocusedIdx] = useState(-1);
    const triggerRef = useRef(null);
    const generatedId = useId();
    const selectId = id ?? generatedId;
    // Type-ahead: tracks the last typed char and cycles through matches.
    const typeaheadRef = useRef({ char: '', timer: null });
    const { open, placed, position, panelRef, listRef, searchInputRef, show, close } = useSelectPanel({
        triggerRef,
        optionCount: options.length,
        searchable,
        focusedIdx,
        onClose: () => setQuery(''),
    });
    // A server-side search has already narrowed `options` to the text, by fields the panel may not
    // see (an account's owner), so the panel lists them as they come.
    const remote = onSearchChange !== undefined;
    const visible = searchable && !remote ? filterOptions(options, query) : options;
    // What the user typed: reported for a server-side search. Opening and closing reset the field
    // without reporting it, so the options (and the picked one) stay as the last search left them.
    const typeQuery = (next) => {
        setQuery(next);
        onSearchChange?.(next);
    };
    // A server-side search can drop the picked option from `options` on its next page; keep the
    // last one seen for the value, so the trigger still names it.
    const found = options.find((o) => o.value === value);
    const lastSelectedRef = useRef(undefined);
    if (found)
        lastSelectedRef.current = found;
    const selectedOption = found ?? (lastSelectedRef.current?.value === value && value !== '' ? lastSelectedRef.current : undefined);
    const displayLabel = selectedOption?.label ?? placeholder ?? '';
    function openSelect() {
        if (disabled)
            return;
        setQuery('');
        setFocusedIdx(options.findIndex((o) => o.value === value));
        show();
    }
    function pick(index) {
        // While a server search is answering, the rows are the previous search's: nothing to pick yet.
        if (loading)
            return;
        const opt = visible[index];
        if (!opt || opt.disabled)
            return;
        onChange(opt.value);
        close({ refocus: searchable });
    }
    function handleTypeahead(char) {
        const lower = char.toLowerCase();
        const ta = typeaheadRef.current;
        if (ta.timer)
            clearTimeout(ta.timer);
        ta.timer = setTimeout(() => {
            ta.char = '';
        }, TYPEAHEAD_RESET_MS);
        const isSameChar = ta.char === lower;
        ta.char = lower;
        const matches = options.reduce((acc, opt, i) => {
            if (opt.label.toLowerCase().startsWith(lower))
                acc.push(i);
            return acc;
        }, []);
        if (matches.length === 0)
            return;
        const next = isSameChar ? (matches.find((i) => i > focusedIdx) ?? matches[0]) : matches[0];
        // Open inline rather than openSelect(), which would reset focus to the selected value.
        if (!open)
            show();
        setFocusedIdx(next);
    }
    function handleKeyDown(e) {
        if (disabled)
            return;
        switch (e.key) {
            case 'Enter':
            case ' ':
                e.preventDefault();
                if (!open)
                    openSelect();
                else
                    pick(focusedIdx);
                break;
            case 'Escape':
                // Mark it handled while open, so a modal around this select closes only
                // the list, not itself.
                if (open) {
                    e.preventDefault();
                    close();
                }
                break;
            case 'ArrowDown':
                e.preventDefault();
                if (!open)
                    openSelect();
                else
                    setFocusedIdx((i) => Math.min(i + 1, visible.length - 1));
                break;
            case 'ArrowUp':
                e.preventDefault();
                setFocusedIdx((i) => Math.max(i - 1, 0));
                break;
            case 'Tab':
                close();
                break;
            default:
                if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
                    e.preventDefault();
                    if (searchable) {
                        // A letter on the closed trigger opens the list with it already typed.
                        if (!open)
                            openSelect();
                        typeQuery(e.key);
                        setFocusedIdx(0);
                    }
                    else {
                        handleTypeahead(e.key);
                    }
                }
        }
    }
    const rows = visible.map((opt, i) => {
        const selected = opt.value === value;
        return (_jsx(OptionRow, { id: `${selectId}-option-${i}`, selected: selected, focused: i === focusedIdx && !searchable, disabled: !!opt.disabled, className: searchable && i === focusedIdx ? SEARCH_HIGHLIGHT : undefined, onMouseDown: (e) => {
                e.preventDefault();
                pick(i);
            }, onMouseEnter: () => setFocusedIdx(i), children: _jsx(SelectOptionLabel, { option: opt }) }, opt.value));
    });
    const empty = renderPanelEmpty({ loading, hasRows: visible.length > 0, message: emptyMessage });
    const onSearchKeyDown = (e) => {
        switch (e.key) {
            case 'ArrowDown':
                e.preventDefault();
                setFocusedIdx((i) => Math.min(i + 1, visible.length - 1));
                break;
            case 'ArrowUp':
                e.preventDefault();
                setFocusedIdx((i) => Math.max(i - 1, 0));
                break;
            case 'Enter':
                // The list can sit inside a form: Enter picks a row, never submits it.
                e.preventDefault();
                pick(focusedIdx);
                break;
            case 'Escape':
                // Handled here, so a modal around this select closes only the list.
                e.preventDefault();
                e.stopPropagation();
                close({ refocus: true });
                break;
            case 'Tab':
                // Refocus the trigger before the default Tab runs; the search field is portalled.
                close({ refocus: true });
                break;
        }
    };
    const dropdown = placed
        ? createPortal(searchable ? (_jsxs("div", { ref: (node) => {
                panelRef.current = node;
            }, "data-ui": "select-panel", className: PANEL_STACKED, style: position, children: [_jsx(SelectSearchField, { inputRef: searchInputRef, dataUi: "select-input", value: query, onChange: (next) => {
                        typeQuery(next);
                        // Typing points Enter at the first match.
                        setFocusedIdx(0);
                    }, onKeyDown: onSearchKeyDown, placeholder: searchPlaceholder, listboxId: `${selectId}-listbox`, activeDescendant: focusedIdx >= 0 && visible.length > 0 ? `${selectId}-option-${focusedIdx}` : undefined }), _jsx("ul", { ref: listRef, id: `${selectId}-listbox`, role: "listbox", className: PANEL_LIST, children: rows }), empty] })) : (_jsxs("ul", { ref: (node) => {
                listRef.current = node;
                panelRef.current = node;
            }, id: `${selectId}-listbox`, role: "listbox", "data-ui": "select-panel", className: PANEL, style: position, children: [rows, empty && _jsx("li", { role: "presentation", children: empty })] })), document.body)
        : null;
    const rich = !!selectedOption?.labelNode;
    const showClear = clearable && !disabled && value !== '' && !!selectedOption;
    const clearSize = CLEAR_SIZE[size];
    // The clear button can't nest in the trigger button, so it sits over a slot the trigger keeps
    // for it; it takes the slot's measured place, whatever the padding, gap or a product's CSS.
    const rootRef = useRef(null);
    const clearSlotRef = useRef(null);
    const [clearLeft, setClearLeft] = useState(null);
    useLayoutEffect(() => {
        if (!showClear)
            return undefined;
        const measure = () => {
            const root = rootRef.current?.getBoundingClientRect();
            const slot = clearSlotRef.current?.getBoundingClientRect();
            if (root && slot)
                setClearLeft(slot.left - root.left);
        };
        measure();
        const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
        if (ro && rootRef.current)
            ro.observe(rootRef.current);
        return () => ro?.disconnect();
    }, [showClear, size, value]);
    const trigger = (_jsxs("button", { "data-ui": "select-button", ref: triggerRef, type: "button", id: selectId, role: "combobox", "aria-haspopup": "listbox", "aria-expanded": open, "aria-controls": open ? `${selectId}-listbox` : undefined, "aria-activedescendant": open && focusedIdx >= 0 ? `${selectId}-option-${focusedIdx}` : undefined, "aria-required": required, "aria-invalid": invalid || undefined, "aria-label": ariaLabel, "aria-describedby": describedBy, "aria-labelledby": labelledBy ? `${labelledBy} ${selectId}-value` : undefined, "data-testid": testId, disabled: disabled, className: cn(TRIGGER, size === 'sm' && TRIGGER_SM, open && TRIGGER_OPEN, rich && TRIGGER_RICH, invalid && TRIGGER_INVALID, invalid && open && TRIGGER_INVALID_OPEN), onClick: () => (open ? close() : openSelect()), onKeyDown: handleKeyDown, children: [_jsx("span", { id: `${selectId}-value`, className: cn('select-value flex-1 min-w-0', rich ? 'whitespace-normal' : 'whitespace-nowrap overflow-hidden text-ellipsis', !selectedOption && placeholder && 'select-placeholder [color:var(--color-text-muted)]'), children: selectedOption?.labelNode ?? displayLabel }), showClear && _jsx("span", { ref: clearSlotRef, "aria-hidden": true, className: "shrink-0", style: { width: clearSize } }), _jsx(SelectChevron, { open: open })] }));
    return (_jsxs("div", { ref: rootRef, className: cn('select-root relative block', className), "data-ui": "select", "data-open": open || undefined, "data-disabled": disabled || undefined, "data-invalid": invalid || undefined, children: [disabled && disabledReason ? (
            // A disabled button fires no pointer events, so the tooltip sits on a full-width wrapper.
            _jsx(Tooltip, { label: disabledReason, children: _jsx("span", { className: "block", children: trigger }) })) : (trigger), showClear && (_jsx(Tooltip, { label: clearLabel, children: _jsx("button", { type: "button", "data-ui": "select-clear", "aria-label": clearLabel, className: cn('absolute top-1/2 -translate-y-1/2 flex items-center justify-center rounded-[var(--radius-full)] border-0 p-0 cursor-pointer', '[background:transparent] [color:var(--color-text-muted)] hover:[color:var(--color-text-primary)] hover:[background:var(--color-bg-subtle)]', 'focus-visible:outline-none focus-visible:[box-shadow:var(--shadow-focus)]'), style: { left: clearLeft ?? undefined, right: clearLeft == null ? 0 : undefined, width: clearSize, height: clearSize }, onClick: () => {
                        onChange('');
                        triggerRef.current?.focus();
                    }, children: _jsx("svg", { width: "12", height: "12", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2.5", strokeLinecap: "round", "aria-hidden": "true", children: _jsx("path", { d: "M18 6 6 18M6 6l12 12" }) }) }) })), dropdown] }));
}
// Keep: lets Field / FormRow tie their label to this control (it forwards id and aria-describedby).
markLabellable(Select);
