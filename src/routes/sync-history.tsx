import { createFileRoute } from "@tanstack/react-router";
import SyncHistoryPage from "@/pages/SyncHistory";

export const Route = createFileRoute("/sync-history")({
  component: SyncHistoryPage,
});
