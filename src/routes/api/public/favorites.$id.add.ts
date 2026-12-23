import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiHandlers, apiPost } from "@/lib/api-route";
import { Favorite, FAVORITE_COLUMNS, orderBelow, toFavorite } from "@/lib/api-schemas/favorite";
import { Day, Task, TASK_COLUMNS, toTask } from "@/lib/api-schemas/task";

export const Route = createFileRoute("/api/public/favorites/$id/add")({
  server: {
    handlers: apiHandlers(
      // Makes a task from a favorite on the given day and counts the use, as the web's Favorites page does.
      apiPost({
        name: "addFavoriteToTasks",
        input: z.object({
          id: z.uuid(),
          // The phone names the new task itself, so the row it already shows keeps its identity.
          taskId: z.uuid(),
          due: Day,
        }),
        output: z.object({ task: Task, favorite: Favorite }),
        handler: async ({ input, supabase, userId }) => {
          const { data: favorite, error: favoriteError } = await supabase
            .from("favorite_tasks")
            .select(FAVORITE_COLUMNS)
            .eq("id", input.id)
            .single();
          if (favoriteError) throw favoriteError;

          const { data: sameDay, error: dayError } = await supabase
            .from("todos")
            .select("order_index")
            .eq("archived", false)
            .eq("due_date", input.due);
          if (dayError) throw dayError;

          const { data: task, error: taskError } = await supabase
            .from("todos")
            .insert({
              id: input.taskId,
              user_id: userId,
              title: favorite.title,
              notes: favorite.notes,
              recurrence_type: favorite.recurrence_type,
              due_date: input.due,
              order_index: orderBelow(sameDay.map((row) => row.order_index)),
            })
            .select(TASK_COLUMNS)
            .single();
          if (taskError) throw taskError;

          const { data: counted, error: countError } = await supabase
            .from("favorite_tasks")
            .update({ usage_count: (favorite.usage_count ?? 0) + 1 })
            .eq("id", input.id)
            .select(FAVORITE_COLUMNS)
            .single();
          if (countError) throw countError;

          return { task: toTask(task), favorite: toFavorite(counted) };
        },
      }),
    ),
  },
});
