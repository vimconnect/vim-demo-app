import { jsx as _jsx } from "react/jsx-runtime";
import { Tooltip } from './Tooltip.js';
import { cn } from './cn.js';
/** Tooltip on a disabled control.
 *
 * Disabled native buttons don't reliably fire mouse/focus events across
 * browsers, so Tooltip (which clones its child to attach handlers) needs a
 * wrapping element it CAN attach to. */
export function DisabledTooltip({ label, children, wrap, className }) {
    return (_jsx(Tooltip, { label: label, wrap: wrap, children: _jsx("span", { className: cn('inline-block', className), children: children }) }));
}
