import { useLayoutEffect } from "react";
import { FLIGHT_TARGET, flipTransform, type Box } from "../flip";

const EASE_OUT = "cubic-bezier(0.22, 1, 0.36, 1)"; // --ease-out
const EASE_LAYOUT = "cubic-bezier(0.2, 0.75, 0.2, 1)"; // --ease-layout
const FLIGHT_MS = 500; // --duration-layout
const ENTER_MS = 280; // --duration-enter

const box = (r: DOMRect): Box => ({ left: r.left, top: r.top, width: r.width, height: r.height });
const pose = (el: Element) => getComputedStyle(el.querySelector(".book-3d")!).transform;
const stageOf = (el: Element) => el.querySelector<HTMLElement>(".book-stage");

// One flight at a time: the flyer in the air, and the card whose book is away (hidden from the open until the return lands).
let flying: { flyer: HTMLElement; cancel: () => void } | null = null;
let away: HTMLElement | null = null;

function land() {
  flying?.cancel();
  flying?.flyer.remove();
  flying = null;
}
function showCard() {
  if (away) away.style.visibility = "";
  away = null;
}

/**
 * A clone of the card's 3D book flies from `from` to `to` (both rects of the same book), turning between the poses
 * (design/detail-motion/01-flight.html). Only transform and opacity animate (WAAPI). `done` runs when it lands.
 */
function fly(stage: HTMLElement, slot: Box, from: Box, fromPose: string, to: Box, toPose: string, leaving: boolean, done: () => void) {
  land();
  const flyer = document.createElement("div");
  flyer.className = "book-flyer";
  flyer.setAttribute("aria-hidden", "true");
  Object.assign(flyer.style, { left: `${slot.left}px`, top: `${slot.top}px`, width: `${slot.width}px`, height: `${slot.height}px` });
  const clone = stage.cloneNode(true) as HTMLElement;
  clone.style.visibility = ""; // the card of a flight that returns is still hidden, and its clone copied that
  flyer.append(clone);
  document.body.append(flyer);
  showCard();
  away = stage;
  stage.style.visibility = "hidden";

  const opts = { duration: FLIGHT_MS, easing: EASE_LAYOUT, fill: "both" } as const;
  const book = clone.querySelector<HTMLElement>(".book-3d")!;
  book.style.transition = "none"; // the card's hover transition would fight the animation
  const anims = [
    flyer.animate([{ transform: flipTransform(slot, from) }, { transform: flipTransform(slot, to) }], opts),
    book.animate([{ transform: fromPose }, { transform: toPose }], opts),
    // the floor shadow fades out as the book lifts away and back in as it returns
    clone.querySelector<HTMLElement>(".book-floor")!.animate({ opacity: leaving ? [0, 1] : [1, 0] }, { ...opts, duration: 250, delay: leaving ? 250 : 0 }),
  ];
  const mine = { flyer, cancel: () => anims.forEach((a) => a.cancel()) };
  flying = mine;
  anims[0].finished.then(
    () => {
      if (flying !== mine) return;
      land();
      done();
    },
    () => {}, // cancelled: whoever cancelled took over
  );
}

/**
 * The book flight of the book window (S5). Opening: the clicked card's book flies to the cover in the window. Closing (Close, Esc, scrim and browser back
 * all unmount the window): it flies back into its slot. With no source card, no cover in the view (edit), the cover scrolled out of the window or
 * reduced motion, nothing flies and the window keeps its own rise-in.
 */
export function useBookFlight() {
  useLayoutEffect(() => {
    const win = document.querySelector<HTMLElement>('[role="dialog"]'); // the one window (a layer inside it is an alertdialog)
    const card = document.activeElement?.closest<HTMLAnchorElement>("a.book-card"); // the clicked card keeps focus (BookModal's focus effect reads it too)
    const href = card?.getAttribute("href");
    land(); // a flight still running (a quick reopen, or Strict Mode's simulated remount) ends at once
    showCard();
    const coverIn = (root: Element) => root.querySelector<HTMLElement>(`[${FLIGHT_TARGET}]`);
    const stage = card && stageOf(card);
    const target = win && coverIn(win);
    if (!win || !card || !href || !stage || !target || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    // The window's own rise would move the cover while it is measured and flown to: the flight owns the cover, the window only fades in around it.
    win.style.animation = "none";
    const slot = box(stage.getBoundingClientRect());
    const startPose = pose(card); // maybe hovered, maybe mid-turn
    target.style.visibility = "hidden";
    win.animate({ opacity: [0, 1] }, { duration: ENTER_MS, delay: 100, easing: EASE_OUT, fill: "backwards" });
    fly(stage, slot, slot, startPose, box(target.getBoundingClientRect()), "none", false, () => (target.style.visibility = ""));

    return () => {
      target.style.visibility = ""; // a window kept hidden by the router must not come back with its cover missing
      // Layout cleanup of the unmounting window: its DOM is still attached, so the cover is measured where the user last saw it.
      const cover = coverIn(win);
      const inWindow = cover && box(cover.getBoundingClientRect());
      const bounds = win.getBoundingClientRect();
      // Closing during the open flight: leave from where the book is now. Otherwise the cover must be in sight inside the window.
      const origin = flying ? box(flying.flyer.getBoundingClientRect()) : inWindow && inWindow.top >= bounds.top && inWindow.top + inWindow.height <= bounds.bottom ? inWindow : null;
      const originPose = flying ? pose(flying.flyer) : "none";
      const back = document.querySelector<HTMLElement>(`a.book-card[href="${CSS.escape(href)}"]`); // a saved edit re-renders the grid: the card may be a new element
      const backStage = back && stageOf(back);
      if (!origin || !back || !backStage) {
        land();
        showCard();
        return;
      }
      const slot = box(backStage.getBoundingClientRect());
      fly(backStage, slot, origin, originPose, slot, pose(back), true, showCard);
      // The window and its scrim leave with the unmount: a stand-in scrim fades out under the returning book (z-50, below the flyer).
      const scrim = document.createElement("div");
      scrim.setAttribute("aria-hidden", "true");
      scrim.style.cssText = "position:fixed;inset:0;z-index:50;pointer-events:none;background:rgba(0,0,0,.6)";
      document.body.append(scrim);
      scrim.animate({ opacity: [1, 0] }, { duration: ENTER_MS, delay: 100, easing: EASE_OUT, fill: "both" }).finished.finally(() => scrim.remove());
    };
  }, []);
}
