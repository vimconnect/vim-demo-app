'use client';

import { useEffect, useRef, useState } from 'react';
import type { SaveStatus } from '@vim-connect/ui';
import { Autosaver, type SaveFn } from './autosave';

/**
 * One `Autosaver` for the component's lifetime. `save` may change between renders;
 * the latest one is used. A value still waiting is sent when the page is hidden
 * (the Console closing the settings frame).
 */
export function useAutosave<T>(save: SaveFn<T>) {
  const [status, setStatus] = useState<SaveStatus>('idle');
  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  });
  const [saver] = useState(() => new Autosaver<T>((value, options) => saveRef.current(value, options), setStatus));

  useEffect(() => {
    const onPageHide = () => saver.flush();
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      saver.dispose();
    };
  }, [saver]);

  return {
    status,
    schedule: (value: T, delayMs?: number) => saver.schedule(value, delayMs),
    cancel: () => saver.cancel(),
    retry: () => saver.retry(),
  };
}
