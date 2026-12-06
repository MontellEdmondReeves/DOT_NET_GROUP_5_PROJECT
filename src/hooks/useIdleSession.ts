import { useEffect, useRef, useState } from 'react';

interface UseIdleSessionOptions {
  enabled: boolean;
  pauseAfterMs?: number;
  signOutAfterMs?: number;
  onSignOut: () => void;
}

export function useIdleSession({
  enabled,
  pauseAfterMs = 5 * 60 * 1000,
  signOutAfterMs = 15 * 60 * 1000,
  onSignOut,
}: UseIdleSessionOptions) {
  const [isPaused, setIsPaused] = useState(false);
  const pauseTimer = useRef<number | null>(null);
  const signOutTimer = useRef<number | null>(null);

  useEffect(() => {
    if (!enabled) {
      setIsPaused(false);
      return;
    }

    const resetTimers = () => {
      setIsPaused(false);
      if (pauseTimer.current) window.clearTimeout(pauseTimer.current);
      if (signOutTimer.current) window.clearTimeout(signOutTimer.current);

      pauseTimer.current = window.setTimeout(() => {
        setIsPaused(true);
      }, pauseAfterMs);

      signOutTimer.current = window.setTimeout(() => {
        onSignOut();
      }, signOutAfterMs);
    };

    const events: (keyof WindowEventMap)[] = ['mousemove', 'keydown', 'touchstart', 'scroll'];
    events.forEach((ev) => window.addEventListener(ev, resetTimers, { passive: true }));
    resetTimers();

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, resetTimers));
      if (pauseTimer.current) window.clearTimeout(pauseTimer.current);
      if (signOutTimer.current) window.clearTimeout(signOutTimer.current);
    };
  }, [enabled, pauseAfterMs, signOutAfterMs, onSignOut]);

  return { isPaused };
}
