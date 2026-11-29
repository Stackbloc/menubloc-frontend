// 2026-11-29 · a dish link (menu#menu-item-N) scrolls to the dish once it exists: the menu loads after the
// page, and a composed menu lays out after that. Runs again if the view changes; stops if the diner scrolls.
import { useEffect } from "react";

export default function useScrollToDish(deps) {
  useEffect(() => {
    const target = decodeURIComponent(window.location.hash.slice(1));
    if (!target.startsWith("menu-item-")) return undefined;
    let tries = 0;
    let lastTop = null;
    let steady = 0;
    const stop = () => window.clearInterval(timer);
    const timer = window.setInterval(() => {
      tries += 1;
      const el = document.getElementById(target);
      if (el && el.offsetHeight > 0) {
        const top = Math.round(el.getBoundingClientRect().top + window.scrollY);
        if (top !== lastTop) {
          lastTop = top;
          steady = 0;
          el.scrollIntoView({ block: "center" });
        } else if ((steady += 1) >= 6) stop(); // the page has settled
      }
      if (tries >= 60) stop();
    }, 250);
    window.addEventListener("wheel", stop, { once: true, passive: true });
    window.addEventListener("touchstart", stop, { once: true, passive: true });
    return () => {
      stop();
      window.removeEventListener("wheel", stop);
      window.removeEventListener("touchstart", stop);
    };
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
}
