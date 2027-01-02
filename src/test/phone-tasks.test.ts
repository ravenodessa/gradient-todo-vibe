import { describe, expect, it } from "vitest";

import { phoneTasks, toArchived, type TaskRow } from "@/lib/api-schemas/task";

const row = (over: Partial<TaskRow>): TaskRow => ({
  id: "6f1f2c1e-0d7b-4a53-9a43-2b3f6f1d2a10",
  title: "Pay the internet bill",
  notes: null,
  due_date: "2026-12-22",
  reminder_time: null,
  recurrence_type: null,
  order_index: 0,
  completed: false,
  archived: false,
  created_at: "2026-12-01T08:00:00+00:00",
  updated_at: "2026-12-01T08:00:00+00:00",
  ...over,
});

const since = "2026-12-20T00:00:00.000Z";

describe("tasks the phone app gets", () => {
  it("shows open tasks and hides tasks archived long ago", () => {
    const tasks = phoneTasks(
      [
        row({ title: "open" }),
        row({ title: "old archive", completed: true, archived: true, updated_at: "2026-11-02T10:00:00+00:00" }),
        row({ title: "archived but never completed", archived: true, updated_at: "2026-12-21T10:00:00+00:00" }),
      ],
      since,
    );
    expect(tasks.map((task) => task.title)).toEqual(["open"]);
  });

  it("keeps a task completed since the cut-off, only as a completed one", () => {
    const [task] = phoneTasks([row({ completed: true, archived: true, updated_at: "2026-12-21T10:00:00+00:00" })], since);
    expect(task?.completed).toBe(true);
    expect(task?.completedAt).toBe("2026-12-21T10:00:00.000Z");
  });

  it("gives the reminder moment of a task that has a time, and none for a task without one", () => {
    const [timed, plain] = phoneTasks([row({ reminder_time: "2026-12-22T14:30:00+02:00" }), row({})], since);
    expect(timed?.remindAt).toBe("2026-12-22T12:30:00.000Z");
    expect(plain?.remindAt).toBeNull();
  });

  it("reads a repeat it does not know as no repeat", () => {
    const [task] = phoneTasks([row({ recurrence_type: "fortnightly" }), row({ recurrence_type: "weekly" })], since);
    expect(task?.recurrence).toBeNull();
  });

  it("dates an archived task by the day it went to the archive, as the web archive does", () => {
    const task = toArchived(row({ archived: true, updated_at: "2026-12-21T10:00:00+00:00" }));
    expect(task.completed).toBe(true);
    expect(task.completedAt).toBe("2026-12-21T10:00:00.000Z");
  });
});
