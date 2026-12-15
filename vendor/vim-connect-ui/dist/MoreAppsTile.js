import { jsxs as _jsxs } from "react/jsx-runtime";
import React from 'react';
import { appIconBox } from './appIconShared.js';
import { cn } from './cn.js';
/** "+N" after the first two app or bundle icons in a cell, in the bundle tile's cyan. Nothing at 0. */
export const MoreAppsTile = React.forwardRef(function MoreAppsTile({ count, size = 'md', className, ...rest }, ref) {
    if (!Number.isFinite(count) || count <= 0)
        return null;
    return (_jsxs("span", { ref: ref, "data-ui": "more-apps-tile", className: cn(appIconBox(size), 'inline-flex shrink-0 items-center justify-center box-border', '[background:color-mix(in_srgb,var(--color-cyan)_15%,transparent)] border border-solid [border-color:var(--color-cyan-30)]', '[color:var(--color-cyan-text)] text-[11.5px] [font-weight:var(--font-semibold)] leading-none [font-variant-numeric:tabular-nums]', className), ...rest, children: ["+", count] }));
});
