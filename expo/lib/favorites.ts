// Rules for favorites: task templates that are added to the day's tasks. Pure functions, so `bun test` can run them.
import type { Recurrence } from "./tasks";

export type Favorite = {
  id: string;
  title: string;
  notes: string | null;
  recurrence: Recurrence | null;
  pinned: boolean;
  /** How many times this favorite was added to the tasks. */
  usageCount: number;
  createdAt: string;
};

/** Pinned first, then the most used, then the newest: the order the web's Favorites page shows. */
export function sortFavorites(favorites: readonly Favorite[]): Favorite[] {
  return [...favorites].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    if (a.usageCount !== b.usageCount) return b.usageCount - a.usageCount;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

/** Adding a favorite to the tasks counts one more use. */
export function countUse(favorites: readonly Favorite[], id: string): Favorite[] {
  return favorites.map((favorite) => (favorite.id === id ? { ...favorite, usageCount: favorite.usageCount + 1 } : favorite));
}
