/**
 * Who's Available pager (R-027): the cards, six to a page (3 x 2). One page is a plain grid; more than one is a swipe /
 * scroll-snap pager with page dots and previous / next buttons (so it works without touch). Many pages show "3 of 17"
 * instead of dots. The page height is fixed by its two rows, so the section never changes size while paging.
 */
import { useEffect, useRef, useState } from "react";
import AvailableCard from "./AvailableCard.jsx";
import { PAGER_CSS, sharedStyles as styles } from "./connectsShared.js";

const PAGE_SIZE = 6;
const chunk = (list, n) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n));

export default function CardPager({ people, tint }) {
  const pages = chunk(people, PAGE_SIZE);
  const ref = useRef(null);
  const [page, setPage] = useState(0);
  // While a button / dot is animating the scroll, the scroll events must not move the page back: Next / Previous always
  // advance from the page we are heading to.
  const target = useRef(0);
  const locked = useRef(false);
  const unlock = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const onScroll = () => {
      if (locked.current) return;
      const i = Math.round(el.scrollLeft / Math.max(1, el.clientWidth));
      target.current = i;
      setPage(i);
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, [pages.length]);
  const go = (i) => {
    const el = ref.current;
    const next = Math.max(0, Math.min(pages.length - 1, i));
    target.current = next;
    locked.current = true;
    clearTimeout(unlock.current);
    unlock.current = setTimeout(() => {
      locked.current = false;
    }, 800);
    setPage(next);
    if (el) el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" });
  };
  const grid = (list) => (
    <div style={styles.grid} className="wa-grid">
      {list.map((p) => <AvailableCard key={p.user_id} p={p} tint={tint} />)}
    </div>
  );
  if (pages.length <= 1) return grid(people);
  const many = pages.length > 7;
  const btn = (label, glyph, delta, off) => (
    <button type="button" onClick={() => go(target.current + delta)} disabled={off} aria-label={label} style={{ ...styles.pagerBtn, color: tint.color, opacity: off ? 0.35 : 1 }} data-testid={`whos-available-${label.toLowerCase().includes("next") ? "next" : "prev"}`}>
      {glyph}
    </button>
  );
  return (
    <div role="region" aria-roledescription="carousel" aria-label={`Connects with a vibe, page ${page + 1} of ${pages.length}`} data-testid="whos-available-pager">
      <style>{PAGER_CSS}</style>
      <div ref={ref} className="wa-pager" style={styles.pager}>
        {pages.map((list, i) => (
          <div key={i} role="group" aria-label={`Page ${i + 1} of ${pages.length}`} style={styles.pagerPage} data-testid={`whos-available-page-${i}`}>
            {grid(list)}
          </div>
        ))}
      </div>
      <div style={styles.dots} data-testid="whos-available-dots">
        {btn("Previous page", "‹", -1, page === 0)}
        {many ? (
          <span style={{ ...styles.pageText, color: tint.color }} data-testid="whos-available-page-label">{page + 1} of {pages.length}</span>
        ) : (
          pages.map((_, i) => (
            <button key={i} type="button" onClick={() => go(i)} aria-label={`Go to page ${i + 1}`} aria-current={i === page} data-testid={`whos-available-dot-${i}`} style={{ ...styles.pagerDot, background: i === page ? tint.color : `${tint.color}40` }} />
          ))
        )}
        {btn("Next page", "›", 1, page === pages.length - 1)}
      </div>
    </div>
  );
}
