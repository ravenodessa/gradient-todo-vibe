import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiHandlers } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/account")({
  server: {
    handlers: apiHandlers(
      apiDelete({
        name: "deleteAccount",
        output: z.object({ deleted: z.literal(true) }),
        handler: async ({ supabase, userId }) => {
          // The profile picture is a file, not a row, so it does not go with the account by itself.
          const { data: files } = await supabase.storage.from("avatars").list(userId);
          if (files?.length) {
            await supabase.storage.from("avatars").remove(files.map((file) => `${userId}/${file.name}`));
          }
          // Removes the caller's own account; their tasks, favorites and profile go with it.
          const { error } = await supabase.rpc("delete_own_account");
          if (error) throw error;
          return { deleted: true as const };
        },
      }),
    ),
  },
});
