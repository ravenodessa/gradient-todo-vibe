import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiHandlers, apiPost } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/tasks/reorder")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "reorderTasks",
        // The tasks of one section, top to bottom. Each gets its place in the list as its order, as on the web.
        input: z.object({ ids: z.array(z.uuid()).min(1).max(500) }),
        output: z.object({ ids: z.array(z.uuid()) }),
        handler: async ({ input, supabase }) => {
          const results = await Promise.all(
            input.ids.map((id, index) => supabase.from("todos").update({ order_index: index }).eq("id", id)),
          );
          const failed = results.find((result) => result.error);
          if (failed?.error) throw failed.error;
          return { ids: input.ids };
        },
      }),
    ),
  },
});
