import React from 'react';
/** The shell's `navCollapsed`, so a `SideNav` inside it follows without being told twice. */
export declare const AppShellNavContext: React.Context<boolean | undefined>;
/** The side nav's drawer, while the shell shows it as one; `null` otherwise. */
export interface AppShellNavDrawer {
    open: boolean;
    setOpen: (open: boolean) => void;
}
export declare const AppShellNavDrawerContext: React.Context<AppShellNavDrawer | null>;
/** Registers a control that opens the drawer; the shell makes the nav a drawer only while one is mounted. Returns the unregister. */
export declare const AppShellNavDrawerOpenerContext: React.Context<(() => () => void) | null>;
export interface AppShellProps {
    /** The `SideNav`. Omit for a page with only a top bar; the content then starts at the left edge. */
    sideNav?: React.ReactNode;
    /** Whether the side nav is collapsed to its icon rail; the top bar and content follow its width. */
    navCollapsed?: boolean;
    /**
     * At 640px of window and under, the side nav leaves the frame and the `TopBar` shows a menu button
     * that opens it, expanded, as a drawer over the page. A pick, the scrim or Escape closes it. Default
     * true; the nav stays in the frame until a `TopBar` (the control that opens it) is mounted inside the shell.
     */
    navDrawer?: boolean;
    /** The `TopBar`, fixed above the content column. Omit for a product with no top bar. */
    topBar?: React.ReactNode;
    /** A decorative layer behind the content, sized to the content column (it follows the nav as it collapses). */
    backdrop?: React.ReactNode;
    /** A `Banner` across the content column, under the top bar and above the page; it doesn't scroll with the page. */
    banner?: React.ReactNode;
    /** `id` on `<main>`, the page's scrollport. */
    mainId?: string;
    className?: string;
    children: React.ReactNode;
}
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
export declare function AppShell({ sideNav, navCollapsed, navDrawer, topBar, backdrop, banner, mainId, className, children }: AppShellProps): React.JSX.Element;
