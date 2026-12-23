# Tarebox design

Tarebox tests every change in a clean box before you see it. "Tare" is setting a scale to zero before
you weigh something, so the system is a workbench: gray paper, black ink, one blue, and a steel
calibration weight as the mascot. Every frontend change in the app reads this file first.

The name people see lives in one place, `APP_NAME` in `apps/web/lib/brand.ts`. Packages, `VOUCH_*`
variables, images, metrics, storage keys and branch names keep `vouch`.

The landing page (`apps/web/app/page.tsx`) and `apps/site` still wear the previous design. The website
gets its own pass. Until then their palette is the `:root` block in `globals.css`, and nothing in the
app uses it.

## Colour has a job

| colour        | means                                                                   |
| ------------- | ----------------------------------------------------------------------- |
| blue          | the product: primary buttons, the current row, links, work in progress  |
| orange        | needs you: an approval, a warning to read, a limit that was hit         |
| green and red | pass and fail, and added and removed lines. Never decoration            |
| brass         | decoration only. It marks a command in the step trail, and nothing else |

State is always an icon or a word as well as a colour.

## Tokens

They're scoped to `.app`, which goes on the outermost element of every app screen: `app/(app)/layout.tsx`,
`app/login/page.tsx` and `app/not-found.tsx`. A new route outside the `(app)` group needs it too.
Dark is `[data-theme='dark'] .app`. The theme sits on `<html data-theme>`, is set before first paint by
`lib/theme-script.ts` and is saved as `vouch-theme`. Tailwind's `dark:` follows it, not the OS.

| token                          | light                             | dark                              | use                                          |
| ------------------------------ | --------------------------------- | --------------------------------- | -------------------------------------------- |
| `chrome`                       | `#f6f6f6`                         | `#0d0d0e`                         | sidebar, disabled fields                     |
| `bg`                           | `#fcfcfc`                         | `#0d0d0e`                         | behind the review panel                      |
| `surface`                      | `#ffffff`                         | `#141415`                         | the conversation, cards, menus               |
| `hover` / `active`             | `#ededed` / `#e7e7e7`             | `#1d1d1f` / `#242427`             | rows, tabs, chips                            |
| `line` / `line-strong`         | `#e6e6e6` / `#d6d6d6`             | `#242427` / `#36363a`             | dividers / the edge of a card or field       |
| `fg` / `muted` / `faint`       | `#171717` / `#5f5f5f` / `#6b6b6b` | `#ededee` / `#a3a3a9` / `#8e8e95` | text, secondary text, icons and placeholders |
| `brand`                        | `#2337c6`                         | `#3347dd`                         | fills with white text on them                |
| `brand-line`                   | `#2337c6`                         | `#8497ff`                         | blue icons, edges and marks                  |
| `brand-soft`                   | `#eef1ff`                         | `#171b33`                         | the current row, your messages               |
| `wait`                         | `#b3460b`                         | `#f0935a`                         | needs you                                    |
| `ok` / `bad`                   | `#14743a` / `#b42318`             | `#56c07c` / `#f07a6e`             | pass / fail                                  |
| `brass`                        | `#c8983f`                         | `#c8983f`                         | decoration                                   |
| `add`, `add-n`, `del`, `del-n` | tints                             | tints                             | diff lines and their number columns          |

Code uses the `--shiki-*` tokens in the same block: keywords, strings and comments are coloured,
everything else is ink.

## Type and grid

- **Geist** for everything readable, **Geist Mono** for code, commands, paths and branches. Both come
  through `next/font`. Counts and times use `tabular-nums`.
- 14/20 is the base. 13/20 in the sidebar, cards and controls, 12/16 for labels and meta, 14/22 for the
  conversation, 32/40 for page titles. Weights are 400 and 500.
- Everything sits on a 4px grid. Bars are 48px, the step trail 40px, sidebar rows 32px, card rows 36px,
  buttons 28, 32 or 40px.
- Radii: 6px for rows and small controls, 8px for buttons, fields and panels, 12px for cards, menus,
  composers and messages.
- Depth is a 1px line. Only menus, the phone drawer and the sign-in card cast a shadow.

## Layout

- **Sidebar**, 248px: New chat, a search over titles and repos (Ctrl+K), "Needs you", then chats by repo.
  "Needs you" holds chats that are waiting, failed, blocked by checks, or couldn't push. Ctrl+B
  folds it to a 48px rail.
- **Conversation**: a 48px bar with repo, title and branch, the step trail, then a 688px column.
- **Review panel**: Changes and Checks, with the commit bar pinned under both. 420px, or 536px from
  1280px up. A chat with no repo has no trail and no review panel.
- Under 1024px the sidebar is a drawer and the review panel covers the conversation, opened by Review.

## Components

- **Step trail**: a square per step, gray for reading, blue for editing, brass for running, orange while
  it waits for you, then green or red for the final test run. It keeps the newest 60.
- **Your message** is a `brand-soft` bubble on the right. A reply has the mark, the name and a time, then
  the work log, the text and its cards.
- **Cards** (`card`, 12px, `line-strong`) are things in the conversation: an approval, the test result, a
  failure. A `wait` or `bad` edge says it needs reading. **Panels** (`panel`, 8px, `line`) are the
  boxes in the review panel and on settings and run details.
- **Test squares** come from counts. They're grouped passed, failed, skipped, and the note under them
  says so. Never point at a square as if it were a particular test.
- **Commit bar**: an editable message, then Commit and Create PR. The message is drafted once per turn, when
  its box is focused or a button is pressed with it empty. That first press shows the draft, and the
  second one commits it. When the buttons can't be used, the line next to them says why.
- **The model** is chosen in settings only. In a composer it's a link there.
- Buttons, fields, cards and composers come from `lib/ui.ts`. Icons are `lucide-react` at 16px. Company
  marks are `components/brand-logo.tsx`.

Don't ship a control that does nothing, and don't show a number the API didn't send.

## The mascot

A knobbed steel weight with two slots for eyes. It has one look: no moods, no expressions, no poses.

- **The turned steel one** (`components/weight.tsx`, three.js in `lib/weight-scene.ts`) stands on the new
  chat composer and on the sign-in card, and nowhere else. The server sends the flat mark in its place,
  three.js loads once the page is idle, and the flat mark stays if there's no WebGL. It turns a little
  towards the pointer, and holds still under `prefers-reduced-motion`.
- **The flat mark** (`components/mark.tsx`, `app/icon.svg`) is everywhere else: the sidebar, replies, the
  favicon. It's one colour, taken from the text around it.
- Brushed steel (`components/steel-plate.tsx`) is the sign-in background only.

## Motion and focus

- Motion shows that something is happening: a spinner, the pulse beside the current step, a new message
  arriving. All of it stops under `prefers-reduced-motion`.
- Focus is a 2px ink outline, set once for `.app`. An input inside a box that already changes its border
  opts out with `data-bare`.
- Menus take arrows, Enter and Escape, and hand focus back to the button that opened them.

## Voice

Sentence case, plain, specific. Name the real thing: "2 tests failed", "Can't reach the API. Is it
running?". Say what happened, then what to do. No exclamation marks, no emojis, no em dashes, no "it's not
X, it's Y".
