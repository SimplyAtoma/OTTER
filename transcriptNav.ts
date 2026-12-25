/**
 * Selection and keyboard navigation for a transcript pane.
 *
 * Fixes three things:
 *  - Shift-click extends the highlighted range (native text selection no longer interferes).
 *  - Click-and-drag across words selects a range.
 *  - Arrow keys move the highlight: Left/Right = one word, Up/Down = nearest word on the
 *    adjacent line, Shift+arrow extends the range from its anchor.
 *
 * It owns no state. You supply getSelection/setSelection so it works with whatever
 * selection model renderer.ts already has.
 *
 * Place at src/transcriptNav.ts. The renderer compiles to ES modules, so import it as
 *   import { attachTranscriptNav } from "./transcriptNav.js";
 */

export interface WordSelection {
  /** Where the range started (stays fixed while extending). */
  anchor: number;
  /** The moving end of the range. */
  focus: number;
}

export interface TranscriptNavOptions {
  /** The pane that holds the word elements, e.g. #transcriptImported. */
  container: HTMLElement;
  /** CSS selector for one word element, e.g. ".word". */
  wordSelector: string;
  getSelection(): WordSelection | null;
  setSelection(anchor: number, focus: number): void;
  /** Called on a plain click or a non-Shift arrow key, so audio can seek to the word. */
  seekTo?(index: number): void;
  /** Return true while Move Words mode is on; mouse handling is then left to your drag-reorder code. */
  isMoveMode?(): boolean;
  /** Override if word elements are not one-per-word in DOM order. */
  wordIndex?(el: HTMLElement): number | null;
}

const TEXT_INPUT = "input, textarea, select, [contenteditable='true']";

export function attachTranscriptNav(opts: TranscriptNavOptions): () => void {
  const { container, wordSelector } = opts;
  let dragAnchor: number | null = null;

  const words = (): HTMLElement[] =>
    Array.from(container.querySelectorAll<HTMLElement>(wordSelector));

  const indexOf = (el: HTMLElement): number | null => {
    if (opts.wordIndex) return opts.wordIndex(el);
    const i = words().indexOf(el);
    return i >= 0 ? i : null;
  };

  const wordFromEvent = (e: Event): HTMLElement | null =>
    (e.target as HTMLElement | null)?.closest<HTMLElement>(wordSelector) ?? null;

  const onMouseDown = (e: MouseEvent): void => {
    if (e.button !== 0 || opts.isMoveMode?.()) return;
    const el = wordFromEvent(e);
    if (!el) return;
    const i = indexOf(el);
    if (i === null) return;
    e.preventDefault(); // stop the browser's own text selection from fighting ours
    const current = opts.getSelection();
    if (e.shiftKey && current) {
      dragAnchor = current.anchor;
      opts.setSelection(current.anchor, i);
    } else {
      dragAnchor = i;
      opts.setSelection(i, i);
      opts.seekTo?.(i);
    }
  };

  const onMouseOver = (e: MouseEvent): void => {
    if (dragAnchor === null) return;
    const el = wordFromEvent(e);
    if (!el) return;
    const i = indexOf(el);
    const current = opts.getSelection();
    if (i !== null && (!current || current.focus !== i)) opts.setSelection(dragAnchor, i);
  };

  const onMouseUp = (): void => { dragAnchor = null; };

  /** Nearest word on the line above (dir -1) or below (dir +1), by horizontal position. */
  const verticalNeighbor = (from: number, dir: -1 | 1): number => {
    const els = words();
    const origin = els[from]?.getBoundingClientRect();
    if (!origin) return from;
    const cx = origin.left + origin.width / 2;
    let best = from;
    let bestDy = Infinity;
    let bestDx = Infinity;
    els.forEach((el, j) => {
      const r = el.getBoundingClientRect();
      const dy = (r.top - origin.top) * dir;
      if (dy <= origin.height / 2) return; // same line or wrong direction
      const dx = Math.abs(r.left + r.width / 2 - cx);
      if (dy < bestDy - 2) { bestDy = dy; bestDx = dx; best = j; }
      else if (Math.abs(dy - bestDy) <= 2 && dx < bestDx) { bestDx = dx; best = j; }
    });
    return best;
  };

  const onKeyDown = (e: KeyboardEvent): void => {
    if (!e.key.startsWith("Arrow")) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if ((e.target as HTMLElement | null)?.closest(TEXT_INPUT)) return; // let selects and inputs keep their arrows
    const count = words().length;
    if (count === 0) return;

    const current = opts.getSelection();
    const focus = current ? current.focus : -1;
    let next: number;
    if (focus < 0) next = 0;
    else if (e.key === "ArrowLeft") next = focus - 1;
    else if (e.key === "ArrowRight") next = focus + 1;
    else if (e.key === "ArrowUp") next = verticalNeighbor(focus, -1);
    else next = verticalNeighbor(focus, 1);
    next = Math.max(0, Math.min(count - 1, next));

    e.preventDefault();
    if (e.shiftKey && current) {
      opts.setSelection(current.anchor, next);
    } else {
      opts.setSelection(next, next);
      opts.seekTo?.(next);
    }
    // Re-rendering may replace the elements, so scroll after the next frame.
    requestAnimationFrame(() => words()[next]?.scrollIntoView({ block: "nearest" }));
  };

  container.addEventListener("mousedown", onMouseDown);
  container.addEventListener("mouseover", onMouseOver);
  window.addEventListener("mouseup", onMouseUp);
  document.addEventListener("keydown", onKeyDown);

  return () => {
    container.removeEventListener("mousedown", onMouseDown);
    container.removeEventListener("mouseover", onMouseOver);
    window.removeEventListener("mouseup", onMouseUp);
    document.removeEventListener("keydown", onKeyDown);
  };
}
