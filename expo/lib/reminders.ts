// The one set of notifications this app sends: a reminder at the time of a task.
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import { getT } from "./i18n";
import { defineNotifications } from "./os/notifications";
import { SNOOZE_MINUTES } from "./tasks";

export const DONE = "done";
export const SNOOZE = "snooze";

const actions = () => [
  // Completing needs no screen: the task is ticked off while the app stays where it was.
  { id: DONE, title: getT().reminderDone },
  { id: SNOOZE, title: getT().reminderSnooze(SNOOZE_MINUTES), snoozeMinutes: SNOOZE_MINUTES },
];

export const taskReminders = defineNotifications({
  // Android lists this name in the phone's notification settings.
  task: { label: getT().taskReminders, interruption: "active", actions: actions() },
});

/** The saved language loads after launch and can change later: the buttons under a reminder follow it. */
export function labelReminderActions() {
  if (Platform.OS !== "ios" && Platform.OS !== "android") return;
  Notifications.setNotificationCategoryAsync(
    "task",
    actions().map((action) => ({ identifier: action.id, buttonTitle: action.title, options: { opensAppToForeground: false } })),
  ).catch(() => {});
}
