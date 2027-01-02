import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AppState } from "react-native";

import { useToast } from "@/components/ui/Toast";

import {
  ApiError,
  clearArchive as clearArchiveRemote,
  completeTask as completeRemote,
  createTask,
  deleteTask,
  listArchive,
  listTasks,
  type ListTasksOutput,
  reopenTask as reopenRemote,
  reorderTasks as reorderRemote,
  UNKNOWN_ENUM_VALUE,
  updateTask,
} from "./api.gen";
import { getLanguage, getT } from "./i18n";
import { useSession } from "./supabase-auth";
import {
  addDays,
  archiveOf,
  cleanTitle,
  completeTask,
  dayKey,
  leftOnPhone,
  moveOverdue,
  orderBelow,
  remindAt,
  timeFromMoment,
  nextRecurrenceDate,
  reopenTask,
  reorderTasks,
  restoreTask,
  tasksToUpload,
  topOrder,
  type Task,
} from "./tasks";

const KEY = "tasks.v1";
// Typing in a title saves on every keystroke; the account gets one save once the typing pauses.
const SAVE_DELAY = 600;

type Patch = Partial<Pick<Task, "title" | "notes" | "due" | "time" | "recurrence">>;

type TaskStore = {
  tasks: readonly Task[];
  /** False while the saved list or the account's list is being read. */
  ready: boolean;
  /** guest: tasks live on this phone only. account: tasks are the signed-in person's, shared with the web app. */
  mode: "guest" | "account";
  /** The account's list could not be loaded. */
  failed: boolean;
  reload: () => void;
  add: (title: string, due: string) => void;
  /** A task made from a template, below that day's other tasks. `save` stores it in the account under the id it is given. Returns that id, or null when nothing was added. */
  addFrom: (template: Pick<Task, "title" | "notes" | "recurrence">, due: string, save: (taskId: string) => Promise<unknown>) => string | null;
  /** Each of these returns a way back, for the Undo toast. */
  complete: (id: string) => () => void;
  remove: (id: string) => () => void;
  update: (id: string, patch: Patch) => () => void;
  /** Moves every overdue task to that day. Returns how many moved and a way back. */
  moveOverdue: (to: string) => { count: number; undo: () => void };
  /** The tasks of one section in their new order, top to bottom. */
  reorder: (ids: readonly string[]) => void;
  clearExamples: () => void;
  /** Every completed task, newest first: the archive. In an account it is read when `loadArchive` is called. */
  archive: readonly Task[];
  archiveReady: boolean;
  archiveFailed: boolean;
  /** How many tasks the account's archive holds beyond the ones loaded; 0 when all of it is here. */
  archiveHidden: number;
  loadArchive: () => void;
  /** Makes an archived task open again. Returns a way back, for the Undo toast. */
  restore: (id: string) => () => void;
  /** Deletes an archived task for good. */
  removeDone: (id: string) => void;
  /** Deletes every archived task for good. */
  clearArchive: () => void;
};

const Context = createContext<TaskStore | null>(null);
const noop = () => {};

export function newId(): string {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (ch) => {
    const n = Math.floor(Math.random() * 16);
    return (ch === "x" ? n : (n & 3) | 8).toString(16);
  });
}

type RemoteTask = ListTasksOutput["tasks"][number];

// A repeat this build does not know reads as no repeat; it is never sent back, so the account keeps its value.
const fromRemote = ({ remindAt: moment, ...task }: RemoteTask): Task => ({
  ...task,
  time: timeFromMoment(moment, task.due),
  recurrence: task.recurrence === UNKNOWN_ENUM_VALUE ? null : task.recurrence,
});

// Tasks saved on the phone before tasks had a time.
const fromSaved = (task: Task): Task => ({ ...task, time: task.time ?? null });

/** What a first launch shows, so the day already has a past and something to tick. */
function exampleTasks(now: Date): Task[] {
  const today = dayKey(now);
  const ru = getLanguage() === "ru";
  const earlier = new Date(now.getTime() - 60 * 60 * 1000).toISOString();
  const base = { notes: null, time: null, recurrence: null, completed: false, completedAt: null, createdAt: earlier, example: true } as const;
  return [
    { ...base, id: newId(), title: ru ? "Оплатить интернет" : "Pay the internet bill", due: addDays(today, -1), recurrence: "monthly", order: 0 },
    { ...base, id: newId(), title: ru ? "Зарядить наушники" : "Charge the headphones", due: today, order: 1 },
    { ...base, id: newId(), title: ru ? "Стирка" : "Laundry", due: today, recurrence: "weekly", order: 2 },
    { ...base, id: newId(), title: ru ? "Записаться к стоматологу" : "Book the dentist", due: addDays(today, 1), order: 3 },
    { ...base, id: newId(), title: ru ? "Вернуть книги в библиотеку" : "Return the library books", due: addDays(today, 5), order: 4 },
    { ...base, id: newId(), title: ru ? "Утренняя пробежка" : "Morning run", due: today, order: 5, completed: true, completedAt: earlier },
    { ...base, id: newId(), title: ru ? "Полить цветы" : "Water the plants", due: today, order: 6, completed: true, completedAt: earlier },
  ];
}

export function TaskProvider({ children }: { children: ReactNode }) {
  const { session, loading } = useSession();
  const userId = session?.user.id ?? null;
  const mode = userId ? "account" : "guest";
  const toast = useToast();

  const [guest, setGuest] = useState<readonly Task[]>([]);
  const [guestReady, setGuestReady] = useState(false);
  const [account, setAccount] = useState<readonly Task[]>([]);
  const [accountReady, setAccountReady] = useState(false);
  const [failed, setFailed] = useState(false);
  // Completed tasks from the account's archive; the day list itself carries only the last two days of them.
  const [older, setOlder] = useState<readonly Task[]>([]);
  const [olderState, setOlderState] = useState<"idle" | "ready" | "failed">("idle");
  const [archiveHidden, setArchiveHidden] = useState(0);

  // The newest lists and mode, for callbacks that outlive a render.
  const live = useRef({ mode, guest, account, accountReady });
  live.current.mode = mode;
  live.current.accountReady = accountReady;

  // Saves to the account run one after another, in the order the taps happened.
  const queue = useRef<Promise<void>>(Promise.resolve());
  const writes = useRef(0);
  const unsaved = useRef(new Map<string, Patch>());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const saveGuest = useCallback((next: readonly Task[]) => {
    live.current.guest = next;
    setGuest(next);
    AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  const showAccount = useCallback((next: readonly Task[]) => {
    live.current.account = next;
    setAccount(next);
  }, []);

  const apply = useCallback(
    (make: (list: readonly Task[]) => readonly Task[]) => {
      if (live.current.mode === "account") showAccount(make(live.current.account));
      else saveGuest(make(live.current.guest));
    },
    [saveGuest, showAccount],
  );

  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(KEY)
      .then((saved) => (saved ? (JSON.parse(saved) as Task[]).map(fromSaved) : exampleTasks(new Date())))
      .catch(() => exampleTasks(new Date()))
      .then((list) => {
        if (cancelled) return;
        live.current.guest = list;
        setGuest(list);
        setGuestReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  /** Reads the account's list, after every save already on its way. Local changes made meanwhile win. */
  const reload = useCallback((): Promise<void> => {
    const run = queue.current.then(async () => {
      if (live.current.mode !== "account") return;
      const seen = writes.current;
      try {
        const { tasks } = await listTasks();
        if (live.current.mode !== "account") return;
        setFailed(false);
        if (seen !== writes.current || unsaved.current.size) return;
        showAccount(tasks.map(fromRemote));
        setAccountReady(true);
      } catch {
        if (live.current.mode === "account" && !live.current.accountReady) setFailed(true);
      }
    });
    queue.current = run;
    return run;
  }, [showAccount]);

  /** Reads the account's archive, after every save already on its way. */
  const loadArchive = useCallback(() => {
    if (live.current.mode !== "account") return;
    setOlderState((state) => (state === "failed" ? "idle" : state));
    queue.current = queue.current.then(async () => {
      if (live.current.mode !== "account") return;
      const seen = writes.current;
      try {
        const { tasks, total } = await listArchive();
        if (live.current.mode !== "account") return;
        // Something was restored or deleted meanwhile: read again, after that save.
        if (seen !== writes.current) return loadArchive();
        setOlder(tasks.map(fromRemote));
        setArchiveHidden(Math.max(0, total - tasks.length));
        setOlderState("ready");
      } catch {
        if (live.current.mode === "account") setOlderState((state) => (state === "ready" ? state : "failed"));
      }
    });
  }, []);
  const archiveLoaded = useRef(false);
  archiveLoaded.current = olderState === "ready";

  const send = useCallback(
    (save: () => Promise<unknown>) => {
      if (live.current.mode !== "account") return;
      writes.current += 1;
      const mine = writes.current;
      queue.current = queue.current.then(async () => {
        try {
          await save();
        } catch {
          if (live.current.mode !== "account") return;
          toast.show({
            message: getT().saveFailed,
            action: {
              label: getT().retry,
              onPress: () => {
                send(save);
                void reload();
              },
            },
          });
          // Back to what the account really holds, unless newer changes are already on their way.
          const truth = await listTasks().catch(() => null);
          if (truth && live.current.mode === "account" && mine === writes.current && !unsaved.current.size) {
            showAccount(truth.tasks.map(fromRemote));
          }
          if (archiveLoaded.current) loadArchive();
        }
      });
    },
    [loadArchive, reload, showAccount, toast],
  );

  const flush = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const patches = [...unsaved.current];
    unsaved.current.clear();
    for (const [id, { time: _time, ...patch }] of patches) {
      // The account keeps a task's time as one moment, so a new day or a new time both move it.
      const task = live.current.account.find((item) => item.id === id);
      const moment = _time !== undefined || patch.due !== undefined ? { remindAt: task ? remindAt(task) : null } : {};
      send(() => updateTask({ id, ...patch, ...moment }));
    }
  }, [send]);

  const saveLater = useCallback(
    (id: string, patch: Patch) => {
      if (live.current.mode !== "account") return;
      unsaved.current.set(id, { ...unsaved.current.get(id), ...patch });
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(flush, SAVE_DELAY);
    },
    [flush],
  );

  // Sign-in: the person's own tasks from this phone go to the account once, then the account's list loads.
  useEffect(() => {
    if (!userId) {
      showAccount([]);
      setAccountReady(false);
      setFailed(false);
      setOlder([]);
      setOlderState("idle");
      setArchiveHidden(0);
      unsaved.current.clear();
      return;
    }
    if (!guestReady) return;
    let cancelled = false;
    void (async () => {
      const uploaded = new Set<string>();
      // Last first: each new task goes to the top, so the phone's order survives.
      for (const task of tasksToUpload(live.current.guest).reverse()) {
        try {
          await createTask({ id: task.id, title: task.title, notes: task.notes, due: task.due, remindAt: remindAt(task), recurrence: task.recurrence });
          uploaded.add(task.id);
        } catch (error) {
          // Already there from an interrupted earlier try.
          if (error instanceof ApiError && error.status === 409) uploaded.add(task.id);
        }
      }
      if (cancelled) return;
      saveGuest(leftOnPhone(live.current.guest, uploaded));
      if (uploaded.size) toast.show({ message: getT().copied(uploaded.size) });
      await reload();
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, guestReady, reload, saveGuest, showAccount, toast]);

  // Back in the app: pick up what changed on the web. Leaving it: save what was still being typed.
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void reload();
      else flush();
    });
    return () => subscription.remove();
  }, [reload, flush]);

  const tasks = mode === "account" ? account : guest;
  const ready = !loading && (mode === "account" ? accountReady : guestReady);
  const archive = useMemo(() => archiveOf(tasks, mode === "account" ? older : []), [tasks, mode, older]);
  const archiveNow = useRef(archive);
  archiveNow.current = archive;

  const store = useMemo<TaskStore>(() => {
    const current = () => (live.current.mode === "account" ? live.current.account : live.current.guest);
    const waiting = () => live.current.mode === "account" && !live.current.accountReady;
    return {
      tasks,
      ready,
      mode,
      failed,
      reload: () => {
        setFailed(false);
        void reload();
      },
      add: (title, due) => {
        const clean = cleanTitle(title);
        if (!clean || waiting()) return;
        const id = newId();
        apply((list) => [
          { id, title: clean, notes: null, due, time: null, recurrence: null, order: topOrder(list), completed: false, completedAt: null, createdAt: new Date().toISOString() },
          ...list,
        ]);
        flush();
        send(() => createTask({ id, title: clean, due }));
      },
      addFrom: (template, due, save) => {
        const clean = cleanTitle(template.title);
        if (!clean || waiting()) return null;
        const id = newId();
        apply((list) => [
          ...list,
          { id, title: clean, notes: template.notes, due, time: null, recurrence: template.recurrence, order: orderBelow(list, due), completed: false, completedAt: null, createdAt: new Date().toISOString() },
        ]);
        flush();
        send(() => save(id));
        return id;
      },
      complete: (id) => {
        const task = current().find((item) => item.id === id);
        if (!task || task.completed || waiting()) return noop;
        const now = new Date();
        const nextId = task.recurrence ? newId() : null;
        apply((list) => completeTask(list, id, now, nextId ?? newId()));
        const nextDue = task.recurrence ? nextRecurrenceDate(task.due ?? dayKey(now), task.recurrence) : null;
        // The repeat keeps the time of day, on its own date.
        const next = nextDue && nextId ? { id: nextId, due: nextDue, remindAt: remindAt({ due: nextDue, time: task.due ? task.time : null }) } : null;
        flush();
        send(() => completeRemote(next ? { id, next } : { id }));
        return () => {
          apply((list) => reopenTask(list, id, nextId));
          send(() => reopenRemote(nextId ? { id, nextId } : { id }));
        };
      },
      remove: (id) => {
        const task = current().find((item) => item.id === id);
        if (!task || waiting()) return noop;
        apply((list) => list.filter((item) => item.id !== id));
        flush();
        send(() => deleteTask({ id }));
        return () => {
          apply((list) => (list.some((item) => item.id === id) ? list : [...list, task]));
          send(() => createTask({ id, title: task.title, notes: task.notes, due: task.due, remindAt: remindAt(task), recurrence: task.recurrence, order: Math.round(task.order) }));
        };
      },
      update: (id, patch) => {
        const task = current().find((item) => item.id === id);
        if (!task || waiting()) return noop;
        const before: Patch = {};
        if ("title" in patch) before.title = task.title;
        if ("notes" in patch) before.notes = task.notes;
        if ("due" in patch) before.due = task.due;
        if ("time" in patch) before.time = task.time;
        if ("recurrence" in patch) before.recurrence = task.recurrence;
        apply((list) => list.map((item) => (item.id === id ? { ...item, ...patch } : item)));
        saveLater(id, patch);
        return () => {
          apply((list) => list.map((item) => (item.id === id ? { ...item, ...before } : item)));
          saveLater(id, before);
        };
      },
      moveOverdue: (to) => {
        const today = dayKey(new Date());
        const before = current().filter((task) => !task.completed && task.due !== null && task.due < today);
        if (!before.length || waiting()) return { count: 0, undo: noop };
        apply((list) => moveOverdue(list, today, to));
        for (const task of before) saveLater(task.id, { due: to });
        return {
          count: before.length,
          undo: () => {
            // Only tasks still on the day they were moved to go back: one changed since keeps its change.
            const back = new Map(before.map((task) => [task.id, task.due]));
            const returned = current().filter((task) => back.has(task.id) && task.due === to);
            apply((list) => list.map((task) => (back.has(task.id) && task.due === to ? { ...task, due: back.get(task.id) ?? null } : task)));
            for (const task of returned) saveLater(task.id, { due: back.get(task.id) ?? null });
          },
        };
      },
      reorder: (ids) => {
        if (!ids.length || waiting()) return;
        apply((list) => reorderTasks(list, ids));
        flush();
        send(() => reorderRemote({ ids: [...ids] }));
      },
      clearExamples: () => {
        apply((list) => list.filter((task) => !task.example));
      },
      archive,
      archiveReady: ready && (mode === "guest" || olderState === "ready"),
      archiveFailed: mode === "account" && olderState === "failed",
      archiveHidden: mode === "account" ? archiveHidden : 0,
      loadArchive,
      restore: (id) => {
        const task = archiveNow.current.find((item) => item.id === id);
        if (!task || waiting()) return noop;
        apply((list) => restoreTask(list, task));
        flush();
        send(() => reopenRemote({ id }));
        return () => {
          apply((list) => list.map((item) => (item.id === id ? task : item)));
          send(() => completeRemote({ id }));
        };
      },
      removeDone: (id) => {
        if (waiting() || !archiveNow.current.some((item) => item.id === id)) return;
        apply((list) => list.filter((item) => item.id !== id));
        setOlder((list) => list.filter((item) => item.id !== id));
        flush();
        send(() => deleteTask({ id }));
      },
      clearArchive: () => {
        if (waiting() || !archiveNow.current.length) return;
        apply((list) => list.filter((task) => !task.completed));
        setOlder([]);
        setArchiveHidden(0);
        flush();
        send(() => clearArchiveRemote());
      },
    };
  }, [tasks, ready, mode, failed, archive, olderState, archiveHidden, apply, flush, loadArchive, reload, saveLater, send]);

  return <Context.Provider value={store}>{children}</Context.Provider>;
}

export function useTasks(): TaskStore {
  const store = useContext(Context);
  if (!store) throw new Error("useTasks needs TaskProvider above it");
  return store;
}
