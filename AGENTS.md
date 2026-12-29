 # Architecture rules

- Keep task rows memoized and apply desktop density only at the md breakpoint so mobile editing and controls remain unchanged.
- Render the desktop sync status into the header with a React portal from TodoApp so the existing sync hook remains the single source of live status.- The app runs on TanStack Start (file routes in src/routes, pages in src/pages, styles in src/styles.css with Tailwind v4 tokens); routing calls go through src/lib/router-compat.tsx because pages keep react-router calling conventions.
- Pages render on the server first: read window, localStorage and navigator only inside effects or event handlers, never during render or at module scope.
- No app-shell service worker: public/sw.js is a kill-switch that evicts the old Workbox worker, and install uses public/manifest.webmanifest only.
- The phone app lives in expo/ (Expo Router + NativeWind) and keeps its task rules as pure functions in expo/lib/tasks.ts, mirroring the web rules and covered by `bun test` in expo/, so both apps sort, group and repeat tasks the same way.
- Phone tasks go through the store in expo/lib/task-store.tsx: on-phone storage for a guest, the account for a signed-in person, with the same interface for both so screens do not branch on it.
- A signed-in phone reads and writes only through operations declared under src/routes/api/public/ and called via the generated expo/lib/api.gen.ts, because installed app builds depend on that contract; change it additively.
- Never hand-write a Supabase client under expo/ (Lovable generates expo/integrations/supabase/client.ts); the one exception is the session-less Google sign-in exchange client in expo/lib/google-sign-in.ts, which the external-Supabase Google flow requires.
- A task's time lives in `todos.reminder_time` as one moment (`remindAt` in the phone API); the phone keeps only the HH:mm it reads as and always takes the day from the task's date, so a date changed elsewhere never leaves the time on a stale day.
