"use client";

import { useRef, useState } from "react";

/**
 * A card carousel: the chosen card sits in the middle at full size, the next ones peek out smaller and
 * dimmer on each side. Swipe left/right, tap a side card, use the arrow keys or the dots to move.
 */
export function Carousel({ items, label }: { items: React.ReactNode[]; label: string }) {
  const [at, setAt] = useState(0);
  const start = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const go = (i: number) => setAt(Math.max(0, Math.min(items.length - 1, i)));

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label={label}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") go(at + 1);
        if (e.key === "ArrowLeft") go(at - 1);
      }}
      className="focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400/40 rounded-2xl"
    >
      <div
        className="relative grid select-none overflow-hidden py-1"
        style={{
          touchAction: "pan-y",
          // Soft fade at the left and right edges.
          maskImage: "linear-gradient(to right, transparent, black 7%, black 93%, transparent)",
          WebkitMaskImage: "linear-gradient(to right, transparent, black 7%, black 93%, transparent)",
        }}
        onDragStart={(e) => e.preventDefault()}
        onClickCapture={(e) => {
          // The click that ends a swipe shouldn't also open a link or pick a card.
          if (swiped.current) {
            swiped.current = false;
            e.preventDefault();
            e.stopPropagation();
          }
        }}
        onPointerDown={(e) => {
          start.current = { x: e.clientX, y: e.clientY };
          if (e.pointerType === "mouse") e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerCancel={() => (start.current = null)}
        onPointerUp={(e) => {
          const s = start.current;
          start.current = null;
          if (!s) return;
          const dx = e.clientX - s.x;
          swiped.current = Math.abs(dx) > 10;
          if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(e.clientY - s.y)) go(at + (dx < 0 ? 1 : -1));
        }}
      >
        {items.map((item, i) => {
          const off = i - at;
          const far = Math.abs(off);
          return (
            <div
              key={i}
              aria-hidden={off !== 0}
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${items.length}`}
              onClickCapture={(e) => {
                if (off !== 0) {
                  // A side card: bring it to the middle instead of following its links.
                  e.preventDefault();
                  e.stopPropagation();
                  go(i);
                }
              }}
              className={`col-start-1 row-start-1 mx-auto w-[min(82%,25rem)] rounded-2xl transition-all duration-500 ease-out ${off === 0 ? "bg-ink-900/35 shadow-[0_24px_60px_-24px_rgba(0,0,0,0.95)]" : "cursor-pointer"} ${far > 2 ? "pointer-events-none" : ""}`}
              style={{
                transform: `translateX(${off * 80}%) scale(${off === 0 ? 1 : far === 1 ? 0.86 : 0.74})`,
                // Glass: the middle card frosts whatever sits behind it; the cards behind are frosted themselves.
                backdropFilter: off === 0 ? "blur(30px) saturate(140%)" : undefined,
                WebkitBackdropFilter: off === 0 ? "blur(30px) saturate(140%)" : undefined,
                filter: off === 0 ? "none" : `blur(${far === 1 ? 2.5 : 4}px) brightness(${far === 1 ? 0.8 : 0.6})`,
                opacity: far === 0 ? 1 : far === 1 ? 0.7 : far === 2 ? 0.35 : 0,
                zIndex: 10 - far,
              }}
            >
              {item}
            </div>
          );
        })}
      </div>
      {items.length > 1 && (
        <div className="mt-2 flex items-center justify-center gap-3">
          <button type="button" onClick={() => go(at - 1)} disabled={at === 0} aria-label="Previous" className="px-2 text-slate-400 disabled:opacity-30">
            ‹
          </button>
          {items.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => go(i)}
              aria-label={`Show ${i + 1} of ${items.length}`}
              aria-current={i === at}
              className={`h-2 rounded-full transition-all ${i === at ? "w-5 bg-accent-400" : "w-2 bg-white/25"}`}
            />
          ))}
          <button type="button" onClick={() => go(at + 1)} disabled={at === items.length - 1} aria-label="Next" className="px-2 text-slate-400 disabled:opacity-30">
            ›
          </button>
        </div>
      )}
    </div>
  );
}
