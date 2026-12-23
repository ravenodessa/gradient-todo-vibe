import { expect, test } from "bun:test";

import { countUse, sortFavorites, type Favorite } from "./favorites";
import { orderBelow, type Task } from "./tasks";

const favorite = (over: Partial<Favorite>): Favorite => ({
  id: "a",
  title: "Laundry",
  notes: null,
  recurrence: null,
  pinned: false,
  usageCount: 0,
  createdAt: "2026-12-01T08:00:00.000Z",
  ...over,
});

const task = (over: Partial<Task>): Task => ({
  id: "t",
  title: "Laundry",
  notes: null,
  due: "2026-12-23",
  recurrence: null,
  order: 0,
  completed: false,
  completedAt: null,
  createdAt: "2026-12-01T08:00:00.000Z",
  ...over,
});

test("favorites list pinned first, then the most used, then the newest", () => {
  const list = [
    favorite({ id: "old", usageCount: 2, createdAt: "2026-12-01T08:00:00.000Z" }),
    favorite({ id: "new", usageCount: 2, createdAt: "2026-12-10T08:00:00.000Z" }),
    favorite({ id: "top", usageCount: 7 }),
    favorite({ id: "pin", pinned: true }),
  ];
  expect(sortFavorites(list).map((item) => item.id)).toEqual(["pin", "top", "new", "old"]);
});

test("adding a favorite to the tasks counts one more use, and can move it up the list", () => {
  const list = [favorite({ id: "a", usageCount: 1 }), favorite({ id: "b", usageCount: 1, createdAt: "2026-11-01T08:00:00.000Z" })];
  const counted = countUse(list, "b");
  expect(counted.find((item) => item.id === "b")?.usageCount).toBe(2);
  expect(sortFavorites(counted)[0]?.id).toBe("b");
});

test("a task made from a favorite goes below that day's other open tasks", () => {
  const tasks = [
    task({ id: "1", order: 3 }),
    task({ id: "2", order: 9, due: "2026-12-24" }),
    task({ id: "3", order: 12, completed: true }),
  ];
  expect(orderBelow(tasks, "2026-12-23")).toBe(4);
  expect(orderBelow(tasks, "2026-12-30")).toBe(1);
});
