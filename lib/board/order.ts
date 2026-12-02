/** Where a dragged card lands. Pure — no database, no imports. */

/**
 * "Take this one out and put it back beside that one": which side of the target the pointer was
 * released on decides before/after — an insert that is always "before" makes nudging a card one
 * place along a no-op.
 */
export function moveIdNextTo(ids: readonly string[], draggedId: string, targetId: string, after: boolean): string[] {
  const next = ids.filter((id) => id !== draggedId);
  const at = next.indexOf(targetId);
  if (!draggedId || draggedId === targetId || at < 0) return [...ids];
  next.splice(after ? at + 1 : at, 0, draggedId);
  return next;
}

/** A position between two neighbours (either may be missing) — only the moved card is written. */
export function positionBetween(prev: number | undefined, next: number | undefined): number {
  if (prev !== undefined && next !== undefined) return (prev + next) / 2;
  if (prev !== undefined) return prev + 1;
  if (next !== undefined) return next - 1;
  return 0;
}

/**
 * The new `position` of a card dropped into `column` (its cards in order; the dragged one is among them
 * when it stays in its column). `targetId` = the card it was dropped on, `after` = on its lower half;
 * no target = the end of the column. Null = nothing changes (dropped where it already is).
 */
export function dropPosition(column: readonly { id: string; position: number }[], draggedId: string, targetId: string | null, after: boolean): number | null {
  const ids = column.map((c) => c.id);
  const others = ids.filter((id) => id !== draggedId);
  const order = targetId && targetId !== draggedId && others.includes(targetId) ? moveIdNextTo(ids, draggedId, targetId, after) : targetId === draggedId ? ids : [...others, draggedId];
  if (ids.includes(draggedId) && order.join() === ids.join()) return null;
  const i = order.indexOf(draggedId);
  const pos = (id: string | undefined) => column.find((c) => c.id === id)?.position;
  return positionBetween(pos(order[i - 1]), pos(order[i + 1]));
}
