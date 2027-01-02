# Security hardening

- [x] Verify and restrict profile access without breaking guest mode.
- [x] Verify profile security rules after the migration (four database regression checks passed).
- [ ] Enable leaked-password protection. Blocked: owner must enable it in external Supabase Authentication settings; requires Pro or above, and no Auth-settings update tool is available here.

# Phone app

- [x] Add the Android app with the day's task list, adding, completing, repeating, editing and moving tasks.
- [x] Connect the phone app to the existing sign-in and cloud task list (sign-in screen, sync, account screen with deletion, privacy page).
- [ ] Google sign-in on the phone. Waiting: owner adds `p60c7fd6105634c988563f2afa368c73a://oauth-callback` to the Supabase project's Authentication → URL Configuration → Redirect URLs; then try it in an installed app.
- [ ] Publish, so installed phone apps reach the new task operations. Waiting: owner publishes.
- [ ] Privacy page: owner reviews the draft text and supplies a contact address.
- [ ] Check the app on a real Android phone (only the in-editor phone preview was checked).
- [x] Search, the Archive and the day summary card in the phone app.
- [ ] Try sharing the day summary as a picture in an installed app (needs a new app build; only text sharing was checked in the in-editor preview).
