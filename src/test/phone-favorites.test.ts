import { describe, expect, it } from "vitest";

import { orderBelow, sortFavoriteRows } from "@/lib/api-schemas/favorite";

describe("favorites on the phone", () => {
  it("lists pinned first, then the most used, then the newest", () => {
    const rows = [
      { id: "old", pinned: false, usage_count: 2, created_at: "2026-12-01T08:00:00Z" },
      { id: "new", pinned: false, usage_count: 2, created_at: "2026-12-10T08:00:00Z" },
      { id: "top", pinned: false, usage_count: 7, created_at: "2026-11-01T08:00:00Z" },
      { id: "pin", pinned: true, usage_count: 0, created_at: "2026-10-01T08:00:00Z" },
    ];
    expect(sortFavoriteRows(rows).map((row) => row.id)).toEqual(["pin", "top", "new", "old"]);
  });

  it("puts a task made from a favorite below that day's other tasks", () => {
    expect(orderBelow([0, 4, null, 2])).toBe(5);
    expect(orderBelow([])).toBe(1);
  });
});
