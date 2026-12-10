// Keeps the header, the Pantry title and the pantry edit tools on screen while scrolling.
// Their heights change with screen width, so they are measured here instead of written into the CSS.

// What each area is allowed to do:
//   "always"   - the header: never scrolls away
//   "keep"     - the pantry edit tools: always pinned, scrolls inside itself if too tall
//   "optional" - the Pantry title: pinned only if there is room
export type PinKind = "always" | "keep" | "optional";
export type Area = { kind: PinKind; height: number };
export type Place = { top: number | null; maxHeight: number | null }; // top null = scrolls with the page

const SHARE = 0.4; // the title is pinned only if everything fits in 40% of the window
const KEEP_SHARE = 0.5; // a little more while the edit tools are pinned
const KEEP_BOTTOM = 0.8; // the edit tools never reach below 80% of the window
const KEEP_MIN = 60; // but are never shorter than one row of buttons (zoomed or very short windows)

// The stacking rules. "areas" are in page order; the result is in the same order.
export function stack(areas: Area[], viewport: number): Place[] {
  const always = areas.reduce((sum, a) => sum + (a.kind === "always" ? a.height : 0), 0);
  const keepMax = Math.max(Math.round(viewport * KEEP_BOTTOM - always), KEEP_MIN);
  const keep = areas.reduce((sum, a) => sum + (a.kind === "keep" ? Math.min(a.height, keepMax) : 0), 0);
  const limit = viewport * (keep > 0 ? KEEP_SHARE : SHARE);
  let needed = always + keep; // space already spoken for
  let top = 0;
  return areas.map((a) => {
    let height = a.height;
    if (a.kind === "optional") {
      if (needed + height > limit) return { top: null, maxHeight: null };
      needed += height;
    }
    if (a.kind === "keep") height = Math.min(height, keepMax);
    const place = { top, maxHeight: a.kind === "keep" ? keepMax : null };
    top += height;
    return place;
  });
}

const areas = new Map<HTMLElement, PinKind>();
let probe: HTMLElement | null = null;

// The window height with a phone's address bar showing (CSS "svh"). It does not change when the bar
// slides away, so areas don't flip between pinned and unpinned mid-scroll.
function viewportHeight() {
  if (!probe) {
    probe = document.createElement("div");
    probe.style.cssText = "position:fixed;top:0;left:0;width:0;height:100svh;visibility:hidden;pointer-events:none";
    document.body.appendChild(probe);
  }
  return probe.offsetHeight || window.innerHeight; // old browsers without svh
}

function update() {
  const topDown = [...areas].sort(([a], [b]) =>
    a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);
  // scrollHeight is the full height, even while the tools are capped.
  const measured = topDown.map(([el, kind]) => ({
    kind, height: kind === "keep" ? el.scrollHeight : el.getBoundingClientRect().height,
  }));
  let used = 0;
  stack(measured, viewportHeight()).forEach(({ top, maxHeight }, i) => {
    const el = topDown[i][0];
    el.toggleAttribute("data-unpinned", top === null);
    el.style.top = top === null ? "" : `${top}px`;
    el.style.maxHeight = maxHeight === null ? "" : `${maxHeight}px`;
    if (top !== null) used = top + Math.min(measured[i].height, maxHeight ?? Infinity);
  });
  // So keyboard focus and in-page scrolling stop below the pinned areas, not under them (see styles.css).
  document.documentElement.style.setProperty("--pinned-height", `${used ? used + 8 : 0}px`);
}

// Pin one element. Returns the function that undoes it (for useEffect cleanup).
export function pin(el: HTMLElement, kind: PinKind) {
  areas.set(el, kind);
  // Re-measure when a height changes. Without ResizeObserver, only on window resize.
  const watcher = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
  watcher?.observe(el, { box: "border-box" });
  // A capped box keeps its size when its content grows, so watch the content too.
  if (kind === "keep") for (const child of el.children) watcher?.observe(child, { box: "border-box" });
  window.addEventListener("resize", update);
  update();
  return () => {
    watcher?.disconnect();
    areas.delete(el);
    if (areas.size === 0) window.removeEventListener("resize", update);
    update();
  };
}

// For items inside an inner scroll box (the ingredient picker), where scroll-margin must not be used:
// if the focused item is under the pinned areas, scroll the page just enough to show it.
export function revealBelowPinned(el: Element) {
  if (!el.matches(":focus-visible")) return; // keyboard only: a tap or click never moves the page
  // Wait a frame: the browser's own focus scrolling has to happen first.
  requestAnimationFrame(() => {
    const pinned = parseFloat(document.documentElement.style.getPropertyValue("--pinned-height")) || 0;
    const top = el.getBoundingClientRect().top;
    if (top < pinned) window.scrollBy(0, top - pinned);
  });
}
