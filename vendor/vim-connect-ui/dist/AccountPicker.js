'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { cn } from './cn.js';
import { OptionRow } from './OptionRow.js';
import { SelectChevron, SelectSearchField, useSelectPanel } from './selectPanel.js';
import { selectTriggerClassName } from './selectTrigger.js';
import { TruncatedText } from './TruncatedText.js';
const PANEL_EDGE = 8;
/** The hook's placement, widened to `minPanelWidth` and kept inside the window. */
function panelStyle(position, minPanelWidth) {
    const room = window.innerWidth - 2 * PANEL_EDGE;
    const width = Math.min(Math.max(Number(position.width), minPanelWidth), room);
    const left = Math.max(PANEL_EDGE, Math.min(Number(position.left), window.innerWidth - PANEL_EDGE - width));
    return { ...position, width, left };
}
const PANEL = [
    'flex flex-col overflow-hidden rounded-[var(--radius-xl)] [background:var(--color-bg-primary)]',
    '[box-shadow:var(--glass-shadow-raised)]',
].join(' ');
const EYEBROW = [
    'shrink-0 px-[var(--space-md)] pt-[var(--space-sm)] [font-family:var(--font-sans)] text-[length:var(--text-2xs)]',
    '[font-weight:var(--font-semibold)] uppercase tracking-[0.12em] [color:var(--color-text-muted)]',
].join(' ');
const LIST = [
    'm-0 min-h-0 flex-1 list-none overflow-y-auto p-[var(--space-xs)]',
    '[&::-webkit-scrollbar]:w-[4px] [&::-webkit-scrollbar-track]:[background:transparent]',
    '[&::-webkit-scrollbar-thumb]:[background:var(--glass-border-base)] [&::-webkit-scrollbar-thumb]:rounded-[var(--radius-full)]',
].join(' ');
const NAME = 'block min-w-0 flex-1 overflow-hidden text-ellipsis whitespace-nowrap';
/** A name that ellipsizes and shows the full name in the shared Tooltip only while it is clipped. */
export function AccountPickerName({ name, className }) {
    return _jsx(TruncatedText, { text: name, className: cn(NAME, className) });
}
/**
 * The account picker (DS → Select, searchable panel): a pill trigger that opens a floating panel
 * with an eyebrow, a search field and a listbox, the current row ticked. Keyboard: the search
 * field takes ↑ ↓ Enter Esc; the trigger opens on Enter, ↑ and ↓. Names that don't fit ellipsize
 * and reveal the full name in a Tooltip. The Console's account switcher, Control Tower's tenant
 * switcher and the Sandbox EHR's account switcher are all this component; a product adds its
 * badges and actions through `renderTrailing` and `triggerTrailing`.
 *
 * Hooks: `data-ui="account-picker"` (trigger), `account-picker-panel`, `account-picker-search`.
 */
export function AccountPicker({ items, selectedId, onSelect, ariaLabel = 'Select account', placeholder = 'Select account', heading = 'Accounts', searchPlaceholder = 'Search accounts...', emptyMessage = 'No accounts found', onOpen, triggerTrailing, renderTrailing, renderLabel, rowProps, 'data-testid': testId, minPanelWidth = 320, optionIdPrefix, }) {
    const [query, setQuery] = useState('');
    const [focusedIdx, setFocusedIdx] = useState(-1);
    const triggerRef = useRef(null);
    const listboxId = `${useId()}-listbox`;
    const optionId = (id) => `${optionIdPrefix ?? `${listboxId}-`}${id}`;
    const selected = items.find((i) => i.id === selectedId) ?? null;
    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();
        return q ? items.filter((i) => i.name.toLowerCase().includes(q)) : items;
    }, [items, query]);
    const pickable = (i) => i >= 0 && i < filtered.length && !filtered[i].disabled;
    const { open, placed, position, panelRef, listRef, searchInputRef, show, close } = useSelectPanel({
        triggerRef,
        optionCount: filtered.length,
        searchable: true,
        focusedIdx,
        onClose: () => setQuery(''),
    });
    const openPanel = () => {
        setQuery('');
        setFocusedIdx(items.findIndex((i) => i.id === selectedId));
        show();
        onOpen?.();
    };
    const closePanel = () => close();
    useEffect(() => {
        if (!open)
            return;
        const at = filtered.findIndex((i) => i.id === selectedId);
        setFocusedIdx(at >= 0 ? at : filtered.findIndex((i) => !i.disabled));
    }, [filtered, open, selectedId]);
    const step = (from, dir) => {
        for (let i = from + dir; i >= 0 && i < filtered.length; i += dir)
            if (!filtered[i].disabled)
                return i;
        return from;
    };
    const onKeyDown = (e) => {
        switch (e.key) {
            case 'Enter':
                e.preventDefault();
                if (!open)
                    openPanel();
                else if (pickable(focusedIdx)) {
                    onSelect(filtered[focusedIdx].id);
                    closePanel();
                }
                break;
            case 'Escape':
                close({ refocus: true });
                break;
            case 'ArrowDown':
                e.preventDefault();
                if (!open)
                    openPanel();
                else
                    setFocusedIdx((i) => step(i, 1));
                break;
            case 'ArrowUp':
                e.preventDefault();
                if (!open)
                    openPanel();
                else
                    setFocusedIdx((i) => step(i, -1));
                break;
            case 'Tab':
                closePanel();
                break;
        }
    };
    const panel = placed && position
        ? createPortal(_jsxs("div", { ref: (node) => {
                panelRef.current = node;
            }, "data-ui": "account-picker-panel", className: PANEL, style: panelStyle(position, minPanelWidth), children: [_jsx("div", { className: EYEBROW, "aria-hidden": "true", children: heading }), _jsx("div", { className: "shrink-0 p-[var(--space-xs)] [&>div]:mb-0", children: _jsx(SelectSearchField, { inputRef: searchInputRef, value: query, onChange: setQuery, onKeyDown: onKeyDown, placeholder: searchPlaceholder, listboxId: listboxId, activeDescendant: pickable(focusedIdx) ? optionId(filtered[focusedIdx].id) : undefined, dataUi: "account-picker-search" }) }), _jsx("ul", { ref: listRef, id: listboxId, role: "listbox", "aria-label": ariaLabel, className: LIST, children: filtered.length === 0 ? (_jsx("li", { className: "px-[var(--space-md)] py-[var(--space-sm)] text-center text-[length:var(--text-lg)] [color:var(--color-text-muted)]", children: emptyMessage })) : (filtered.map((item, i) => {
                        const state = { selected: item.id === selectedId, focused: i === focusedIdx, close: closePanel };
                        const extra = rowProps?.(item);
                        return (_jsx(OptionRow, { id: optionId(item.id), selected: state.selected, focused: state.focused, muted: item.muted, disabled: item.disabled, title: item.title, onMouseDown: (e) => {
                                e.preventDefault();
                                if (item.disabled)
                                    return;
                                onSelect(item.id);
                                closePanel();
                            }, onMouseEnter: () => !item.disabled && setFocusedIdx(i), trailing: renderTrailing?.(item, state), ...extra, children: renderLabel ? renderLabel(item) : _jsx(AccountPickerName, { name: item.name }) }, item.id));
                    })) })] }), document.body)
        : null;
    return (_jsxs(_Fragment, { children: [_jsxs("button", { ref: triggerRef, type: "button", role: "combobox", "aria-haspopup": "listbox", "aria-expanded": open, "aria-controls": open ? listboxId : undefined, "aria-label": ariaLabel, "data-ui": "account-picker", "data-testid": testId, onClick: () => (open ? closePanel() : openPanel()), onKeyDown: onKeyDown, className: selectTriggerClassName({ open }), children: [selected ? _jsx(AccountPickerName, { name: selected.name }) : _jsx("span", { className: NAME, children: placeholder }), triggerTrailing, _jsx(SelectChevron, { open: open })] }), panel] }));
}
