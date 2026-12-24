# Phase 23 — Portfolio

**Result:** each user can have one public portfolio (name, headline, bio, up to 12 projects and 8 links) at **`/p/<slug>`**. Anyone can open it without logging in. Every open counts a view, and the dashboard shows the count.

**API** (`src/portfolio`):
| Route | Who | What |
|---|---|---|
| `GET /portfolio` | logged in | your portfolio, 404 before the first save |
| `PUT /portfolio` | Starter+ | create or replace; a taken slug is 409 |
| `DELETE /portfolio` | logged in | removes it and frees the slug (204) |
| `GET /portfolio/public/:slug` | anyone | the public fields only, +1 view; 404 if unknown or the owner is on Free |

**Rules worth knowing:**
- **Slug:** 3–40 characters, lower-case letters, digits and single hyphens (`asha-rao`). It is lower-cased before checking, and names like `admin` or `login` are reserved.
- **Who wins a slug:** the database's unique index decides. Prisma's P2002 error becomes a 409, so two people saving the same slug at once can't both get it.
- **Views:** `views: { increment: 1 }` runs `views = views + 1` inside Postgres. The e2e test sends 5 views at once and checks that all 5 count.
- **Links:** only `http(s)` links are accepted. A `javascript:` link on a public page would run code in every visitor's browser. The page also refuses to render any other link (`safeHref`), and it uses `rel="noopener noreferrer nofollow"`.
- **Free owners:** the page returns 404 while the owner is on Free. The data stays and comes back after an upgrade.
- **StrictMode:** React runs effects twice in development, which would count 2 views per visit. A `useRef` guard makes one visit one request (checked: 1 view in the database after one visit).
- **SEO:** `usePageMeta` sets `<title>` and the meta description for the page. It is a single-page app, so crawlers that don't run JavaScript only see `index.html`.

The old `POST /portfolio/generate` stub is gone.

## Questions to answer in your own words

1. The editor could ask "is this slug free?" before saving. Why does the server still rely on the unique index and P2002, not on that check? Describe the race step by step.
2. `views: { increment: 1 }` vs. `findUnique` then `update({ views: old + 1 })`: show with two requests and a timeline how the second loses a view. What does Postgres do so `increment` can't lose one?
3. Every page load counts a view, including the owner's and a bot's, and refreshes. List three ways to make the number more honest, and the cost of each (privacy, storage, complexity).
4. The public endpoint returns a different `select` from the owner's. What would leak if it returned the whole row? Why is it safer to *list* allowed fields than to *remove* private ones?
5. React escapes text, so `<b>` in the bio shows as text. Name the one React feature that would turn it back into HTML. Then explain why links need their own check even though React escapes text.
6. When the owner's plan ends, the page answers 404 rather than 403. From the visitor's side, why is 404 the better answer? What does the owner lose and keep?
7. `document.title` set by JavaScript works for browser tabs but not for many link previews (WhatsApp, LinkedIn). Why not, and what are two ways to fix that for `/p/:slug`?

## Try it yourself

- Open `/portfolio`, publish, then open the "View public page" link in a private window
- Save a link as `javascript:alert(1)` and read the 400 message
- Register a second user and try to take your slug
