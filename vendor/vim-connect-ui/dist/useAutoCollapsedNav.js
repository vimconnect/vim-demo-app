'use client';
import { useEffect, useState, useSyncExternalStore } from 'react';
/** At this width and under, the side nav folds to its icon rail. */
const AUTO_COLLAPSE_QUERY = '(max-width: 900px)';
function autoCollapseQuery() {
    return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia(AUTO_COLLAPSE_QUERY)
        : null;
}
function subscribe(onChange) {
    const query = autoCollapseQuery();
    query?.addEventListener('change', onChange);
    return () => query?.removeEventListener('change', onChange);
}
const isNarrow = () => autoCollapseQuery()?.matches ?? false;
const isNarrowOnServer = () => false;
/**
 * `AppShell`'s `navCollapsed` state, for the side nav's `onCollapsedChange`: folded on a window of
 * 900px or less, and following the window each time it crosses that width. A toggle between two
 * crossings stays until the next crossing. The server render is always unfolded.
 */
export function useAutoCollapsedNav() {
    const narrow = useSyncExternalStore(subscribe, isNarrow, isNarrowOnServer);
    const [collapsed, setCollapsed] = useState(narrow);
    useEffect(() => {
        setCollapsed(narrow);
    }, [narrow]);
    return [collapsed, setCollapsed];
}
