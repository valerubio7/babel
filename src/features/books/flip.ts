export type Box = { left: number; top: number; width: number; height: number };

/** FLIP: the transform (origin 0 0) that draws an element laid out at `from` where `to` is; uniform scale, the cover keeps its ratio. */
export const flipTransform = (from: Box, to: Box) => `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${to.width / from.width})`;

/** Attribute on the detail's cover: where the book lands (and leaves from). Absent in the edit view, so there is no flight there. */
export const FLIGHT_TARGET = "data-flight-cover";
