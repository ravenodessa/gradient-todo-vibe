import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

import type { Recurrence } from "./tasks";

const en = {
  overdue: "Overdue",
  today: "Today",
  loadingTasks: "Loading your tasks…",
  tomorrow: "Tomorrow",
  later: "Later",
  nextWeek: "Next week",
  addPlaceholder: "Add a task",
  addTask: "Add task",
  doneToday: (done: number, total: number) => `Done today: ${done} of ${total}`,
  doneTodayLabel: "Done today",
  left: (count: number) => `Left: ${count}`,
  completed: "Task completed",
  deleted: "Task deleted",
  moved: "Moved to tomorrow",
  allToToday: "All to today",
  allToTomorrow: "All to tomorrow",
  moveOverdueToToday: "Move all overdue tasks to today",
  moveOverdueToTomorrow: "Move all overdue tasks to tomorrow",
  overdueMoved: (count: number, tomorrow: boolean) => `${count === 1 ? "1 task" : `${count} tasks`} moved to ${tomorrow ? "tomorrow" : "today"}`,
  undo: "Undo",
  allClear: "All clear",
  allClearBody: "New tasks appear here.",
  examples: "These are example tasks.",
  clearExamples: "Clear examples",
  complete: (title: string) => `Complete ${title}`,
  moveToTomorrow: "Move to tomorrow",
  moveToNextWeek: "Move to next week",
  movedToNextWeek: "Moved to next week",
  task: "Task",
  title: "Title",
  notes: "Notes",
  notesPlaceholder: "Notes or a link",
  date: "Date",
  noDate: "No date",
  repeat: "Repeat",
  remind: "Remind me",
  time: "Time",
  remindersOff: "Notifications are off for this app, so the reminder will not arrive.",
  openSettings: "Open settings",
  remindersPhoneOnly: "Reminders arrive in the app installed on a phone.",
  reminderPast: "This time has already passed, so no reminder will come.",
  taskReminders: "Task reminders",
  reminderDone: "Complete",
  snooze: "Snooze",
  snoozeFor: (minutes: number) => (minutes < 60 ? `${minutes} minutes` : minutes === 60 ? "1 hour" : `${minutes / 60} hours`),
  snoozeTomorrow: "Tomorrow",
  snoozedUntil: (time: string) => `Snoozed until ${time}`,
  snoozedTomorrow: (time: string) => `Snoozed until tomorrow, ${time}`,
  delete: "Delete task",
  openLink: "Open link",
  signIn: "Sign in",
  createAccount: "Create account",
  signInLead: "Sign in to see your tasks from the web and keep both in sync.",
  email: "Email",
  password: "Password",
  signingIn: "Signing in…",
  creatingAccount: "Creating account…",
  noAccount: "No account yet? Create one",
  haveAccount: "Already have an account? Sign in",
  or: "or",
  continueWithGoogle: "Continue with Google",
  googleOnPhoneOnly: "Google sign-in works in the app installed on a phone.",
  continueAsGuest: "Continue without an account",
  guestNote: "Without an account, tasks stay on this phone only.",
  syncTitle: "Sign in to sync",
  syncBody: "See your tasks from the web here.",
  account: "Account",
  signedInAs: "Signed in as",
  signOut: "Sign out",
  signedOut: "Signed out",
  deleteAccount: "Delete account",
  deleteConfirmTitle: "Delete your account?",
  deleteConfirmBody: "Your account and all your tasks are removed for good, here and on the web. This cannot be undone.",
  deleteConfirm: "Delete account and tasks",
  deleting: "Deleting…",
  accountDeleted: "Account deleted",
  deleteFailed: "Couldn't delete the account. Try again.",
  cancel: "Cancel",
  privacy: "Privacy policy",
  linkFailed: "Couldn't open the page. Try again.",
  loadFailed: "Couldn't load your tasks",
  loadFailedBody: "Check your connection and try again.",
  retry: "Retry",
  saveFailed: "Couldn't save the change",
  copied: (count: number) => (count === 1 ? "1 task from this phone added to your account" : `${count} tasks from this phone added to your account`),
  confirmEmail: "Check your email to confirm your account, then sign in.",
  fillBoth: "Enter your email and password.",
  authErrors: {
    wrong: "Wrong email or password.",
    unconfirmed: "Confirm your email first: open the link we sent you.",
    exists: "This email already has an account. Sign in instead.",
    weak: "Choose a longer password: at least 6 characters.",
    email: "That email address doesn't look right.",
    busy: "Too many attempts. Try again in a minute.",
    offline: "Couldn't reach the server. Check your connection and try again.",
    other: "Sign-in didn't work. Try again.",
    google: "Google sign-in didn't work. Try again.",
  },
  language: "Language",
  dictate: "Dictate a task",
  stopDictation: "Stop dictation",
  listening: "Listening…",
  voiceUnavailable: "Voice input isn't available on this phone yet",
  voiceDenied: "Allow the microphone in the phone's settings to dictate",
  voiceFailed: "Couldn't hear that. Try again",
  favorites: "Favorites",
  favorite: "Favorite",
  favoritePlaceholder: "New favorite task",
  addFavorite: "Add to favorites",
  addToToday: "Add to today's tasks",
  addTitleToToday: (title: string) => `Add ${title} to today's tasks`,
  addedToToday: "Added to today's tasks",
  pin: "Pin to top",
  unpin: "Unpin",
  deleteFavorite: "Delete favorite",
  favoriteDeleted: "Favorite deleted",
  noFavorites: "No favorites yet",
  noFavoritesBody: "Save the tasks you add often, then add them to today in one tap.",
  favoritesLoadFailed: "Couldn't load your favorites",
  favoritesTotal: (count: number) => `Favorites: ${count}`,
  timesAdded: (count: number) => `Added ${count} times`,
  search: "Search",
  searchPlaceholder: "Search tasks and the archive",
  searchHintTitle: "Find a task",
  searchHint: "Type a word from its title or notes.",
  nothingFound: "Nothing found",
  nothingFoundBody: "Try another word.",
  clearSearch: "Clear search",
  tasks: "Tasks",
  archive: "Archive",
  archiveEmpty: "The archive is empty",
  archiveEmptyBody: "Completed tasks appear here.",
  archiveTotal: (count: number) => `In the archive: ${count}`,
  archiveCut: (count: number) => `Showing the latest ${count}`,
  archiveLoadFailed: "Couldn't load the archive",
  doneOnDay: (day: string) => `Completed: ${day}`,
  restore: "Restore",
  restoreTitle: (title: string) => `Restore ${title}`,
  restored: "Task is back in your list",
  deleteForever: "Delete",
  deleteTitleForever: (title: string) => `Delete ${title} forever`,
  deletedForever: "Deleted from the archive",
  deleteAll: "Delete all",
  deleteAllTitle: "Delete every task in the archive?",
  deleteAllBody: "They are removed for good. This cannot be undone.",
  archiveCleared: "Archive cleared",
  summary: "Daily win",
  summaryCount: (count: number) => (count === 1 ? "1 task completed" : `${count} tasks completed`),
  summaryMore: (count: number) => `…and ${count} more`,
  summaryEmpty: "No completed tasks today yet",
  summaryEmptyBody: "Tick a task off and it shows up here.",
  backToTasks: "Back to tasks",
  share: "Share",
  shareFailed: "Couldn't open sharing on this device",
  recurrence: {
    none: "No repeat",
    daily: "Daily",
    weekdays: "Weekdays",
    weekends: "Weekends",
    weekly: "Weekly",
    monthly: "Monthly",
    yearly: "Yearly",
  } satisfies Record<Recurrence | "none", string>,
};

const ru: typeof en = {
  overdue: "Просрочено",
  today: "Сегодня",
  loadingTasks: "Загружаем ваши задачи…",
  tomorrow: "Завтра",
  later: "Позже",
  nextWeek: "Через неделю",
  addPlaceholder: "Новая задача",
  addTask: "Добавить задачу",
  doneToday: (done, total) => `Сделано сегодня: ${done} из ${total}`,
  doneTodayLabel: "Сделано сегодня",
  left: (count) => `Осталось: ${count}`,
  completed: "Задача выполнена",
  deleted: "Задача удалена",
  moved: "Перенесено на завтра",
  allToToday: "Все на сегодня",
  allToTomorrow: "Все на завтра",
  moveOverdueToToday: "Перенести все просроченные на сегодня",
  moveOverdueToTomorrow: "Перенести все просроченные на завтра",
  overdueMoved: (count, tomorrow) => `Перенесено на ${tomorrow ? "завтра" : "сегодня"}: ${count}`,
  undo: "Отменить",
  allClear: "Всё сделано",
  allClearBody: "Новые задачи появятся здесь.",
  examples: "Это примеры задач.",
  clearExamples: "Убрать примеры",
  complete: (title) => `Выполнить: ${title}`,
  moveToTomorrow: "На завтра",
  moveToNextWeek: "На следующую неделю",
  movedToNextWeek: "Перенесено на следующую неделю",
  task: "Задача",
  title: "Название",
  notes: "Заметки",
  notesPlaceholder: "Заметка или ссылка",
  date: "Дата",
  noDate: "Без даты",
  repeat: "Повтор",
  remind: "Напомнить",
  time: "Время",
  remindersOff: "Уведомления для приложения выключены, поэтому напоминание не придёт.",
  openSettings: "Открыть настройки",
  remindersPhoneOnly: "Напоминания приходят в приложении, установленном на телефон.",
  reminderPast: "Это время уже прошло, напоминание не придёт.",
  taskReminders: "Напоминания о задачах",
  reminderDone: "Завершить",
  snooze: "Отложить",
  snoozeFor: (minutes) => (minutes < 60 ? `На ${minutes} минут` : minutes === 60 ? "На 1 час" : `На ${minutes / 60} часа`),
  snoozeTomorrow: "На завтра",
  snoozedUntil: (time) => `Отложено до ${time}`,
  snoozedTomorrow: (time) => `Отложено на завтра, ${time}`,
  delete: "Удалить задачу",
  openLink: "Открыть ссылку",
  signIn: "Войти",
  createAccount: "Создать аккаунт",
  signInLead: "Войдите, чтобы видеть задачи из веб-версии и держать их в синхронизации.",
  email: "Email",
  password: "Пароль",
  signingIn: "Входим…",
  creatingAccount: "Создаём аккаунт…",
  noAccount: "Нет аккаунта? Создать",
  haveAccount: "Уже есть аккаунт? Войти",
  or: "или",
  continueWithGoogle: "Продолжить с Google",
  googleOnPhoneOnly: "Вход через Google работает в приложении, установленном на телефон.",
  continueAsGuest: "Продолжить без аккаунта",
  guestNote: "Без аккаунта задачи хранятся только на этом телефоне.",
  syncTitle: "Войдите для синхронизации",
  syncBody: "Задачи из веб-версии появятся здесь.",
  account: "Аккаунт",
  signedInAs: "Вы вошли как",
  signOut: "Выйти",
  signedOut: "Вы вышли",
  deleteAccount: "Удалить аккаунт",
  deleteConfirmTitle: "Удалить аккаунт?",
  deleteConfirmBody: "Аккаунт и все задачи будут удалены навсегда — здесь и в веб-версии. Это нельзя отменить.",
  deleteConfirm: "Удалить аккаунт и задачи",
  deleting: "Удаляем…",
  accountDeleted: "Аккаунт удалён",
  deleteFailed: "Не удалось удалить аккаунт. Попробуйте ещё раз.",
  cancel: "Отмена",
  privacy: "Политика конфиденциальности",
  linkFailed: "Не удалось открыть страницу. Попробуйте ещё раз.",
  loadFailed: "Не удалось загрузить задачи",
  loadFailedBody: "Проверьте соединение и попробуйте снова.",
  retry: "Повторить",
  saveFailed: "Не удалось сохранить изменение",
  copied: (count) => `Задач с этого телефона добавлено в аккаунт: ${count}`,
  confirmEmail: "Подтвердите аккаунт по ссылке из письма, затем войдите.",
  fillBoth: "Введите email и пароль.",
  authErrors: {
    wrong: "Неверный email или пароль.",
    unconfirmed: "Сначала подтвердите email: откройте ссылку из письма.",
    exists: "Аккаунт с таким email уже есть. Войдите.",
    weak: "Выберите пароль длиннее: не меньше 6 символов.",
    email: "Проверьте адрес email.",
    busy: "Слишком много попыток. Попробуйте через минуту.",
    offline: "Нет связи с сервером. Проверьте соединение и попробуйте снова.",
    other: "Не получилось войти. Попробуйте ещё раз.",
    google: "Не получилось войти через Google. Попробуйте ещё раз.",
  },
  language: "Язык",
  dictate: "Надиктовать задачу",
  stopDictation: "Остановить диктовку",
  listening: "Говорите…",
  voiceUnavailable: "Голосовой ввод пока недоступен на этом телефоне",
  voiceDenied: "Разрешите доступ к микрофону в настройках телефона",
  voiceFailed: "Не удалось распознать. Попробуйте ещё раз",
  favorites: "Избранное",
  favorite: "Избранная задача",
  favoritePlaceholder: "Новая избранная задача",
  addFavorite: "Добавить в избранное",
  addToToday: "Добавить в задачи на сегодня",
  addTitleToToday: (title) => `Добавить в задачи на сегодня: ${title}`,
  addedToToday: "Добавлено в задачи на сегодня",
  pin: "Закрепить вверху",
  unpin: "Открепить",
  deleteFavorite: "Удалить из избранного",
  favoriteDeleted: "Удалено из избранного",
  noFavorites: "В избранном пока пусто",
  noFavoritesBody: "Сохраняйте задачи, которые добавляете часто, и добавляйте их на сегодня одним нажатием.",
  favoritesLoadFailed: "Не удалось загрузить избранное",
  favoritesTotal: (count) => `Всего в избранном: ${count}`,
  timesAdded: (count) => `Добавлялась раз: ${count}`,
  search: "Поиск",
  searchPlaceholder: "Поиск по задачам и архиву",
  searchHintTitle: "Найти задачу",
  searchHint: "Введите слово из названия или заметки.",
  nothingFound: "Ничего не найдено",
  nothingFoundBody: "Попробуйте другое слово.",
  clearSearch: "Очистить поиск",
  tasks: "Задачи",
  archive: "Архив",
  archiveEmpty: "Архив пуст",
  archiveEmptyBody: "Здесь появляются выполненные задачи.",
  archiveTotal: (count) => `Всего в архиве: ${count}`,
  archiveCut: (count) => `Показаны последние ${count}`,
  archiveLoadFailed: "Не удалось загрузить архив",
  doneOnDay: (day) => `Выполнено: ${day}`,
  restore: "Восстановить",
  restoreTitle: (title) => `Восстановить: ${title}`,
  restored: "Задача возвращена в список",
  deleteForever: "Удалить",
  deleteTitleForever: (title) => `Удалить навсегда: ${title}`,
  deletedForever: "Удалено из архива",
  deleteAll: "Удалить все",
  deleteAllTitle: "Удалить все задачи из архива?",
  deleteAllBody: "Они удаляются навсегда. Отменить это нельзя.",
  archiveCleared: "Архив очищен",
  summary: "Итоги дня",
  summaryCount: (count) => `Выполнено задач: ${count}`,
  summaryMore: (count) => `…и ещё ${count}`,
  summaryEmpty: "Сегодня ещё нет выполненных задач",
  summaryEmptyBody: "Отметьте задачу выполненной — и она появится здесь.",
  backToTasks: "К задачам",
  share: "Поделиться",
  shareFailed: "На этом устройстве не получилось открыть «Поделиться»",
  recurrence: {
    none: "Без повтора",
    daily: "Ежедневно",
    weekdays: "По будням",
    weekends: "По выходным",
    weekly: "Еженедельно",
    monthly: "Ежемесячно",
    yearly: "Ежегодно",
  },
};

export type Language = "en" | "ru";
export type Strings = typeof en;

/** Each language under its own name, as the language menu lists it. */
export const LANGUAGES: { code: Language; name: string }[] = [
  { code: "en", name: "English" },
  { code: "ru", name: "Русский" },
];

const strings: Record<Language, Strings> = { en, ru };

function deviceLanguage(): Language {
  try {
    return Intl.DateTimeFormat().resolvedOptions().locale.toLowerCase().startsWith("ru") ? "ru" : "en";
  } catch {
    return "en";
  }
}

const KEY = "language.v1";
// The phone's own language until the person picks one; the pick is kept on the phone.
let language: Language = deviceLanguage();
let loaded = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

AsyncStorage.getItem(KEY)
  .then((saved) => {
    if (saved === "en" || saved === "ru") language = saved;
  })
  .catch(() => {})
  .finally(() => {
    loaded = true;
    emit();
  });

export function setLanguage(next: Language) {
  if (next === language) return;
  language = next;
  AsyncStorage.setItem(KEY, next).catch(() => {});
  emit();
}

/** The language right now, for code outside a component. */
export const getLanguage = () => language;
/** The strings right now, for code outside a component; a component reads `useT()` so it follows a switch. */
export const getT = () => strings[language];

const isLoaded = () => loaded;
/** False until storage has answered which language was picked; the root layout holds its first frame for it. */
export const useLanguageReady = () => useSyncExternalStore(subscribe, isLoaded, isLoaded);
export const useLanguage = () => useSyncExternalStore(subscribe, getLanguage, getLanguage);
export const useT = () => strings[useLanguage()];

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** "Saturday, 19 December": the day as the screen's title. */
export function longDay(date: Date): string {
  return capital(date.toLocaleDateString(language, { weekday: "long", day: "numeric", month: "long" }));
}

/** "Sat, 19 Dec": a task's date beside its title. */
export function shortDay(date: Date): string {
  return capital(date.toLocaleDateString(language, { weekday: "short", day: "numeric", month: "short" }));
}

/** "14:30" or "2:30 PM": a task's time of day (HH:mm) in the app's language. */
export function clock(time: string): string {
  const [hours = 0, minutes = 0] = time.split(":").map(Number);
  return new Date(2000, 0, 1, hours, minutes).toLocaleTimeString(language, { hour: "numeric", minute: "2-digit" });
}
