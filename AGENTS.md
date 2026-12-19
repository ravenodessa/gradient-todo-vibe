 # Architecture rules

- Keep task rows memoized and apply desktop density only at the md breakpoint so mobile editing and controls remain unchanged.
- Render the desktop sync status into the header with a React portal from TodoApp so the existing sync hook remains the single source of live status.- The app runs on TanStack Start (file routes in src/routes, pages in src/pages, styles in src/styles.css with Tailwind v4 tokens); routing calls go through src/lib/router-compat.tsx because pages keep react-router calling conventions.
- Pages render on the server first: read window, localStorage and navigator only inside effects or event handlers, never during render or at module scope.
- No app-shell service worker: public/sw.js is a kill-switch that evicts the old Workbox worker, and install uses public/manifest.webmanifest only.
