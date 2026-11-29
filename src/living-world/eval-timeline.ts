/**
 * The eval's single clock: the scripted ride's steps and the frame captures merged in time order, so the driver plays
 * EVAL_RIDE exactly and grabs frames at EVAL_CAPTURES_MS. At equal times, ride steps run first (in script order), so a
 * capture sees the input that was meant to land at that moment.
 */
import type { RideStep } from "./eval-ride.ts";

export type TimelineItem = RideStep | { atMs: number; kind: "capture"; frame: number };

export function evalTimeline(ride: readonly RideStep[], capturesMs: readonly number[]): TimelineItem[] {
  const items: (TimelineItem & { order: number })[] = [
    ...ride.map((step, i) => ({ ...step, order: i })),
    ...capturesMs.map((atMs, i) => ({ atMs, kind: "capture" as const, frame: i + 1, order: ride.length + i })),
  ];
  items.sort((a, b) => a.atMs - b.atMs || a.order - b.order);
  return items.map((item) => {
    const copy: Partial<typeof item> = { ...item };
    delete copy.order;
    return copy as TimelineItem;
  });
}
