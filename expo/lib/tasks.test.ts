import { expect, test } from "bun:test";

import { cleanNotes, completeTask, groupTasks, nextRecurrenceDate, topOrder, type Task } from "./tasks";

const task = (over: Partial<Task>): Task => ({
  id: "a",
  title: "Laundry",
  notes: null,
  due: "2026-12-19",
  recurrence: null,
  order: 0,
  completed: false,
  completedAt: null,
  createdAt: "2026-12-01T08:00:00.000Z",
  ...over,
});

test("tasks fall into Overdue, Today, Tomorrow and Later", () => {
  const groups = groupTasks(
    [
      task({ id: "old", due: "2026-12-18" }),
      task({ id: "now", due: "2026-12-19" }),
      task({ id: "next", due: "2026-12-20" }),
      task({ id: "far", due: "2026-12-25" }),
      task({ id: "undated", due: null }),
      task({ id: "done", due: "2026-12-18", completed: true }),
    ],
    "2026-12-19",
  );
  expect(groups.overdue.map((t) => t.id)).toEqual(["old"]);
  expect(groups.today.map((t) => t.id)).toEqual(["now"]);
  expect(groups.tomorrow.map((t) => t.id)).toEqual(["next"]);
  expect(groups.later.map((t) => t.id)).toEqual(["far", "undated"]);
});

test("each repeat option lands on its next applicable date", () => {
  // 18 Dec 2026 is a Friday, 19 Dec a Saturday.
  expect(nextRecurrenceDate("2026-12-18", "daily")).toBe("2026-12-19");
  expect(nextRecurrenceDate("2026-12-18", "weekdays")).toBe("2026-12-21");
  expect(nextRecurrenceDate("2026-12-18", "weekends")).toBe("2026-12-19");
  expect(nextRecurrenceDate("2026-12-19", "weekends")).toBe("2026-12-20");
  expect(nextRecurrenceDate("2026-12-18", "weekly")).toBe("2026-12-25");
  expect(nextRecurrenceDate("2026-12-18", "monthly")).toBe("2027-01-18");
  expect(nextRecurrenceDate("2026-12-18", "yearly")).toBe("2027-12-18");
});

test("completing a repeating task creates its next instance", () => {
  const after = completeTask([task({ recurrence: "weekly" })], "a", new Date(2026, 11, 19, 10), "b");
  expect(after.find((t) => t.id === "a")?.completed).toBe(true);
  const next = after.find((t) => t.id === "b");
  expect(next?.completed).toBe(false);
  expect(next?.due).toBe("2026-12-26");
  expect(next?.recurrence).toBe("weekly");
});

test("completing a one-off task creates nothing new", () => {
  expect(completeTask([task({})], "a", new Date(2026, 11, 19, 10), "b")).toHaveLength(1);
});

test("a new task goes above the existing ones", () => {
  expect(topOrder([task({ order: 3 }), task({ order: -2 })])).toBe(-3);
});

test("notes are kept to 200 characters", () => {
  expect(cleanNotes("x".repeat(250))).toHaveLength(200);
  expect(cleanNotes("   ")).toBeNull();
});
