# Security hardening

- [x] Verify and restrict profile access without breaking guest mode.
- [x] Verify profile security rules after the migration (four database regression checks passed).
- [ ] Enable leaked-password protection. Blocked: owner must enable it in external Supabase Authentication settings; requires Pro or above, and no Auth-settings update tool is available here.

# Phone app

- [x] Add the Android app with the day's task list, adding, completing, repeating, editing and moving tasks.
- [ ] Connect the phone app to the existing sign-in and cloud task list. Waiting: the phone's connection file to the existing backend is created at the start of the next message; then add sign-in, sync, account deletion and a privacy screen.
- [ ] Check the app on a real Android phone (only the in-editor phone preview was checked).
