"use client";

import { useEffect, useRef, useState } from "react";

const THRESHOLD = 80; // px of (damped) pull needed to refresh

/** Pull down from the top of the page to refresh, like a native app. Works in Safari and from the Home Screen. */
export default function PullToRefresh({ onRefresh, busy }: { onRefresh: () => void; busy: boolean }) {
  const [pull, setPull] = useState(0);
  const start = useRef<number | null>(null);
  const pullRef = useRef(0);
  const busyRef = useRef(busy);
  busyRef.current = busy;

  useEffect(() => {
    const onStart = (e: TouchEvent) => {
      start.current = window.scrollY <= 0 && !busyRef.current ? e.touches[0].clientY : null;
    };
    const onMove = (e: TouchEvent) => {
      if (start.current == null) return;
      const dy = e.touches[0].clientY - start.current;
      if (dy <= 0 || window.scrollY > 0) {
        pullRef.current = 0;
        setPull(0);
        return;
      }
      const damped = Math.min(140, dy * 0.5);
      pullRef.current = damped;
      setPull(damped);
    };
    const onEnd = () => {
      if (pullRef.current >= THRESHOLD) onRefresh();
      start.current = null;
      pullRef.current = 0;
      setPull(0);
    };
    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: true });
    window.addEventListener("touchend", onEnd);
    window.addEventListener("touchcancel", onEnd);
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", onEnd);
    };
  }, [onRefresh]);

  if (pull <= 4) return null;
  const ready = pull >= THRESHOLD;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-30 flex justify-center" style={{ transform: `translateY(${Math.min(pull, 110)}px)` }} aria-hidden>
      <div className="flex items-center gap-2 rounded-full bg-ink-800/95 px-3.5 py-2 text-xs text-slate-200 shadow-xl ring-1 ring-white/10 backdrop-blur-xl">
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          style={{ transform: `rotate(${Math.min(pull / THRESHOLD, 1) * 270}deg)` }}
          className={ready ? "text-accent-300" : "text-slate-400"}
        >
          <path d="M20 12a8 8 0 11-2.3-5.7M20 4v5h-5" />
        </svg>
        {ready ? "Release to refresh" : "Pull to refresh"}
      </div>
    </div>
  );
}
