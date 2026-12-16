/** Side nav width, expanded and collapsed to its icon rail, and the top bar's height (DS → App shell). */
export const SIDE_NAV_WIDTH = 248;
export const SIDE_NAV_COLLAPSED_WIDTH = 72;
export const TOP_BAR_HEIGHT = 64;
/** How the side nav's width moves, and everything that follows it (top bar, backdrop, content). */
export const NAV_MOTION = 'motion-safe:[transition-duration:240ms] motion-safe:[transition-timing-function:cubic-bezier(0.4,0,0.2,1)]';
/** At this window width and under, a shell with `navDrawer` shows its side nav as a drawer. */
export const NAV_DRAWER_QUERY = '(max-width: 640px)';
