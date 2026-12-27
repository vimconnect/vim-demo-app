'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from 'react';
import { appIconFallback, isRenderableIconUrl } from '@vim-connect/runtime-types/app-icon';
import { cn } from './cn.js';
import { cva } from 'class-variance-authority';
import { appIconVariants } from './appIconShared.js';
const badgeVariants = cva([
    'absolute right-[-2px] bottom-[-2px] flex items-center justify-center rounded-[var(--radius-full)]',
    '[box-shadow:0_0_0_2px_var(--color-bg-card)] [background:var(--color-cyan-text)] [color:var(--color-bg-card)]',
    '[&_svg]:pointer-events-none [&_svg]:shrink-0',
], {
    variants: {
        size: {
            xs: 'size-[10px] [&_svg]:size-[7px]',
            sm: 'size-[12px] [&_svg]:size-[8px]',
            md: 'size-[16px] [&_svg]:size-[10px]',
            lg: 'size-[20px] [&_svg]:size-[12px]',
            xl: 'size-[24px] [&_svg]:size-[14px]',
            '2xl': 'size-[28px] [&_svg]:size-[16px]',
        },
    },
});
/**
 * App icon — a marketplace app's own icon on its white plate, or, when it has
 * none (or the image fails), its initials on a flat colour picked from the APP id.
 *
 * The one rule for every surface that lists apps (cards, tables, headers, modals,
 * the dashboard strip). The fallback comes from `appIconFallback` in
 * `@vim-connect/runtime-types/app-icon` (its `solid` colour: the same hue the
 * extension Hub's gradient uses), so one app is one colour everywhere — as long as every caller seeds it
 * with the APP id, never an installation or version id.
 *
 * The image sits on a fixed white plate (`--app-icon-plate`) in both themes:
 * most app icons are flat art drawn on a transparent canvas for a light
 * backdrop, and the DS rule is to show them as-is — never inverted or recoloured.
 *
 * Six sizes, all rounded by the same share of their width (`--radius-app-icon`,
 * 31.25%: the extension hub's plate), so the icon is one shape everywhere. `ring` adds a 2px ring in the card colour, for icons that
 * overlap in a stack.
 *
 * Decorative by default (`aria-hidden`), since the app's name almost always sits
 * beside it. Pass `label` when it stands alone and should be announced. `badge`
 * pins a small mark on its corner, outside the tile, so the tile's clip never cuts it;
 * with a badge, `className`, `style` and other attributes go on the outer wrapper.
 *
 * Classes mean the same in Tailwind v3 and v4: arbitrary values on DS tokens only
 * and no `!` important marker.
 */
export function AppIcon({ badge, size = 'md', ...props }) {
    if (badge == null)
        return _jsx(AppIconTile, { size: size, ...props });
    // The outermost element sits in the layout, so it takes the caller's class, style and attributes.
    const { name, appId, src, ring, label, loading, className, ...outer } = props;
    const tile = _jsx(AppIconTile, { size: size, name: name, appId: appId, src: src, ring: ring, label: label, loading: loading });
    return (_jsxs("span", { ...outer, "data-ui": "app-icon-badged", className: cn('relative inline-flex shrink-0 align-middle', className), children: [tile, _jsx("span", { "data-ui": "app-icon-badge", "aria-hidden": "true", className: badgeVariants({ size }), children: badge })] }));
}
function AppIconTile({ name, appId, src, size = 'md', ring = false, label, loading = 'lazy', className, style, ...rest }) {
    // Remember WHICH src failed, so a new src gets its own try.
    const [failedSrc, setFailedSrc] = useState(null);
    const showImage = isRenderableIconUrl(src) && failedSrc !== src;
    const a11y = label
        ? { role: 'img', 'aria-label': label }
        : { 'aria-hidden': true };
    if (showImage) {
        return (_jsx("span", { "data-ui": "app-icon", className: cn(appIconVariants({ size, ring }), '[background:var(--app-icon-plate,#ffffff)]', 
            // Hairline edge so a white icon still reads as a tile on a white card.
            "after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:content-[''] after:[box-shadow:inset_0_0_0_1px_var(--color-border-medium)]", className), style: style, ...a11y, ...rest, children: _jsx("img", { src: src, alt: "", className: "block size-full object-cover", referrerPolicy: "no-referrer", loading: loading, onError: () => setFailedSrc(src) }) }));
    }
    const { initials, solid } = appIconFallback(appId, name);
    return (_jsx("span", { "data-ui": "app-icon", "data-fallback": "", className: cn(appIconVariants({ size, ring }), className), style: { background: solid, ...style }, ...a11y, ...rest, children: size === 'xs' ? initials.slice(0, 1) : initials }));
}
