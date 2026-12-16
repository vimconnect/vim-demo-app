'use client';
import { useCallback, useSyncExternalStore } from 'react';
/** Whether `query` matches the window, following it as it changes. False on the server. */
export function useMediaQuery(query) {
    const subscribe = useCallback((onChange) => {
        const list = mediaQuery(query);
        list?.addEventListener('change', onChange);
        return () => list?.removeEventListener('change', onChange);
    }, [query]);
    return useSyncExternalStore(subscribe, () => mediaQuery(query)?.matches ?? false, () => false);
}
function mediaQuery(query) {
    return typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia(query) : null;
}
