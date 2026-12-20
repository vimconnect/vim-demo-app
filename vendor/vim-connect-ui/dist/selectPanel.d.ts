import React from 'react';
/**
 * Select's panel (vim-ai DS → Select): the floating surface, its search pill, its empty line, its
 * chevron, and the open / place / dismiss behaviour behind them. `Select` and `MultiSelect` both draw
 * their panel from here, so the two cannot drift.
 */
/** Past this many options a Select is searchable unless `searchable={false}` (DS: past ~8). */
export declare const SEARCHABLE_FROM = 9;
/** The footer under the rows (MultiSelect's "N selected" and Clear). Its height is `FOOTER_BLOCK`: change both together. */
export declare const PANEL_FOOTER: string;
export declare const PANEL: string;
/** A panel holding more than the rows (a search pill, a footer): the rows scroll, the rest stays in view. */
export declare const PANEL_STACKED: string;
export declare const PANEL_LIST = "m-0 min-h-0 flex-1 list-none overflow-y-auto p-0";
/** The searchable panel's keyboard highlight, drawn over the selected tint too (DS). */
export declare const SEARCH_HIGHLIGHT = "[background:var(--color-bg-secondary)] [box-shadow:inset_0_0_0_1px_var(--color-cyan-30)]";
export interface SelectSearchFieldProps {
    inputRef: React.Ref<HTMLInputElement>;
    value: string;
    onChange: (value: string) => void;
    onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => void;
    /** The placeholder and the accessible name. */
    placeholder: string;
    listboxId: string;
    activeDescendant?: string;
    dataUi: string;
}
/** The search pill at the top of a searchable panel. */
export declare function SelectSearchField({ inputRef, value, onChange, onKeyDown, placeholder, listboxId, activeDescendant, dataUi }: SelectSearchFieldProps): React.JSX.Element;
/** Whether a picker is in error: its `invalid` prop, or `aria-invalid` on its own. */
export declare const isInvalid: (invalid: boolean, ariaInvalid: React.AriaAttributes["aria-invalid"]) => boolean;
/** An option's text in a row: its label (or `labelNode`), and its muted `description` line under it. */
export declare function SelectOptionLabel({ option }: {
    option: {
        label: string;
        labelNode?: React.ReactNode;
        description?: string;
    };
}): React.JSX.Element;
/** The options whose label or description holds `query`, ignoring case; all of them while it is blank. */
export declare function filterOptions<T extends {
    label: string;
    description?: string;
}>(options: T[], query: string): T[];
/** The panel's line when it has no row to show: a spinner while `loading`, else `message`; null when there are rows. */
export declare function renderPanelEmpty({ loading, hasRows, message }: {
    loading?: boolean;
    hasRows: boolean;
    message: string;
}): React.ReactNode;
/** The trigger's chevron; it turns over while the panel is open. */
export declare function SelectChevron({ open }: {
    open: boolean;
}): React.JSX.Element;
export interface UseSelectPanelOptions {
    triggerRef: React.RefObject<HTMLButtonElement | null>;
    optionCount: number;
    searchable: boolean;
    /** The panel has a footer under the rows; the rows keep the height they would have without it. */
    footer?: boolean;
    /** The keyboard-highlighted row, kept in view by scrolling the list only. */
    focusedIdx: number;
    /** Runs each time the panel closes, however it closed. */
    onClose?: () => void;
}
/**
 * The panel's open state, its fixed placement beside the trigger (flipped above when there's no room
 * below), and its dismissal: a press outside it, or a page scroll that carries the trigger away.
 * While open it joins the floating-layer stack and focuses the search field, if it has one.
 */
export declare function useSelectPanel({ triggerRef, optionCount, searchable, footer, focusedIdx, onClose }: UseSelectPanelOptions): {
    open: boolean;
    placed: boolean;
    position: React.CSSProperties | undefined;
    panelRef: React.RefObject<HTMLElement | null>;
    listRef: React.RefObject<HTMLUListElement | null>;
    searchInputRef: React.RefObject<HTMLInputElement | null>;
    show: () => void;
    close: ({ refocus }?: {
        refocus?: boolean;
    }) => void;
};
