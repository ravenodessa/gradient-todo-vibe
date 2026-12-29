import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiHandlers, apiPatch, withoutUndefined } from "@/lib/api-route";
import { Day, NOTES_MAX, Recurrence, RemindAt, Task, TASK_COLUMNS, TITLE_MAX, toTask } from "@/lib/api-schemas/task";

export const Route = createFileRoute("/api/public/tasks/$id")({
  server: {
    handlers: apiHandlers(
      apiPatch({
        name: "updateTask",
        input: z.object({
          id: z.uuid(),
          title: z.string().trim().min(1).max(TITLE_MAX).optional(),
          notes: z.string().trim().max(NOTES_MAX).nullable().optional(),
          due: Day.nullable().optional(),
          remindAt: RemindAt.nullable().optional(),
          recurrence: Recurrence.nullable().optional(),
        }),
        output: Task,
        handler: async ({ input, supabase }) => {
          const changes = withoutUndefined({
            title: input.title,
            notes: input.notes === undefined ? undefined : input.notes || null,
            due_date: input.due,
            reminder_time: input.remindAt,
            recurrence_type: input.recurrence,
          });
          const { data, error } = await supabase.from("todos").update(changes).eq("id", input.id).select(TASK_COLUMNS).single();
          if (error) throw error;
          return toTask(data);
        },
      }),
      apiDelete({
        name: "deleteTask",
        input: z.object({ id: z.uuid() }),
        output: z.object({ id: z.uuid() }),
        handler: async ({ input, supabase }) => {
          const { error } = await supabase.from("todos").delete().eq("id", input.id);
          if (error) throw error;
          return { id: input.id };
        },
      }),
    ),
  },
});
