"use client";

import { useEffect, useRef } from "react";

type LivePollOptions = {
  intervalMs?: number;
  enabled?: boolean;
};

/**
 * Polls while the tab is visible and focused. Skips overlapping runs and
 * immediately refreshes once when the tab becomes active again.
 */
export function useLivePoll(
  callback: () => void | Promise<void>,
  { intervalMs = 6000, enabled = true }: LivePollOptions = {},
) {
  const callbackRef = useRef(callback);

  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  useEffect(() => {
    if (!enabled) return;

    let timer: number | null = null;
    let inFlight = false;
    let disposed = false;

    const clear = () => {
      if (timer !== null) {
        window.clearInterval(timer);
        timer = null;
      }
    };

    const tick = async () => {
      if (disposed || inFlight || document.hidden) return;
      inFlight = true;
      try {
        await callbackRef.current();
      } catch {
        // The next tick will retry.
      } finally {
        inFlight = false;
      }
    };

    const start = () => {
      clear();
      if (!document.hidden) {
        timer = window.setInterval(() => void tick(), intervalMs);
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        clear();
      } else {
        void tick();
        start();
      }
    };

    const onFocus = () => {
      if (!document.hidden) void tick();
    };

    start();
    void tick();
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("focus", onFocus);

    return () => {
      disposed = true;
      clear();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("focus", onFocus);
    };
  }, [enabled, intervalMs]);
}
