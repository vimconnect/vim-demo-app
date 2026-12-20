import React from 'react';
import type { SelectOption } from './Select.js';
/**
 * Several values from one list — the design system's Multi-select section (vim-ai
 * `Design System.html` → Multi-select): `Select`'s trigger and panel, with a `Checkbox` at the start
 * of each row.
 *
 * Trigger: `Select`'s, at its two sizes (`size="sm"` is the toolbar filter chip). It reads the muted
 * `placeholder` while nothing is picked, the label when one is, and the first picked label (in
 * `options` order) then a muted "+N" when several are; while that label is cut, its tooltip lists
 * every picked label. `invalid`, `disabled` and `disabledReason` are `Select`'s.
 *
 * Panel: `Select`'s. A picked row is `Select`'s selected row with its box checked in place of the
 * trailing check. Picking a row (click, Space or Enter) toggles it and leaves the panel open; rows
 * keep their order. Past ~8 options it takes `Select`'s search pill. The footer (`footer`, on by
 * default) shows "N selected" and, while something is picked, a Clear text link that empties the
 * selection and keeps the panel open.
 *
 * Accessibility: the trigger is a `combobox` button (`aria-expanded`, `aria-haspopup="listbox"`), the
 * panel a `listbox` with `aria-multiselectable` of `option`s carrying `aria-selected`. Keyboard:
 * Enter/Space/ArrowDown open, arrows move, Enter/Space toggle, Escape closes, and Tab moves to Clear
 * when it shows, else closes.
 *
 * Hooks: `data-ui="multi-select"` (+ `data-open`, `data-disabled`, `data-invalid`) on the root,
 * `multi-select-button`, `multi-select-panel`, `multi-select-input`, `multi-select-clear`.
 */
export interface MultiSelectProps {
    options: SelectOption[];
    value: readonly string[];
    onChange: (value: string[]) => void;
    /** Names the empty state: "All providers" for a filter, "Pick providers…" in a form. */
    placeholder?: string;
    required?: boolean;
    disabled?: boolean;
    /** Why a disabled multi-select can't be used yet, as its tooltip. */
    disabledReason?: string;
    /** Applied to the root container (layout spacing such as `mb-4`). */
    className?: string;
    /** `sm`: the 24px toolbar filter chip. */
    size?: 'default' | 'sm';
    id?: string;
    /** Accessible name for a trigger with no visible `<label>`. */
    ariaLabel?: string;
    'aria-describedby'?: string;
    /** Ids of a visible label that names the trigger; the shown value is appended. */
    'aria-labelledby'?: string;
    /** Test hook, set on the trigger button. */
    'data-testid'?: string;
    /** A search field at the top of the open list. Default: on past `SEARCHABLE_FROM` options. */
    searchable?: boolean;
    /** The search field's placeholder and accessible name. Default "Type to filter…". */
    searchPlaceholder?: string;
    /** Shown in the panel when the search matches nothing. Default "No match.". */
    emptyMessage?: string;
    /** The "N selected" and Clear footer. Default on. */
    footer?: boolean;
    /** The footer's Clear label. Default "Clear". */
    clearLabel?: string;
    /** Error state: red stroke and ring. Also sets `aria-invalid`. `Field` sets both. */
    invalid?: boolean;
    'aria-invalid'?: React.AriaAttributes['aria-invalid'];
}
export declare function MultiSelect({ options, value, onChange, placeholder, required, disabled, disabledReason, className, size, id, ariaLabel, 'aria-describedby': describedBy, 'aria-labelledby': labelledBy, 'data-testid': testId, searchable: searchableProp, searchPlaceholder, emptyMessage, footer, clearLabel, invalid: invalidProp, 'aria-invalid': ariaInvalid, }: MultiSelectProps): React.JSX.Element;
