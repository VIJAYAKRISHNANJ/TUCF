# Phase 12 — Frontend skeleton

**Result:** The web app starts at http://localhost:5173. It has a router, a layout with a navbar and footer, a light/dark toggle that survives a reload, and an axios client that reaches the API through Vite's `/api` proxy. `npm run build` and `npm run lint` pass.

## Questions to answer in your own words

1. `Navbar` and `ThemeToggle` are components. What is a component, and what are **props**? Find the one component in this phase that takes props, and say what it does with them.
2. The theme is read twice: once by the small script in `index.html` and again by `useTheme`. Why can't React alone do it? What would the user see on every page load without the script? (Hint: "flash".)
3. Old setup: Vite forwarded `/jobs` and `/auth` straight to the API. New setup: only `/api/*`, with the prefix removed. What went wrong when you pressed F5 on the `/jobs` page in the old setup?
4. In development the proxy makes the browser think the API is on port 5173. Why does that avoid CORS errors? What changes when the app is deployed (see `VITE_API_URL`)?
5. `<Outlet />` in `Layout.tsx`: what appears there, and why does that keep the navbar on every page?
6. `HomePage` sets `cancelled = true` in its effect's cleanup. What warning or bug does that prevent when you leave the page before the API answers?
7. Read one Tailwind class list, such as `rounded-lg bg-indigo-600 px-4 py-2 hover:bg-indigo-500 dark:...`. What does each class do? Why is `dark:` only active when `<html>` has the `dark` class?

## Try it yourself

- Start the backend, then `cd Frontend && npm run dev`, and open http://localhost:5173
- Stop the backend and reload: the home page says "API: offline"
- Toggle the theme, press F5, then check DevTools → Application → Local Storage → `theme`
