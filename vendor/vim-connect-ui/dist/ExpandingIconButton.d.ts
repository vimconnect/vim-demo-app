import React from 'react';
import { type ButtonProps, type ButtonVariant } from './Button.js';
export type ExpandingIconButtonVariant = ButtonVariant | 'tab';
export interface ExpandingIconButtonProps extends Omit<ButtonProps, 'iconOnly' | 'children' | 'aria-label' | 'color' | 'variant'> {
    /** Accessible name, and the text revealed when expanded. Short: "Apps". */
    label: string;
    /** A fuller accessible name when the visible label is short: "Open apps hub". */
    ariaLabel?: string;
    /** The 16px glyph (14px at `sm`). */
    icon: React.ReactNode;
    /**
     * Icon colour. Default inherits the variant foreground (`--color-cyan-text` on
     * ghost). Pass a CSS colour or a custom-property reference.
     */
    iconColor?: string;
    /** Force the label open (layout grows and pushes siblings). */
    expanded?: boolean;
    /** Optional selected / pressed — stays expanded and tinted. Sets `aria-pressed`. Not required. */
    selected?: boolean;
    /**
     * Button paint, or `tab` for Tab Button underline / active colours via
     * `tabButtonVariants` (`selected` → active). Default `ghost`.
     */
    variant?: ExpandingIconButtonVariant;
}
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
export declare const ExpandingIconButton: React.ForwardRefExoticComponent<ExpandingIconButtonProps & React.RefAttributes<HTMLButtonElement>>;
