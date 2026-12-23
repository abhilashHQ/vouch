# @vouch/web

The web app, called Tarebox on screen (`APP_NAME` in `lib/brand.ts`): chat with a coding agent about a repository. Next.js 16 (App Router, Cache
Components), React 19, Tailwind 4.

```bash
pnpm --filter @vouch/web dev     # http://localhost:3000 (needs the api on :3001 and a worker)
```

To work on the UI without Docker, a model key or GitHub, run the demo API instead of the real one. It
seeds a chat for every state the UI can show, and plays a script for new chats and replies. Approvals,
stop, commits and publishing go through the real endpoints, and publishing stops at a fake:

```bash
DEFAULT_TENANT_API_KEY=... pnpm --filter @vouch/api demo   # the same key as in .env.local
```

## Screens

| Route            | What it shows                                                                                                        |
| ---------------- | -------------------------------------------------------------------------------------------------------------------- |
| `/`              | The public landing page: what vouch does, how it works, quality results, sign in; signed in, it redirects to `/chat` |
| `/chat`          | New chat: the first message, a repository and branch, and the mode                                                   |
| `/sessions/[id]` | The conversation, with the chat's changes, checks and commit bar beside it                                           |
| `/runs/[id]`     | One turn in detail (status, tokens, time per phase, activity, diff), linked from each turn                           |
| `/settings`      | The provider and model for new chats, and the repositories the GitHub App can see                                    |

The sidebar lists the latest 200 chats: the ones that need you first (waiting, failed,
blocked by checks, or a push that didn't go through), then the rest by repository. Search filters them
by title and repository (Ctrl/⌘+K). It folds to an icon rail (Ctrl/⌘+B), remembered per browser. Under 1024px it becomes a
drawer, and the review panel covers the conversation when you open it.

## The conversation

- **Your messages** are bubbles on the right. **Replies** are rendered Markdown (code blocks, lists,
  tables, inline code) with raw HTML ignored, so a reply can't inject markup.
- **The step trail** under the header draws one square per step in the whole chat: read, edited, ran,
  and how the tests ended.
- **The work log** is open while the agent works and folds to "Worked for 31s, 6 steps" once it's done.
  Each step opens to its output, or to the edit as a small diff.
- **Under each reply** are the turn's steps and tokens, and Inspect, which opens its detail page. A turn
  that didn't finish gets a card that says why and what happened to its edits.
- **The review panel** has two tabs. Changes is the chat's cumulative diff. Checks is the test result
  drawn from its counts, where it ran, and what the diff scan found. While a turn runs, Changes lists
  the files edited so far, since the diff is made when the turn ends.
- **The composer**: Enter sends, Shift+Enter adds a line, and while a turn runs the button is **Stop**.
- **The mode** (Plan, Ask before acting, Accept edits, Auto) is picked per message. Plan is read-only
  ([ADR 0008](../../docs/decisions/0008-ask-mode.md)). Codex can't stop for approvals, so it has Plan
  and Auto only. The model is shown beside it as a link to settings.

### Publishing

The bar under the review panel has the commit message, **Commit** and **Create PR**
([ADR 0006](../../docs/decisions/0006-user-commits-with-generated-messages.md)). `lib/ship.ts` decides
what it offers, following the API's own rules.

- **The message** is drafted when you focus its box, or press Commit or Create PR while it's empty. A
  press that drafts doesn't commit: you read the draft and press again. A draft is a model call, so
  opening a chat never asks for one, and each turn's draft is kept in `localStorage` with your edits
  (`lib/draft.ts`).
- **Commit** saves it. **Create PR** commits first if there's something new, then publishes. With a pull
  request open, the button is **Commit and push**.
- **When it can't**, the line beside the buttons says why: tests failed, blocked by checks, still
  working. If the API refuses or a push fails, its reason shows above the buttons, with a retry.
- **Checks** on the diff ([ADR 0009](../../docs/decisions/0009-diff-checks.md)) show under the latest
  turn that could edit, since its diff covers the whole chat. A finding that blocks comes with a button
  that asks the agent to fix it.
- While publishing, the page refreshes itself. Changes lists the commits, each with its sha once pushed.

### Live updates

A running turn is pushed to the browser as it happens, over server-sent events:

1. The page renders on the server with the turn's events so far.
2. `LiveRunProvider`, a client component around the chat, opens one `EventSource` on
   `/api/runs/:id/stream`, asking only for events after the last one it already has
   (`?attempt=&after=`). The trail, the turn, the checks and the commit bar all read it through
   `useLiveRun()`. `lib/live.ts` is the reducer behind it.
3. That route handler proxies the API's `GET /runs/:id/stream` byte for byte, passing
   `Last-Event-ID` through, so the browser still never talks to the API directly.
4. `phase` messages update the status line, `event` messages append steps, `attempt` resets the
   list when another worker takes over, `text` messages grow the reply as the model writes it
   ([ADR 0014](../../docs/decisions/0014-streaming-replies.md): each is applied at its offset, so
   a replay never duplicates text, and a step's text moves into the work log once that step
   turns out to call tools), and `end` closes the stream. The reply is shown at once
   from the stream itself (the closing `finish` call or a plain-text answer, `lib/reply.ts`), and
   the page refreshes in the background to swap in the highlighted reply, diff and stats.

Sending is optimistic: the composer shows the message and a "Sending" line immediately
through `useOptimistic` (`PendingTurnProvider`), clears the box, and the real turn replaces the
placeholder when the server action returns; on an error the placeholder goes and the text comes
back with the reason.

If the connection drops, `EventSource` reconnects and resumes from `Last-Event-ID`; if it gives
up, the provider reconnects after 3 s. Nothing polls any more. SSE rather than WebSockets
because the traffic is one way, it is plain HTTP, and resuming is built in.

Finished turns never change, so their traces are cached on the web server (`runEventsFor` in
`lib/api.ts`: `'use cache'` with `cacheLife('max')`, keyed by run id). A page load fetches the
session and only the active turn's events; finished turns' events come from memory after their
first load. Failed fetches aren't cached: the cached function throws and the caller fetches
directly. The cache is per server process and starts empty after a deploy.

## Design system

[`DESIGN.md`](../../DESIGN.md) has the rules. The tokens are in `app/globals.css`, scoped to `.app`; the
`:root` palette above them belongs to the landing page.

- **Markdown** is rendered with `react-markdown` + `remark-gfm` and custom components for every
  element (lists, tables, quotes, inline code), with raw HTML skipped.
- **Code blocks** in replies are highlighted on the server with Shiki, coloured by the `--shiki-*`
  tokens so one render serves both themes, with a language label and a copy button. No highlighter ships to the browser: the live work log renders on the
  client, so the text the model writes between steps uses `MarkdownText` with plain code blocks,
  and `Prose` adds Shiki on top for server-rendered replies.
- **Diffs** carry old and new line numbers and the hunk's context line, and are highlighted the same way
  up to 1,500 lines a file.
- **Icons** are `lucide-react`, the mark is `components/mark.tsx`, company logos are
  `components/brand-logo.tsx`.
- **three.js** draws the mascot on the new chat and sign-in pages. It's imported once the page is idle, so
  no other screen loads it.
- **Chats open at the latest message** and follow new steps while the agent works, but only if you
  are already near the bottom, so reading an earlier turn is never interrupted. A
  `ResizeObserver` on the conversation keeps it pinned whenever content grows, whether from a
  live step or a server refresh.

## How it talks to the API

The browser never calls the API. Server Components read sessions, turns and traces; Server
Actions create chats, send messages and cancel turns, and one route handler proxies the live
stream, all from the Next.js server (`lib/api.ts`, marked `server-only`). There is no CORS to configure and the API doesn't need to be
reachable from the browser.

| Variable              | Default                                     |
| --------------------- | ------------------------------------------- |
| `API_URL`             | `http://localhost:3001`                     |
| `VOUCH_PASSWORD_HASH` | required to sign in: from `auth:hash`       |
| `SESSION_SECRET`      | required to sign in: at least 32 characters |

For local development copy `.env.example` to `.env.local` and fill in the two sign-in values.

## Sign-in

vouch has one user, so sign-in is one password
([ADR 0011](../../docs/decisions/0011-single-user-sign-in.md)).

```bash
pnpm --filter @vouch/web auth:hash   # prompts twice, prints VOUCH_PASSWORD_HASH=scrypt:...
```

- **The password** is stored only as a scrypt hash (N=2^15, r=8, p=1, a random salt), in
  `VOUCH_PASSWORD_HASH`. The format uses `:` separators, so it needs no quoting in a `.env` file or
  Docker Compose. At least 12 characters.
- **`/login`** checks it in constant time and sets `vouch_session`: an HS256 JWT (`jose`) for the
  subject `owner`, signed with `SESSION_SECRET`, valid 7 days, `HttpOnly`, `SameSite=Lax`, and
  `Secure` in production. Five attempts a minute per client IP (the first `X-Forwarded-For`
  entry, set by the reverse proxy), then "Too many attempts".
- **`proxy.ts`** checks the cookie on every request except `/login` and static assets: pages
  redirect to `/login`, `/api/*` answers 401. Every Server Action and the stream route check the
  session again themselves, as Next's docs advise, so moving a route can't drop the check.
- **Sign out** in the sidebar deletes the cookie. Rotating `SESSION_SECRET` signs out every
  session at once.
- `/opengraph-image` (`app/opengraph-image.tsx`) also stays outside the gate, so link previews
  work: a 1200×630 card rendered with `next/og`: the headline on the left and the builder cloud
  hero pose on the right, on the dark background. `metadataBase` comes from `SITE_URL`, defaulting to
  `https://vouch.example.com`, so `og:image` is an absolute URL; Twitter/X gets a large-image card.
- `/healthz` stays outside the gate for container health checks.
- Without both variables nobody can sign in: the login form says sign-in isn't configured.
- `/` is the public landing page and `/chat` the app's home: `proxy.ts` lets `/` through without a
  session and redirects it to `/chat` with one; signing in also lands on `/chat`. The look is
  described in `DESIGN.md`.
- Pages live in the `(app)` route group, whose layout has the sidebar; `/login` sits outside it,
  so the sign-in page never lists chats.

## Notes

- **Cache Components is on**: data is fetched fresh on every request, and anything reading
  request data (`fetch`, route `params`) sits inside `<Suspense>`, or the build fails. Pages are
  partially prerendered: the shell is served at once and the data streams in.
- **Single-column grids use `grid-cols-1`** (`minmax(0, 1fr)`). A bare `grid` sizes its column to
  the widest unwrappable child, so one long task title or diff line would widen the whole page.
- **Unknown ids** render the 404 page with HTTP 200, since the shell is sent before the lookup
  finishes; a known trade-off of streaming.
