# Phase 14 — Job search UI

**Result:** `/jobs` has keyword and city inputs, result cards with a link to the employer's site, Previous/Next pages driven by `hasMore`, and four states: loading (grey placeholder cards), results, nothing found, and error. The search lives in the address (`?q=…&location=…&page=…`), so reload and Back keep it. 7 component tests cover it with the API mocked.

**Still open:** "page 2 shows different jobs" with real data needs your Adzuna keys (the component test covers it with fake data).

## Questions to answer in your own words

1. `useJobSearch` returns one of four shapes (`idle`, `loading`, `error`, `done`). Why is that safer than three separate `isLoading`, `error`, `data` variables? Describe a bug the separate variables allow.
2. The effect creates an `AbortController` and aborts it in the cleanup. What goes wrong without it if you click Next twice quickly and the first answer arrives last?
3. Why store the search in the URL instead of only in `useState`? Name two things a user can now do that they couldn't before.
4. We search when you press Search, not on every key press. What is **debouncing**, and when would it be the better choice? What would it cost here, given each search may call Adzuna?
5. The employer link uses `target="_blank" rel="noopener noreferrer"`. What does `noopener` protect against?
6. The 503 message says "not available right now" instead of the server's text ("not configured on this server"). Why not show the server's message to users?
7. The loading state shows grey cards shaped like results (a "skeleton"). Why is that nicer than a spinner?

## Try it yourself

- Open http://localhost:5173/jobs?q=react&location=chennai directly
- With Adzuna keys set, click Next and then Back in the browser
