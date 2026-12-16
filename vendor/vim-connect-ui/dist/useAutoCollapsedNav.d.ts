/**
 * `AppShell`'s `navCollapsed` state, for the side nav's `onCollapsedChange`: folded on a window of
 * 900px or less, and following the window each time it crosses that width. A toggle between two
 * crossings stays until the next crossing. The server render is always unfolded.
 */
export declare function useAutoCollapsedNav(): [collapsed: boolean, setCollapsed: (collapsed: boolean) => void];
