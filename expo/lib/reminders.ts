// The one set of notifications this app sends: a reminder at the time of a task.
import { getT } from "./i18n";
import { defineNotifications } from "./os/notifications";

export const taskReminders = defineNotifications({
  // Android lists this name in the phone's notification settings.
  task: { label: getT().taskReminders, interruption: "active" },
});
