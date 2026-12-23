# Phase 15 — Saved and applied jobs UI

**Result:** Every job card has **Save/Saved** and **Apply/Applied** buttons. Clicks show at once and are undone if the API refuses. A repeat save (409) shows "Already in your saved jobs." `/saved` and `/applied` list your jobs, newest first. The lists are shared by every page through `MyJobsContext`.

## Questions to answer in your own words

1. **Optimistic update:** the button turns "Saved" before the API answers. What does the user gain? What must the code do if the API then fails, and where does `save()` do it?
2. A 409 on save is treated as success ("already saved") instead of an error. Why is that the right answer for the user? When could it happen (hint: two tabs)?
3. Why does `apply()` open the employer page **before** awaiting the API call? What do browsers do with `window.open` called after an `await`?
4. `MyJobsContext` loads saved and applied jobs once at login. The Jobs page and the Saved page both read it. What would go wrong if each page kept its own copy in `useState`?
5. `unsave` keeps the old list in `before` and puts it back on failure. Why not just re-fetch the list from the API instead?
6. When you log out, the saved list is emptied. What would the next person on the same computer see otherwise?
7. Look at the tests: how do they make the API "never answer" to prove the button changes before the response?

## Try it yourself

- Save a job, reload the page, open Saved
- Save the same job in two tabs, then click Save in the second tab
