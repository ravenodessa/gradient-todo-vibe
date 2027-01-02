import { useCallback } from "react";

import { useToast } from "@/components/ui/Toast";

import { tick } from "./haptics";
import { useT } from "./i18n";
import { useTasks } from "./task-store";

/** What a completed task's row does, on the archive screen and in search results. */
export function useArchiveActions() {
  const t = useT();
  const toast = useToast();
  const { restore, removeDone } = useTasks();
  const onRestore = useCallback(
    (id: string) => {
      const undo = restore(id);
      tick();
      toast.show({ message: t.restored, action: { label: t.undo, onPress: undo } });
    },
    [restore, toast, t],
  );
  const onDelete = useCallback(
    (id: string) => {
      removeDone(id);
      tick();
      toast.show({ message: t.deletedForever, duration: 1000 });
    },
    [removeDone, toast, t],
  );
  return { onRestore, onDelete };
}
