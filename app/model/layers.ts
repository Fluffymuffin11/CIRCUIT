// Z-order / stacking helpers (#9).
//
// Paint order is array order: containers render in `project.containers` order, and nodes render in
// `project.nodes` order after a stable nestable-first sort (so nestable backgrounds stay behind
// their children regardless of reordering). Because paint order *is* array order, reordering the
// array is the z-order operation — and it persists to JSON for free, no extra field required.

export type ReorderOp = "front" | "back" | "forward" | "backward";

// Move the item with `id` within its layer array to change stacking order. Returns the original
// array reference when the move is a no-op, so callers can skip recording an empty undo step.
export function reorderById<T extends { id: string }>(list: T[], id: string, op: ReorderOp): T[] {
  const index = list.findIndex((item) => item.id === id);
  if (index < 0) return list;
  const rest = list.filter((_, i) => i !== index);
  const target =
    op === "front" ? rest.length :
    op === "back" ? 0 :
    op === "forward" ? Math.min(rest.length, index + 1) :
    Math.max(0, index - 1);
  if (target === index) return list; // already at the requested position
  const next = [...rest.slice(0, target), list[index], ...rest.slice(target)];
  return next;
}
