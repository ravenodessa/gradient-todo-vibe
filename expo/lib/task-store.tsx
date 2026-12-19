import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

import { locale } from "./i18n";
import { addDays, cleanTitle, completeTask, dayKey, topOrder, type Task } from "./tasks";

const KEY = "tasks.v1";

type Patch = Partial<Pick<Task, "title" | "notes" | "due" | "recurrence">>;

type TaskStore = {
  tasks: readonly Task[];
  /** False for the first few milliseconds, while the saved list is read. */
  ready: boolean;
  add: (title: string, due: string) => void;
  /** Each of these returns a way back, for the Undo toast. */
  complete: (id: string) => () => void;
  remove: (id: string) => () => void;
  update: (id: string, patch: Patch) => () => void;
  clearExamples: () => void;
};

const Context = createContext<TaskStore | null>(null);

function newId(): string {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (ch) => {
    const n = Math.floor(Math.random() * 16);
    return (ch === "x" ? n : (n & 3) | 8).toString(16);
  });
}

/** What a first launch shows, so the day already has a past and something to tick. */
function exampleTasks(now: Date): Task[] {
  const today = dayKey(now);
  const ru = locale === "ru";
  const earlier = new Date(now.getTime() - 60 * 60 * 1000).toISOString();
  const base = { notes: null, recurrence: null, completed: false, completedAt: null, createdAt: earlier, example: true } as const;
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
  const [tasks, setTasks] = useState<readonly Task[]>([]);
  const [ready, setReady] = useState(false);
  const latest = useRef<readonly Task[]>([]);

  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(KEY)
      .then((saved) => (saved ? (JSON.parse(saved) as Task[]) : exampleTasks(new Date())))
      .catch(() => exampleTasks(new Date()))
      .then((list) => {
        if (cancelled) return;
        latest.current = list;
        setTasks(list);
        setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const commit = useCallback((next: readonly Task[]) => {
    latest.current = next;
    setTasks(next);
    AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  const change = useCallback(
    (make: (list: readonly Task[]) => readonly Task[]) => {
      const before = latest.current;
      commit(make(before));
      return () => commit(before);
    },
    [commit],
  );

  const store = useMemo<TaskStore>(
    () => ({
      tasks,
      ready,
      add: (title, due) => {
        const clean = cleanTitle(title);
        if (!clean) return;
        change((list) => [
          { id: newId(), title: clean, notes: null, due, recurrence: null, order: topOrder(list), completed: false, completedAt: null, createdAt: new Date().toISOString() },
          ...list,
        ]);
      },
      complete: (id) => change((list) => completeTask(list, id, new Date(), newId())),
      remove: (id) => change((list) => list.filter((task) => task.id !== id)),
      update: (id, patch) => change((list) => list.map((task) => (task.id === id ? { ...task, ...patch } : task))),
      clearExamples: () => {
        change((list) => list.filter((task) => !task.example));
      },
    }),
    [tasks, ready, change],
  );

  return <Context.Provider value={store}>{children}</Context.Provider>;
}

export function useTasks(): TaskStore {
  const store = useContext(Context);
  if (!store) throw new Error("useTasks needs TaskProvider above it");
  return store;
}
