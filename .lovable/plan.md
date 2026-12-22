# Sign-in and account sync for the phone app

## What is wrong today

Confirmed in the project:

- The phone app has four screens (day list, task sheet, not-found, layout) and none of them is a sign-in screen.
- The phone's task list is read from and saved to the phone only; it never contacts your backend.
- The connection file to your existing backend now exists in the phone app, but no screen uses it.

So a person who opens the phone app cannot reach the tasks they have on the web.

## What you will get

- A sign-in screen in the phone app with the same methods as the web: email and password (sign in and create account) and "Continue with Google".
- After signing in, the phone shows the same tasks as the web app, and every add, edit, completion, "move to tomorrow" and delete is saved to your account and appears on the web.
- An account screen (opened from the day list header): who is signed in, Sign out, Delete account, and a link to the privacy page.
- The app stays usable without an account: "Continue without an account" keeps tasks on the phone, as today. A "Sign in to sync" row on the day list leads to sign-in.
- On first sign-in, tasks the person created on the phone are copied into their account once; the example tasks are not.

## Steps

1. Install the phone-to-backend connection (the standard Lovable pieces for a phone app next to a web app) and the sign-in helpers for your existing accounts.
2. Add backend operations for the phone: list tasks, add a task, change a task, complete a task (a repeating task gets its next date, same rule as the web), delete a task, delete the account.
3. Build the sign-in screen: email and password with clear error messages, a Google button following Google's button rules, and the guest path.
4. Rework the phone's task store so it has two modes: on-phone (guest) and account. In account mode a tap shows its result at once and is then saved; a failed save is rolled back with a short message and Retry. The list reloads when the app returns to the foreground.
5. Add the account screen with Sign out and Delete account (asks for confirmation, since it cannot be undone).
6. Add a simple privacy page on the website and link to it from the phone.
7. Tests for the rules: guest tasks copied once at sign-in, examples never uploaded, archived tasks hidden on the phone, completing a repeating task creates the next one.
8. Check in the phone preview: create an account, add and complete tasks, confirm they appear in the web app, sign out, sign back in.

## What I need from you

- Google on the phone: in your Supabase dashboard, under Authentication, URL Configuration, Redirect URLs, add `p60c7fd6105634c988563f2afa368c73a://oauth-callback`. Without it Google sign-in on the phone returns an error; email sign-in works regardless.
- Approval of one database change (step "Delete account" below) when I reach it.
- After the work, publish the project: installed phone apps talk to the published site.

## Limits to know about

- Google sign-in works in an installed app on a phone, not in the in-editor phone preview; the button is shown disabled there with a note. I can check email sign-in in the preview, not Google.
- If you later ship to the App Store: Apple expects "Sign in with Apple" next to Google, and Lovable cannot build that for a project on its own Supabase yet. This does not affect Android.
- The web app's guest mode creates a hidden anonymous account; the phone's guest mode keeps tasks on the phone instead, so the two guest lists are separate.

## Technical details

- Run the `expo-backend-api` and `supabase-auth-expo` install scripts; mount `LovableApiGate` in `expo/app/_layout.tsx`.
- Routes under `src/routes/api/public/`: `tasks.ts` (listTasks, createTask), `tasks.$id.ts` (updateTask, deleteTask), `tasks.$id.complete.ts` (completeTask), `account.ts` (deleteAccount), `links.ts` (privacy URL). Zod schemas in `src/lib/api-schemas/task.ts`, mapping `todos` rows (`due_date`, `recurrence_type`, `order_index`, `archived`) to the phone's Task shape; `archived = true` rows are filtered out.
- Row-level security on `todos` applies, since each operation runs as the caller.
- Delete account: one migration adding a `security definer` function `delete_own_account()` that deletes the caller's `todos`, `favorite_tasks`, `profiles` rows and their `auth.users` row, with execute granted to `authenticated` only. Needed because no service role key is stored for this project.
- Google: sign-in-only PKCE client inside `expo/lib/google-sign-in.ts`, `WebBrowser.openAuthSessionAsync`, `exchangeCodeForSession`, then `setSession` on the generated client; `expo/app/oauth-callback.tsx` for Android's return link.
- `expo/lib/task-store.tsx` keeps its current interface (`add`, `complete`, `remove`, `update` with Undo) so the screens change little; pure rules stay in `expo/lib/tasks.ts`.
- New screens: `expo/app/sign-in.tsx`, `expo/app/account.tsx`; web route `src/routes/privacy.tsx`.

## Optional ideas

- Instant updates on the phone when a task changes on the web (instead of on return to the app).
- Favorites and Archive on the phone.
