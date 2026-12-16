'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import React, { createContext, useCallback, useEffect, useRef, useState } from 'react';
import { cn } from './cn.js';
import { NAV_DRAWER_QUERY, NAV_MOTION, SIDE_NAV_COLLAPSED_WIDTH, SIDE_NAV_WIDTH, TOP_BAR_HEIGHT } from './appShellShared.js';
import { Scrim } from './Scrim.js';
import { useFloatingLayer } from './floatingLayers.js';
import { useMediaQuery } from './useMediaQuery.js';
/** The shell's `navCollapsed`, so a `SideNav` inside it follows without being told twice. */
export const AppShellNavContext = createContext(undefined);
export const AppShellNavDrawerContext = createContext(null);
/** Registers a control that opens the drawer; the shell makes the nav a drawer only while one is mounted. Returns the unregister. */
export const AppShellNavDrawerOpenerContext = createContext(null);
/**
 * App shell (DS → App shell): the product frame. A fixed side nav on the left, an optional fixed top bar
 * across the rest, and `<main>` as the page's own scrollport below it, so a table or sticky bar sizes
 * against the viewport. Publishes `--app-shell-nav-width` and `--app-shell-top-bar-height` for anything
 * that has to line up with the frame.
 *
 * With `navDrawer` on a phone-width window the nav width is 0 and the nav is a drawer.
 *
 * Hooks: `data-ui="app-shell"` (+ `data-nav-collapsed`, `data-nav-drawer`), `app-shell-nav`
 * (+ `data-open`), `app-shell-nav-scrim`, `app-shell-main`.
 */
export function AppShell({ sideNav, navCollapsed = false, navDrawer = true, topBar, backdrop, banner, mainId, className, children }) {
    const phone = useMediaQuery(NAV_DRAWER_QUERY);
    const [openers, setOpeners] = useState(0);
    const registerOpener = useCallback(() => {
        setOpeners((n) => n + 1);
        return () => setOpeners((n) => n - 1);
    }, []);
    const drawer = !!sideNav && navDrawer && phone && openers > 0;
    const [drawerOpen, setDrawerOpen] = useState(false);
    const open = drawer && drawerOpen;
    const navRef = useRef(null);
    const returnFocus = useRef(null);
    const layer = useFloatingLayer(open, (node) => !!navRef.current?.contains(node));
    const setOpen = useCallback((next) => {
        if (next && document.activeElement instanceof HTMLElement)
            returnFocus.current = document.activeElement;
        setDrawerOpen(next);
    }, []);
    useEffect(() => {
        if (!drawer)
            setDrawerOpen(false);
    }, [drawer]);
    useEffect(() => {
        if (!open)
            return;
        navRef.current?.querySelector('a[href], button:not([disabled])')?.focus({ preventScroll: true });
        const onKeyDown = (e) => {
            if (e.key !== 'Escape' || e.defaultPrevented || !layer.isTop())
                return;
            e.preventDefault();
            setDrawerOpen(false);
        };
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('keydown', onKeyDown);
            const target = returnFocus.current;
            returnFocus.current = null;
            if (target?.isConnected && navRef.current?.contains(document.activeElement))
                target.focus({ preventScroll: true });
        };
    }, [open, layer]);
    const navWidth = !sideNav || drawer ? 0 : navCollapsed ? SIDE_NAV_COLLAPSED_WIDTH : SIDE_NAV_WIDTH;
    const vars = {
        '--app-shell-nav-width': `${navWidth}px`,
        '--app-shell-top-bar-height': topBar ? `${TOP_BAR_HEIGHT}px` : '0px',
    };
    const follow = NAV_MOTION;
    const drawerContext = React.useMemo(() => (drawer ? { open, setOpen } : null), [drawer, open, setOpen]);
    return (_jsx(AppShellNavContext.Provider, { value: sideNav ? navCollapsed : undefined, children: _jsx(AppShellNavDrawerOpenerContext.Provider, { value: registerOpener, children: _jsx(AppShellNavDrawerContext.Provider, { value: drawerContext, children: _jsxs("div", { "data-ui": "app-shell", "data-nav-collapsed": (navCollapsed && !drawer) || undefined, "data-nav-drawer": drawer || undefined, style: vars, className: cn('min-h-screen', className), children: [open && _jsx(Scrim, { "data-ui": "app-shell-nav-scrim", className: "z-[45]", onDismiss: () => setDrawerOpen(false) }), sideNav && (_jsx("div", { ref: navRef, "data-ui": "app-shell-nav", "data-open": open || undefined, inert: drawer && !open, className: cn('fixed inset-y-0 left-0', drawer && [
                                'z-50 max-w-[85vw] [transition-property:transform,box-shadow]',
                                open ? 'translate-x-0 [box-shadow:var(--shadow-md)]' : '-translate-x-full',
                                follow,
                            ], !drawer && 'z-40'), children: sideNav })), topBar && (_jsx("div", { className: cn('fixed right-0 top-0 z-[35] h-[var(--app-shell-top-bar-height)] [left:var(--app-shell-nav-width)] [transition-property:left]', follow), children: topBar })), backdrop && (_jsx("div", { "aria-hidden": "true", "data-ui": "app-shell-backdrop", className: cn('pointer-events-none fixed inset-y-0 right-0 z-0 [left:var(--app-shell-nav-width)] [transition-property:left]', follow), children: backdrop })), _jsxs("div", { className: cn('relative z-[1] flex h-dvh flex-col overflow-hidden', 'pl-[var(--app-shell-nav-width)] pt-[var(--app-shell-top-bar-height)] [transition-property:padding-left]', follow), children: [banner, _jsx("main", { role: "main", id: mainId, "data-ui": "app-shell-main", className: "min-h-0 min-w-0 flex-1 overflow-y-auto", children: children })] })] }) }) }) }));
}
