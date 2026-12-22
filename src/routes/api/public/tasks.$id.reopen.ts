import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiHandlers, apiPost } from "@/lib/api-route";
import { Task, TASK_COLUMNS, toTask } from "@/lib/api-schemas/task";

// Undo of a completion: the task comes back, and the repeat it created goes away.
export const Route = createFileRoute("/api/public/tasks/$id/reopen")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "reopenTask",
        input: z.object({ id: z.uuid(), nextId: z.uuid().optional() }),
        output: Task,
        handler: async ({ input, supabase }) => {
          if (input.nextId) {
            const { error: removeError } = await supabase.from("todos").delete().eq("id", input.nextId);
            if (removeError) throw removeError;
          }
          const { data, error } = await supabase
            .from("todos")
            .update({ completed: false, archived: false })
            .eq("id", input.id)
            .select(TASK_COLUMNS)
            .single();
          if (error) throw error;
          return toTask(data);
        },
      }),
    ),
  },
});
