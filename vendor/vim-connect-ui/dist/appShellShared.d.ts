/** Side nav width, expanded and collapsed to its icon rail, and the top bar's height (DS → App shell). */
export declare const SIDE_NAV_WIDTH = 248;
export declare const SIDE_NAV_COLLAPSED_WIDTH = 72;
export declare const TOP_BAR_HEIGHT = 64;
/** How the side nav's width moves, and everything that follows it (top bar, backdrop, content). */
export declare const NAV_MOTION = "motion-safe:[transition-duration:240ms] motion-safe:[transition-timing-function:cubic-bezier(0.4,0,0.2,1)]";
/** At this window width and under, a shell with `navDrawer` shows its side nav as a drawer. */
export declare const NAV_DRAWER_QUERY = "(max-width: 640px)";
