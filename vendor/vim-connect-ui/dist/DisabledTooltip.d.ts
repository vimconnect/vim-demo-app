import type { ReactElement } from 'react';
export interface DisabledTooltipProps {
    label: string;
    children: ReactElement;
    /** Let a long label run onto several lines (Tooltip's `wrap`). */
    wrap?: boolean;
    /** Classes for the wrapping span, which is the tooltip's anchor: position it, not the child. */
    className?: string;
}
/** Tooltip on a disabled control.
 *
 * Disabled native buttons don't reliably fire mouse/focus events across
 * browsers, so Tooltip (which clones its child to attach handlers) needs a
 * wrapping element it CAN attach to. */
export declare function DisabledTooltip({ label, children, wrap, className }: DisabledTooltipProps): import("react").JSX.Element;
