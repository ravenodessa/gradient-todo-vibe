import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiHandlers, apiPost } from "@/lib/api-route";
import { Day, RemindAt, Task, TASK_COLUMNS, toTask } from "@/lib/api-schemas/task";

export const Route = createFileRoute("/api/public/tasks/$id/complete")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "completeTask",
        input: z.object({
          id: z.uuid(),
          // For a repeating task: the task that takes its place, on the next date in the phone's own calendar.
          next: z.object({ id: z.uuid(), due: Day, remindAt: RemindAt.nullable().optional() }).optional(),
        }),
        output: z.object({ done: Task, next: Task.nullable() }),
        handler: async ({ input, supabase, userId }) => {
          const { data: row, error: readError } = await supabase.from("todos").select(TASK_COLUMNS).eq("id", input.id).single();
          if (readError) throw readError;
          if (row.completed) return { done: toTask(row), next: null };

          let next = null;
          if (row.recurrence_type && input.next) {
            const { data: created, error: createError } = await supabase
              .from("todos")
              .insert({
                id: input.next.id,
                user_id: userId,
                title: row.title,
                notes: row.notes,
                due_date: input.next.due,
                reminder_time: input.next.remindAt ?? null,
                recurrence_type: row.recurrence_type,
                order_index: row.order_index,
              })
              .select(TASK_COLUMNS)
              .single();
            if (createError) throw createError;
            next = toTask(created);
          }

          // Same as the web app: a completed task goes to the archive.
          const { data: done, error } = await supabase
            .from("todos")
            .update({ completed: true, archived: true })
            .eq("id", input.id)
            .select(TASK_COLUMNS)
            .single();
          if (error) throw error;
          return { done: toTask(done), next };
        },
      }),
    ),
  },
});
