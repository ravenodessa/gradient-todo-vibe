import { describe, expect, test } from "bun:test";

import { archiveOf, doneList, restoreTask, searchTasks, snoozed, cleanNotes, completeTask, defaultTime, momentOf, plannedReminders, remindAt, timeFromMoment, timeKey, groupTasks, leftOnPhone, moveItem, moveOverdue, nextRecurrenceDate, nextWeekStart, reopenTask, reorderTasks, tasksToUpload, topOrder, type Task } from "./tasks";

const task = (over: Partial<Task>): Task => ({
  id: "a",
  title: "Laundry",
  notes: null,
  due: "2026-12-19",
  time: null,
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

const phoneTask = (over: Partial<Task>): Task => ({
  id: "a",
  title: "Buy bread",
  notes: null,
  due: "2026-12-22",
  time: null,
  recurrence: null,
  order: 0,
  completed: false,
  completedAt: null,
  createdAt: "2026-12-22T08:00:00.000Z",
  ...over,
});

describe("tasks made on the phone before sign-in", () => {
  const list = [
    phoneTask({ id: "mine" }),
    phoneTask({ id: "example", example: true }),
    phoneTask({ id: "done", completed: true, completedAt: "2026-12-22T09:00:00.000Z" }),
  ];

  test("example tasks are never copied to the account", () => {
    expect(tasksToUpload(list).map((task) => task.id)).toEqual(["mine"]);
  });

  test("a copied task leaves the phone's list, so a second sign-in copies nothing", () => {
    const left = leftOnPhone(list, new Set(["mine"]));
    expect(left).toEqual([]);
    expect(tasksToUpload(left)).toEqual([]);
  });

  test("a task that could not be copied stays for the next try", () => {
    expect(leftOnPhone(list, new Set()).map((task) => task.id)).toEqual(["mine"]);
  });
});

describe("undoing a completion", () => {
  test("the task is open again and the repeat it created is gone", () => {
    const weekly = phoneTask({ id: "w", recurrence: "weekly" });
    const done = completeTask([weekly], "w", new Date(2026, 11, 22, 10), "next");
    expect(done.map((task) => task.id)).toEqual(["w", "next"]);
    expect(done.find((task) => task.id === "next")?.due).toBe("2026-12-29");
    const back = reopenTask(done, "w", "next");
    expect(back).toEqual([weekly]);
  });
});

test("dragging a task reorders only its own section", () => {
  const list = [
    task({ id: "a", order: -3 }),
    task({ id: "b", order: -2 }),
    task({ id: "c", order: -1 }),
    task({ id: "tomorrow", due: "2026-12-20", order: 7 }),
  ];
  const ids = groupTasks(list, "2026-12-19").today.map((t) => t.id);
  expect(moveItem(ids, 0, 2)).toEqual(["b", "c", "a"]);
  expect(moveItem(ids, 2, 0)).toEqual(["c", "a", "b"]);
  const after = reorderTasks(list, moveItem(ids, 0, 2));
  expect(groupTasks(after, "2026-12-19").today.map((t) => t.id)).toEqual(["b", "c", "a"]);
  expect(after.find((t) => t.id === "tomorrow")?.order).toBe(7);
});

test("tasks copied to the account at sign-in keep the order they were dragged into", () => {
  const dragged = reorderTasks([task({ id: "a", order: -2 }), task({ id: "b", order: -1 })], ["b", "a"]);
  expect(tasksToUpload(dragged).map((t) => t.id)).toEqual(["b", "a"]);
});

test("next week starts on the Monday after today", () => {
  // 28 Dec 2026 is a Monday, 3 Jan 2027 a Sunday.
  expect(nextWeekStart("2026-12-28")).toBe("2027-01-04");
  expect(nextWeekStart("2026-12-31")).toBe("2027-01-04");
  expect(nextWeekStart("2027-01-03")).toBe("2027-01-04");
});

describe("a task's time and its reminder", () => {
  test("the reminder is due on the task's day at its time", () => {
    const moment = momentOf("2026-12-29", "14:30");
    expect([moment.getFullYear(), moment.getMonth(), moment.getDate(), moment.getHours(), moment.getMinutes()]).toEqual([2026, 11, 29, 14, 30]);
    expect(timeKey(moment)).toBe("14:30");
  });

  test("the account's moment reads back as the same time of day, and needs both a date and a time", () => {
    const stored = remindAt({ due: "2026-12-29", time: "08:05" });
    expect(timeFromMoment(stored, "2026-12-29")).toBe("08:05");
    expect(remindAt({ due: "2026-12-29", time: null })).toBeNull();
    expect(remindAt({ due: null, time: "08:05" })).toBeNull();
    expect(timeFromMoment(stored, null)).toBeNull();
    expect(timeFromMoment(null, "2026-12-29")).toBeNull();
  });

  test("switching the reminder on proposes the next full hour today and 9:00 on another day", () => {
    expect(defaultTime(new Date(2026, 11, 29, 12, 19), "2026-12-29")).toBe("13:00");
    expect(defaultTime(new Date(2026, 11, 29, 23, 40), "2026-12-29")).toBe("23:59");
    expect(defaultTime(new Date(2026, 11, 29, 12, 19), "2026-12-30")).toBe("09:00");
  });

  test("reminders come only for open tasks with a time still ahead, soonest first", () => {
    const now = new Date(2026, 11, 29, 12, 0);
    const list = plannedReminders(
      [
        task({ id: "later", due: "2026-12-30", time: "09:00" }),
        task({ id: "soon", due: "2026-12-29", time: "12:30" }),
        task({ id: "past", due: "2026-12-29", time: "11:00" }),
        task({ id: "no-time", due: "2026-12-29" }),
        task({ id: "done", due: "2026-12-29", time: "18:00", completed: true, completedAt: "2026-12-29T09:00:00.000Z" }),
      ],
      now,
    );
    expect(list.map((reminder) => reminder.id)).toEqual(["soon", "later"]);
  });

  test("a repeating task keeps its time on its next date", () => {
    const list = completeTask([task({ due: "2026-12-29", time: "07:15", recurrence: "daily" })], "a", new Date(2026, 11, 29, 8), "b");
    const next = list.find((item) => item.id === "b");
    expect([next?.due, next?.time]).toEqual(["2026-12-30", "07:15"]);
  });

  test("only the soonest reminders are planned when there are more than the phone keeps", () => {
    const many = Array.from({ length: 5 }, (_, index) => task({ id: `t${index}`, due: "2026-12-30", time: `1${index}:00` }));
    expect(plannedReminders(many, new Date(2026, 11, 29, 12), 3).map((reminder) => reminder.id)).toEqual(["t0", "t1", "t2"]);
  });
});

test("moving all overdue tasks touches only the open ones dated before today", () => {
  const list = [
    task({ id: "old", due: "2026-12-20", time: "09:30", recurrence: "weekly", order: 4 }),
    task({ id: "older", due: "2026-11-02" }),
    task({ id: "done", due: "2026-12-20", completed: true, completedAt: "2026-12-21T08:00:00.000Z" }),
    task({ id: "today", due: "2026-12-29" }),
    task({ id: "later", due: "2027-01-05" }),
    task({ id: "undated", due: null }),
  ];
  const due = (moved: Task[]) => Object.fromEntries(moved.map((item) => [item.id, item.due]));

  expect(due(moveOverdue(list, "2026-12-29", "2026-12-29"))).toEqual({ old: "2026-12-29", older: "2026-12-29", done: "2026-12-20", today: "2026-12-29", later: "2027-01-05", undated: null });
  expect(due(moveOverdue(list, "2026-12-29", "2026-12-30"))).toEqual({ old: "2026-12-30", older: "2026-12-30", done: "2026-12-20", today: "2026-12-29", later: "2027-01-05", undated: null });
  expect(moveOverdue(list, "2026-12-29", "2026-12-30")[0]).toMatchObject({ time: "09:30", recurrence: "weekly", order: 4 });
});

test("snoozing a reminder moves the task by the chosen minutes, or to tomorrow at its own time", () => {
  const now = new Date(2026, 11, 29, 15, 26);
  const item = { time: "15:00" };
  expect(snoozed(item, now, 10)).toEqual({ due: "2026-12-29", time: "15:36" });
  expect(snoozed(item, now, 30)).toEqual({ due: "2026-12-29", time: "15:56" });
  expect(snoozed(item, now, 60)).toEqual({ due: "2026-12-29", time: "16:26" });
  expect(snoozed(item, now, 120)).toEqual({ due: "2026-12-29", time: "17:26" });
  expect(snoozed(item, now, "tomorrow")).toEqual({ due: "2026-12-30", time: "15:00" });
  // Late in the evening the new moment falls on the next day.
  expect(snoozed(item, new Date(2026, 11, 31, 23, 30), 60)).toEqual({ due: "2027-01-01", time: "00:30" });
});

test("search finds every word in a title or a note, whatever the case, and nothing for an empty query", () => {
  const list = [
    task({ id: "a", title: "Оплатить интернет" }),
    task({ id: "b", title: "Купить подарок", notes: "Интернет-магазин, ёлка" }),
    task({ id: "c", title: "Laundry" }),
  ];
  const ids = (query: string) => searchTasks(list, query).map((item) => item.id);
  expect(ids("ИНТЕРНЕТ")).toEqual(["a", "b"]);
  expect(ids("интернет купить")).toEqual(["b"]);
  expect(ids("елка")).toEqual(["b"]);
  expect(ids("laun")).toEqual(["c"]);
  expect(ids("   ")).toEqual([]);
  expect(ids("nothing")).toEqual([]);
});

test("the archive lists every completed task once, newest first", () => {
  const list = [
    task({ id: "open" }),
    task({ id: "today", completed: true, completedAt: "2026-12-29T09:00:00.000Z" }),
  ];
  const older = [
    task({ id: "old", completed: true, completedAt: "2026-11-02T09:00:00.000Z" }),
    task({ id: "today", completed: true, completedAt: "2026-12-29T09:00:00.000Z" }),
    task({ id: "newest", completed: true, completedAt: "2026-12-30T09:00:00.000Z" }),
    // Restored on the phone since the archive was read: it is open in the list, so it is not archived.
    task({ id: "open", completed: true, completedAt: "2026-12-01T09:00:00.000Z" }),
  ];
  expect(archiveOf(list, older).map((item) => item.id)).toEqual(["newest", "today", "old"]);
});

test("restoring a task from the archive makes it open again and keeps its date and repeat", () => {
  const done = task({ id: "a", due: "2026-12-20", recurrence: "weekly", completed: true, completedAt: "2026-12-21T09:00:00.000Z" });
  const open = { ...done, completed: false, completedAt: null };
  expect(restoreTask([done, task({ id: "b" })], done)).toEqual([open, task({ id: "b" })]);
  // A task the day list no longer carried comes back into it.
  expect(restoreTask([task({ id: "b" })], done)).toEqual([task({ id: "b" }), open]);
});

test("the day's summary lists what was done that day, in the order it was done", () => {
  const at = (hour: number) => new Date(2026, 11, 29, hour).toISOString();
  const list = [
    task({ id: "late", completed: true, completedAt: at(18) }),
    task({ id: "open" }),
    task({ id: "early", completed: true, completedAt: at(8) }),
    task({ id: "yesterday", completed: true, completedAt: new Date(2026, 11, 28, 20).toISOString() }),
  ];
  expect(doneList(list, "2026-12-29").map((item) => item.id)).toEqual(["early", "late"]);
});
