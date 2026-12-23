# Phase 19 — Resume builder UI

**Result:** `/resumes` lists your resumes, lets you create and delete them, and shows the plan limit message with a link to Plans. `/resumes/:id` is the editor. On the left: name, personal details, summary, experience, education, projects and skills. Entries can be added and removed. On the right: a live preview. Changes save themselves 1 second after you stop typing ("Unsaved changes…" → "Saving…" → "All changes saved"). Edits not yet sent go out when you leave the page.

Also fixed: the "Cannot reach the server" screen from Phase 17 retried only once. It now retries every 5 seconds until the API answers.

## Questions to answer in your own words

1. All edits go through one `editorReducer` instead of many `useState` calls. Name two benefits (hint: testing, and the `version` counter).
2. The reducer always returns **new** objects (`{ ...s, summary }`) and never changes `state`. What would React fail to notice if it did `state.sections.summary = value`?
3. Autosave waits 1 second after the **last** key press (debounce). How many PATCH requests does typing a 40-letter summary send? How many without the debounce?
4. `useAutosave` keeps the latest value in a `useRef`. Why can't the timer callback simply use the `value` from the render that set it?
5. What happens to edits typed in the last second before you click "All resumes"? Find the code that handles it.
6. Each editor field is a separate small component (`ListEditor`, `SkillsEditor`…). How did splitting the form into components help here?
7. The Phase 17 retry bug: `setTimeout` inside `useEffect(…, [status])` ran only once. Why didn't the effect run again after the second failure?

## Try it yourself

- Create a resume, type in Summary, watch the status line, then reload
- Turn off Wi-Fi (or stop the backend), type, and read the status line
