import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiGet, apiHandlers } from "@/lib/api-route";
import { ARCHIVE_LIMIT, Task, TASK_COLUMNS, toArchived } from "@/lib/api-schemas/task";

// The archive: every task the person completed, newest first, as the web app's archive page lists it.
export const Route = createFileRoute("/api/public/archive")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listArchive",
        // `total` counts the whole archive; `tasks` holds its newest part.
        output: z.object({ tasks: z.array(Task), total: z.number() }),
        handler: async ({ supabase }) => {
          const { data, error, count } = await supabase
            .from("todos")
            .select(TASK_COLUMNS, { count: "exact" })
            .eq("archived", true)
            .order("updated_at", { ascending: false })
            .limit(ARCHIVE_LIMIT);
          if (error) throw error;
          return { tasks: data.map(toArchived), total: count ?? data.length };
        },
      }),
      apiDelete({
        name: "clearArchive",
        output: z.object({ deleted: z.number() }),
        handler: async ({ supabase }) => {
          const { error, count } = await supabase.from("todos").delete({ count: "exact" }).eq("archived", true);
          if (error) throw error;
          return { deleted: count ?? 0 };
        },
      }),
    ),
  },
});
