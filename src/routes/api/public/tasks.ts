import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { Day, NOTES_MAX, phoneTasks, Recurrence, RemindAt, Task, TASK_COLUMNS, TITLE_MAX, toTask } from "@/lib/api-schemas/task";

// Completed tasks older than this never reach the phone; newer ones feed its "done today" count.
const DONE_WINDOW_MS = 48 * 60 * 60 * 1000;

export const Route = createFileRoute("/api/public/tasks")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listTasks",
        output: z.object({ tasks: z.array(Task) }),
        handler: async ({ supabase }) => {
          const since = new Date(Date.now() - DONE_WINDOW_MS).toISOString();
          const { data, error } = await supabase
            .from("todos")
            .select(TASK_COLUMNS)
            .or(`archived.eq.false,updated_at.gte.${since}`)
            .order("order_index", { ascending: true });
          if (error) throw error;
          return { tasks: phoneTasks(data, since) };
        },
      }),
      apiPost({
        name: "createTask",
        input: z.object({
          // The phone names the task itself, so the row it already shows keeps its identity.
          id: z.uuid().optional(),
          title: z.string().trim().min(1).max(TITLE_MAX),
          notes: z.string().trim().max(NOTES_MAX).nullable().optional(),
          due: Day.nullable(),
          remindAt: RemindAt.nullable().optional(),
          recurrence: Recurrence.nullable().optional(),
          order: z.number().int().optional(),
        }),
        output: Task,
        handler: async ({ input, supabase, userId }) => {
          let order = input.order;
          if (order === undefined) {
            // A new task goes to the top of the list, as on the web.
            const { data: top, error: topError } = await supabase
              .from("todos")
              .select("order_index")
              .eq("archived", false)
              .order("order_index", { ascending: true })
              .limit(1);
            if (topError) throw topError;
            order = (top[0]?.order_index ?? 0) - 1;
          }
          const { data, error } = await supabase
            .from("todos")
            .insert({
              ...(input.id ? { id: input.id } : {}),
              user_id: userId,
              title: input.title,
              notes: input.notes || null,
              due_date: input.due,
              reminder_time: input.remindAt ?? null,
              recurrence_type: input.recurrence ?? null,
              order_index: order,
            })
            .select(TASK_COLUMNS)
            .single();
          if (error) throw error;
          return toTask(data);
        },
      }),
    ),
  },
});
