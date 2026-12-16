'use client';
import { useEffect, useState } from 'react';
import { useMediaQuery } from './useMediaQuery.js';
/** At this width and under, the side nav folds to its icon rail. */
const AUTO_COLLAPSE_QUERY = '(max-width: 900px)';
/**
 * `AppShell`'s `navCollapsed` state, for the side nav's `onCollapsedChange`: folded on a window of
 * 900px or less, and following the window each time it crosses that width. A toggle between two
 * crossings stays until the next crossing. The server render is always unfolded.
 */
export function useAutoCollapsedNav() {
    const narrow = useMediaQuery(AUTO_COLLAPSE_QUERY);
    const [collapsed, setCollapsed] = useState(narrow);
    useEffect(() => {
        setCollapsed(narrow);
    }, [narrow]);
    return [collapsed, setCollapsed];
}
