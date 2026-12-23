import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiHandlers, apiPatch, withoutUndefined } from "@/lib/api-route";
import { Favorite, FAVORITE_COLUMNS, toFavorite } from "@/lib/api-schemas/favorite";
import { TITLE_MAX } from "@/lib/api-schemas/task";

export const Route = createFileRoute("/api/public/favorites/$id")({
  server: {
    handlers: apiHandlers(
      apiPatch({
        name: "updateFavorite",
        input: z.object({
          id: z.uuid(),
          title: z.string().trim().min(1).max(TITLE_MAX).optional(),
          pinned: z.boolean().optional(),
        }),
        output: Favorite,
        handler: async ({ input, supabase }) => {
          const changes = withoutUndefined({ title: input.title, pinned: input.pinned });
          const { data, error } = await supabase.from("favorite_tasks").update(changes).eq("id", input.id).select(FAVORITE_COLUMNS).single();
          if (error) throw error;
          return toFavorite(data);
        },
      }),
      apiDelete({
        name: "deleteFavorite",
        input: z.object({ id: z.uuid() }),
        output: z.object({ id: z.uuid() }),
        handler: async ({ input, supabase }) => {
          const { error } = await supabase.from("favorite_tasks").delete().eq("id", input.id);
          if (error) throw error;
          return { id: input.id };
        },
      }),
    ),
  },
});
