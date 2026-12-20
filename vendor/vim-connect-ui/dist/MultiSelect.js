'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { cn } from './cn.js';
import { TRIGGER, TRIGGER_INVALID, TRIGGER_INVALID_OPEN, TRIGGER_OPEN, TRIGGER_SM } from './selectTrigger.js';
import { OptionRow } from './OptionRow.js';
import { markLabellable } from './labellable.js';
import { Tooltip } from './Tooltip.js';
import { TextLink } from './TextLink.js';
import { PANEL_FOOTER, PANEL_LIST, PANEL_STACKED, SEARCHABLE_FROM, SEARCH_HIGHLIGHT, SelectChevron, SelectOptionLabel, SelectSearchField, filterOptions, isInvalid, renderPanelEmpty, useSelectPanel, } from './selectPanel.js';
/** Whether the element's text is cut by its box, kept current as the box resizes. */
function useIsCut(ref, text) {
    const [cut, setCut] = useState(false);
    useLayoutEffect(() => {
        const el = ref.current;
        if (!el)
            return undefined;
        const measure = () => setCut(el.scrollWidth > el.clientWidth);
        measure();
        const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
        ro?.observe(el);
        return () => ro?.disconnect();
    }, [ref, text]);
    return cut;
}
export function MultiSelect({ options, value, onChange, placeholder, required, disabled, disabledReason, className, size = 'default', id, ariaLabel, 'aria-describedby': describedBy, 'aria-labelledby': labelledBy, 'data-testid': testId, searchable: searchableProp, searchPlaceholder = 'Type to filter…', emptyMessage = 'No match.', footer = true, clearLabel = 'Clear', invalid: invalidProp = false, 'aria-invalid': ariaInvalid, }) {
    const invalid = isInvalid(invalidProp, ariaInvalid);
    const searchable = searchableProp ?? options.length >= SEARCHABLE_FROM;
    const [query, setQuery] = useState('');
    const [focusedIdx, setFocusedIdx] = useState(-1);
    const triggerRef = useRef(null);
    const clearRef = useRef(null);
    const labelRef = useRef(null);
    const generatedId = useId();
    const selectId = id ?? generatedId;
    const listboxId = `${selectId}-listbox`;
    const { open, placed, position, panelRef, listRef, searchInputRef, show, close } = useSelectPanel({
        triggerRef,
        optionCount: options.length,
        searchable,
        footer,
        focusedIdx,
        onClose: () => setQuery(''),
    });
    const visible = searchable ? filterOptions(options, query) : options;
    const chosen = new Set(value);
    const picked = options.filter((o) => chosen.has(o.value));
    const firstLabel = picked[0]?.label ?? placeholder ?? '';
    const labelCut = useIsCut(labelRef, firstLabel);
    const showClear = footer && picked.length > 0;
    const focusHome = () => (searchable ? searchInputRef.current : triggerRef.current)?.focus();
    function openPanel() {
        if (disabled)
            return;
        setQuery('');
        setFocusedIdx(Math.max(0, options.findIndex((o) => chosen.has(o.value))));
        show();
    }
    function toggle(index) {
        const opt = visible[index];
        if (!opt || opt.disabled)
            return;
        onChange(chosen.has(opt.value) ? value.filter((v) => v !== opt.value) : [...value, opt.value]);
    }
    function clear() {
        onChange([]);
        focusHome();
    }
    const move = (step) => setFocusedIdx((i) => Math.min(Math.max(i + step, 0), visible.length - 1));
    /** Tab from the trigger or the search field: on to Clear while it shows, else the panel closes. */
    function tabOut(e, { refocus }) {
        if (!e.shiftKey && showClear && clearRef.current) {
            e.preventDefault();
            clearRef.current.focus();
            return;
        }
        // Refocus the trigger before the default Tab runs, so Tab continues from it.
        close({ refocus });
    }
    function onTriggerKeyDown(e) {
        if (disabled)
            return;
        switch (e.key) {
            case 'Enter':
            case ' ':
                e.preventDefault();
                if (!open)
                    openPanel();
                else
                    toggle(focusedIdx);
                break;
            case 'Escape':
                // Handled while open, so a modal around it closes only the list.
                if (open) {
                    e.preventDefault();
                    close();
                }
                break;
            case 'ArrowDown':
                e.preventDefault();
                if (!open)
                    openPanel();
                else
                    move(1);
                break;
            case 'ArrowUp':
                e.preventDefault();
                move(-1);
                break;
            case 'Tab':
                if (open)
                    tabOut(e, { refocus: false });
                break;
        }
    }
    function onSearchKeyDown(e) {
        switch (e.key) {
            case 'ArrowDown':
                e.preventDefault();
                move(1);
                break;
            case 'ArrowUp':
                e.preventDefault();
                move(-1);
                break;
            case 'Enter':
                // The list can sit inside a form: Enter toggles a row, never submits it.
                e.preventDefault();
                toggle(focusedIdx);
                break;
            case 'Escape':
                e.preventDefault();
                e.stopPropagation();
                close({ refocus: true });
                break;
            case 'Tab':
                tabOut(e, { refocus: true });
                break;
        }
    }
    function onClearKeyDown(e) {
        if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            close({ refocus: true });
        }
        else if (e.key === 'Tab') {
            if (e.shiftKey) {
                e.preventDefault();
                focusHome();
            }
            else {
                close({ refocus: true });
            }
        }
    }
    const activeDescendant = focusedIdx >= 0 && visible.length > 0 ? `${selectId}-option-${focusedIdx}` : undefined;
    const rows = visible.map((opt, i) => (_jsx(OptionRow, { id: `${selectId}-option-${i}`, indicator: "checkbox", selected: chosen.has(opt.value), focused: i === focusedIdx && !searchable, disabled: !!opt.disabled, className: searchable && i === focusedIdx ? SEARCH_HIGHLIGHT : undefined, onMouseDown: (e) => {
            e.preventDefault();
            setFocusedIdx(i);
            toggle(i);
        }, onMouseEnter: () => setFocusedIdx(i), children: _jsx(SelectOptionLabel, { option: opt }) }, opt.value)));
    const panel = placed
        ? createPortal(_jsxs("div", { ref: (node) => {
                panelRef.current = node;
            }, "data-ui": "multi-select-panel", className: PANEL_STACKED, style: position, children: [searchable && (_jsx(SelectSearchField, { inputRef: searchInputRef, dataUi: "multi-select-input", value: query, onChange: (next) => {
                        setQuery(next);
                        setFocusedIdx(0);
                    }, onKeyDown: onSearchKeyDown, placeholder: searchPlaceholder, listboxId: listboxId, activeDescendant: activeDescendant })), _jsx("ul", { ref: listRef, id: listboxId, role: "listbox", "aria-multiselectable": "true", "aria-label": ariaLabel, className: PANEL_LIST, children: rows }), renderPanelEmpty({ hasRows: visible.length > 0, message: emptyMessage }), footer && (_jsxs("div", { className: PANEL_FOOTER, "data-ui": "multi-select-footer", children: [_jsxs("span", { children: [picked.length, " selected"] }), showClear && (_jsx(TextLink, { ref: clearRef, "data-ui": "multi-select-clear", onMouseDown: (e) => e.preventDefault(), onClick: clear, onKeyDown: onClearKeyDown, children: clearLabel }))] }))] }), document.body)
        : null;
    const trigger = (_jsxs("button", { "data-ui": "multi-select-button", ref: triggerRef, type: "button", id: selectId, role: "combobox", "aria-haspopup": "listbox", "aria-expanded": open, "aria-controls": open ? listboxId : undefined, "aria-activedescendant": open && !searchable ? activeDescendant : undefined, "aria-required": required, "aria-invalid": invalid || undefined, "aria-label": ariaLabel, "aria-describedby": describedBy, "aria-labelledby": labelledBy ? `${labelledBy} ${selectId}-value` : undefined, "data-testid": testId, disabled: disabled, className: cn(TRIGGER, size === 'sm' && TRIGGER_SM, open && TRIGGER_OPEN, invalid && TRIGGER_INVALID, invalid && open && TRIGGER_INVALID_OPEN), onClick: () => (open ? close() : openPanel()), onKeyDown: onTriggerKeyDown, children: [_jsxs("span", { id: `${selectId}-value`, className: cn('select-value flex flex-1 min-w-0 gap-[var(--space-xs)] whitespace-nowrap', picked.length === 0 && 'select-placeholder [color:var(--color-text-muted)]'), children: [_jsx("span", { ref: labelRef, className: "min-w-0 overflow-hidden text-ellipsis", children: firstLabel }), picked.length > 1 && _jsxs("span", { className: "shrink-0 [color:var(--color-text-muted)]", children: ["+", picked.length - 1] })] }), _jsx(SelectChevron, { open: open })] }));
    return (_jsxs("div", { className: cn('multi-select relative block', className), "data-ui": "multi-select", "data-open": open || undefined, "data-disabled": disabled || undefined, "data-invalid": invalid || undefined, children: [disabled && disabledReason ? (
            // A disabled button fires no pointer events, so the tooltip sits on a full-width wrapper.
            _jsx(Tooltip, { label: disabledReason, children: _jsx("span", { className: "block", children: trigger }) })) : (_jsx(Tooltip, { label: picked.map((o) => o.label), wrap: true, disabled: open || !labelCut, children: trigger })), panel] }));
}
// Keep: lets Field / FormRow tie their label to this control (it forwards id and aria-describedby).
markLabellable(MultiSelect);
