// The phone app's favorite (a task template) and the rules around it. No server imports: tests run it.
import { z } from "zod/v4";

import { Recurrence } from "./task";

export const Favorite = z.object({
  id: z.uuid(),
  title: z.string(),
  notes: z.string().nullable(),
  recurrence: Recurrence.nullable(),
  pinned: z.boolean(),
  /** How many times this favorite was added to the tasks. */
  usageCount: z.number(),
  createdAt: z.iso.datetime({ offset: true }),
});

export const FAVORITE_COLUMNS = "id, title, notes, recurrence_type, pinned, usage_count, created_at" as const;

export type FavoriteRow = {
  id: string;
  title: string;
  notes: string | null;
  recurrence_type: string | null;
  pinned: boolean;
  usage_count: number;
  created_at: string;
};

export function toFavorite(row: FavoriteRow): z.input<typeof Favorite> {
  const recurrence = Recurrence.safeParse(row.recurrence_type);
  return {
    id: row.id,
    title: row.title,
    notes: row.notes,
    recurrence: recurrence.success ? recurrence.data : null,
    pinned: row.pinned,
    usageCount: row.usage_count ?? 0,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

/** Pinned first, then the most used, then the newest: the order the web's Favorites page shows. */
export function sortFavoriteRows<T extends Pick<FavoriteRow, "pinned" | "usage_count" | "created_at">>(rows: readonly T[]): T[] {
  return [...rows].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    const used = (b.usage_count ?? 0) - (a.usage_count ?? 0);
    if (used !== 0) return used;
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });
}

/** A task made from a favorite goes below that day's other open tasks, as on the web. */
export function orderBelow(orders: readonly (number | null)[]): number {
  return orders.length ? Math.max(...orders.map((order) => order ?? 0)) + 1 : 1;
}
