import React from 'react';
export interface AccountPickerItem {
    id: string;
    /** The name shown, searched and read out. */
    name: string;
    /** Greyed but pickable (an account reached through another). */
    muted?: boolean;
    /** Greyed and not pickable; the keyboard skips it. */
    disabled?: boolean;
    /** Native title on the row. */
    title?: string;
}
export interface AccountPickerRowState {
    selected: boolean;
    /** The keyboard or pointer highlight. */
    focused: boolean;
    /** Closes the panel, e.g. before a row action opens a dialog. */
    close: () => void;
}
export interface AccountPickerProps {
    items: AccountPickerItem[];
    selectedId: string | null;
    onSelect: (id: string) => void;
    /** The trigger's accessible name. Default "Select account". */
    ariaLabel?: string;
    /** The trigger's text with nothing selected. Default "Select account". */
    placeholder?: string;
    /** The eyebrow over the search field. Default "Accounts". */
    heading?: string;
    /** The search field's placeholder and accessible name. Default "Search accounts...". */
    searchPlaceholder?: string;
    /** The panel's text when the search matches nothing. Default "No accounts found". */
    emptyMessage?: string;
    /** Called each time the panel opens (refetch the list in the background). */
    onOpen?: () => void;
    /** Badges after the selected name on the trigger. */
    triggerTrailing?: React.ReactNode;
    /** After the row's check: badges, a row action. Keep it to phrasing content. */
    renderTrailing?: (item: AccountPickerItem, state: AccountPickerRowState) => React.ReactNode;
    /** The row's label where it needs more than the name; wrap the name in `AccountPickerName`. */
    renderLabel?: (item: AccountPickerItem) => React.ReactNode;
    /** Props for each row's `<li>` (test hooks, key handling). */
    rowProps?: (item: AccountPickerItem) => React.LiHTMLAttributes<HTMLLIElement> & {
        'data-testid'?: string;
    };
    /** Test hook, set on the trigger. */
    'data-testid'?: string;
    /** The panel's narrowest width in px. Default 320. */
    minPanelWidth?: number;
    /** Each row's DOM id is this plus the item id. Default: unique per picker. */
    optionIdPrefix?: string;
}
/** A name that ellipsizes and shows the full name in the shared Tooltip only while it is clipped. */
export declare function AccountPickerName({ name, className }: {
    name: string;
    className?: string;
}): React.JSX.Element;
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
export declare function AccountPicker({ items, selectedId, onSelect, ariaLabel, placeholder, heading, searchPlaceholder, emptyMessage, onOpen, triggerTrailing, renderTrailing, renderLabel, rowProps, 'data-testid': testId, minPanelWidth, optionIdPrefix, }: AccountPickerProps): React.JSX.Element;
