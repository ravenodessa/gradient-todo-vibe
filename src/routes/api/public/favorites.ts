import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { Favorite, FAVORITE_COLUMNS, sortFavoriteRows, toFavorite } from "@/lib/api-schemas/favorite";
import { NOTES_MAX, Recurrence, TITLE_MAX } from "@/lib/api-schemas/task";

export const Route = createFileRoute("/api/public/favorites")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listFavorites",
        output: z.object({ favorites: z.array(Favorite) }),
        handler: async ({ supabase }) => {
          const { data, error } = await supabase.from("favorite_tasks").select(FAVORITE_COLUMNS);
          if (error) throw error;
          return { favorites: sortFavoriteRows(data).map(toFavorite) };
        },
      }),
      apiPost({
        name: "createFavorite",
        input: z.object({
          // The phone names the favorite itself, so the row it already shows keeps its identity.
          id: z.uuid().optional(),
          title: z.string().trim().min(1).max(TITLE_MAX),
          notes: z.string().trim().max(NOTES_MAX).nullable().optional(),
          recurrence: Recurrence.nullable().optional(),
          // Set when a deleted favorite is put back, or one made before sign-in is copied to the account.
          pinned: z.boolean().optional(),
          usageCount: z.number().int().min(0).optional(),
        }),
        output: Favorite,
        handler: async ({ input, supabase, userId }) => {
          const { data, error } = await supabase
            .from("favorite_tasks")
            .insert({
              ...(input.id ? { id: input.id } : {}),
              user_id: userId,
              title: input.title,
              notes: input.notes || null,
              recurrence_type: input.recurrence ?? null,
              pinned: input.pinned ?? false,
              usage_count: input.usageCount ?? 0,
            })
            .select(FAVORITE_COLUMNS)
            .single();
          if (error) throw error;
          return toFavorite(data);
        },
      }),
    ),
  },
});
