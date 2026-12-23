import { useEffect, useRef, useState } from 'react';

export type SaveStatus = 'saved' | 'pending' | 'saving' | 'error';

/**
 * Calls `save(value)` once edits have paused for `delayMs`.
 * Pending edits are also sent when the editor closes, so nothing is lost.
 */
export function useAutosave<T>(value: T, version: number, save: (value: T) => Promise<unknown>, delayMs = 1000) {
  const [status, setStatus] = useState<SaveStatus>('saved');
  const latest = useRef({ value, version, save, savedVersion: version });
  latest.current.value = value;
  latest.current.version = version;
  latest.current.save = save;

  useEffect(() => {
    if (version === latest.current.savedVersion) return;
    setStatus('pending');
    const timer = setTimeout(async () => {
      const sending = latest.current.version;
      setStatus('saving');
      try {
        await latest.current.save(latest.current.value);
        latest.current.savedVersion = sending;
        setStatus(latest.current.version === sending ? 'saved' : 'pending');
      } catch {
        setStatus('error');
      }
    }, delayMs);
    return () => clearTimeout(timer);
  }, [version, delayMs]);

  // Leaving the page with unsaved edits: send them now.
  useEffect(
    () => () => {
      const l = latest.current;
      if (l.version !== l.savedVersion) void l.save(l.value).catch(() => {});
    },
    [],
  );

  return status;
}
