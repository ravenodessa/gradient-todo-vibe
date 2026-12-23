import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

import { useToast } from "@/components/ui/Toast";

import {
  addFavoriteToTasks,
  ApiError,
  createFavorite,
  deleteFavorite,
  listFavorites,
  type ListFavoritesOutput,
  UNKNOWN_ENUM_VALUE,
  updateFavorite,
} from "./api.gen";
import { countUse, type Favorite, sortFavorites } from "./favorites";
import { getT } from "./i18n";
import { useSession } from "./supabase-auth";
import { newId, useTasks } from "./task-store";
import { cleanTitle, dayKey } from "./tasks";

const KEY = "favorites.v1";
// Typing in a title saves on every keystroke; the account gets one save once the typing pauses.
const SAVE_DELAY = 600;

type FavoriteStore = {
  /** In the order the list shows them. */
  favorites: readonly Favorite[];
  /** False while the saved list or the account's list is being read. */
  ready: boolean;
  /** The account's list could not be loaded. */
  failed: boolean;
  reload: () => void;
  add: (title: string) => void;
  rename: (id: string, title: string) => void;
  setPinned: (id: string, pinned: boolean) => void;
  /** Returns a way back, for the Undo toast. */
  remove: (id: string) => () => void;
  /** Makes a task for today from the favorite. False when nothing was added. */
  addToTasks: (id: string) => boolean;
};

const Context = createContext<FavoriteStore | null>(null);
const noop = () => {};

type RemoteFavorite = ListFavoritesOutput["favorites"][number];

// A repeat this build does not know reads as no repeat.
const fromRemote = (favorite: RemoteFavorite): Favorite => ({
  ...favorite,
  recurrence: favorite.recurrence === UNKNOWN_ENUM_VALUE ? null : favorite.recurrence,
});

/** Favorites live on this phone for a guest and in the account for a signed-in person, behind one interface. */
export function FavoriteProvider({ children }: { children: ReactNode }) {
  const { session, loading } = useSession();
  const userId = session?.user.id ?? null;
  const mode = userId ? "account" : "guest";
  const toast = useToast();
  const { addFrom } = useTasks();

  const [guest, setGuest] = useState<readonly Favorite[]>([]);
  const [guestReady, setGuestReady] = useState(false);
  const [account, setAccount] = useState<readonly Favorite[]>([]);
  const [accountReady, setAccountReady] = useState(false);
  const [failed, setFailed] = useState(false);

  const live = useRef({ mode, guest, account, accountReady });
  live.current.mode = mode;
  live.current.accountReady = accountReady;

  // Saves on their way to the account; a fresh read is not shown over them.
  const busy = useRef(0);
  const titles = useRef(new Map<string, { title: string; timer: ReturnType<typeof setTimeout> }>());

  const saveGuest = useCallback((next: readonly Favorite[]) => {
    live.current.guest = next;
    setGuest(next);
    AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  const showAccount = useCallback((next: readonly Favorite[]) => {
    live.current.account = next;
    setAccount(next);
  }, []);

  const apply = useCallback(
    (make: (list: readonly Favorite[]) => readonly Favorite[]) => {
      if (live.current.mode === "account") showAccount(make(live.current.account));
      else saveGuest(make(live.current.guest));
    },
    [saveGuest, showAccount],
  );

  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(KEY)
      .then((saved) => (saved ? (JSON.parse(saved) as Favorite[]) : []))
      .catch(() => [] as Favorite[])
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

  /** Reads the account's list. Changes still being saved win over what it returns. */
  const reload = useCallback(async () => {
    if (live.current.mode !== "account") return;
    try {
      const { favorites } = await listFavorites();
      if (live.current.mode !== "account") return;
      setFailed(false);
      if (busy.current || titles.current.size) return;
      showAccount(favorites.map(fromRemote));
      setAccountReady(true);
    } catch {
      if (live.current.mode === "account" && !live.current.accountReady) setFailed(true);
    }
  }, [showAccount]);

  /** Runs one save to the account; when it fails, says so and shows what the account really holds. */
  const track = useCallback(
    async (save: () => Promise<unknown>, quiet = false) => {
      busy.current += 1;
      let saved = true;
      try {
        await save();
      } catch (error) {
        saved = false;
        if (!quiet && live.current.mode === "account") toast.show({ message: getT().saveFailed });
        if (quiet) throw error;
      } finally {
        busy.current -= 1;
        if (!saved) void reload();
      }
    },
    [reload, toast],
  );

  const send = useCallback(
    (save: () => Promise<unknown>) => {
      if (live.current.mode === "account") void track(save);
    },
    [track],
  );

  // Sign-in: favorites made on this phone go to the account once, then the account's list loads.
  useEffect(() => {
    if (!userId) {
      showAccount([]);
      setAccountReady(false);
      setFailed(false);
      for (const { timer } of titles.current.values()) clearTimeout(timer);
      titles.current.clear();
      return;
    }
    if (!guestReady) return;
    let cancelled = false;
    void (async () => {
      const left: Favorite[] = [];
      for (const favorite of live.current.guest) {
        try {
          await createFavorite({
            id: favorite.id,
            title: favorite.title,
            notes: favorite.notes,
            recurrence: favorite.recurrence,
            pinned: favorite.pinned,
            usageCount: favorite.usageCount,
          });
        } catch (error) {
          // 409: already there from an interrupted earlier try.
          if (!(error instanceof ApiError && error.status === 409)) left.push(favorite);
        }
      }
      if (cancelled) return;
      saveGuest(left);
      await reload();
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, guestReady, reload, saveGuest, showAccount]);

  const list = mode === "account" ? account : guest;
  const favorites = useMemo(() => sortFavorites(list), [list]);
  const ready = !loading && (mode === "account" ? accountReady : guestReady);

  const store = useMemo<FavoriteStore>(() => {
    const current = () => (live.current.mode === "account" ? live.current.account : live.current.guest);
    const waiting = () => live.current.mode === "account" && !live.current.accountReady;
    return {
      favorites,
      ready,
      failed,
      reload: () => {
        setFailed(false);
        void reload();
      },
      add: (title) => {
        const clean = cleanTitle(title);
        if (!clean || waiting()) return;
        const id = newId();
        apply((items) => [...items, { id, title: clean, notes: null, recurrence: null, pinned: false, usageCount: 0, createdAt: new Date().toISOString() }]);
        send(() => createFavorite({ id, title: clean }));
      },
      rename: (id, title) => {
        const clean = cleanTitle(title);
        if (!clean || waiting() || !current().some((item) => item.id === id)) return;
        apply((items) => items.map((item) => (item.id === id ? { ...item, title: clean } : item)));
        if (live.current.mode !== "account") return;
        const pending = titles.current.get(id);
        if (pending) clearTimeout(pending.timer);
        const timer = setTimeout(() => {
          titles.current.delete(id);
          send(() => updateFavorite({ id, title: clean }));
        }, SAVE_DELAY);
        titles.current.set(id, { title: clean, timer });
      },
      setPinned: (id, pinned) => {
        if (waiting() || !current().some((item) => item.id === id)) return;
        apply((items) => items.map((item) => (item.id === id ? { ...item, pinned } : item)));
        send(() => updateFavorite({ id, pinned }));
      },
      remove: (id) => {
        const favorite = current().find((item) => item.id === id);
        if (!favorite || waiting()) return noop;
        const pending = titles.current.get(id);
        if (pending) clearTimeout(pending.timer);
        titles.current.delete(id);
        apply((items) => items.filter((item) => item.id !== id));
        send(() => deleteFavorite({ id }));
        return () => {
          apply((items) => (items.some((item) => item.id === id) ? items : [...items, favorite]));
          send(() =>
            createFavorite({
              id,
              title: favorite.title,
              notes: favorite.notes,
              recurrence: favorite.recurrence,
              pinned: favorite.pinned,
              usageCount: favorite.usageCount,
            }),
          );
        };
      },
      addToTasks: (id) => {
        const favorite = current().find((item) => item.id === id);
        if (!favorite || waiting()) return false;
        const due = dayKey(new Date());
        // The task list saves it and reports a failure; here the count only waits for that save.
        const taskId = addFrom(favorite, due, (newTaskId) => track(() => addFavoriteToTasks({ id, taskId: newTaskId, due }), true));
        if (!taskId) return false;
        apply((items) => countUse(items, id));
        return true;
      },
    };
  }, [favorites, ready, failed, addFrom, apply, reload, send]);

  return <Context.Provider value={store}>{children}</Context.Provider>;
}

export function useFavorites(): FavoriteStore {
  const store = useContext(Context);
  if (!store) throw new Error("useFavorites needs FavoriteProvider above it");
  return store;
}
