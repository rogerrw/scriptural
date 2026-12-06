# Verse Review Results Card

## Scope

This spec defines the visual design for the post-verse results view in `app/(protected)/review/ReviewSession.tsx`. It covers the `summary` stage inside `#attempt-summary`.

The review session end screen (`#review-session-summary`, `ended` stage) stays a separate view. This spec does not change the end screen.

Product rules do not change. Recording an attempt, advancing to the next verse, and ending the session keep their existing behavior.

## Surface and Card Language

The app runs in dark mode (`html` has class `dark`, `body` has `data-mode="dark"`). All copy uses `font-mono`.

The results view uses `Card`, `CardHeader`, `CardContent`, and `CardFooter` from `component-library/card/index.tsx`.

The card follows the same quiet dark card language used on the home page and search page. It drops the default border outline and uses a dark surface step above `--background` (`hsl(222.2 84% 4.9%)`).

| Part              | Classes                                                                  | Role                                          |
| ----------------- | ------------------------------------------------------------------------ | --------------------------------------------- |
| Card surface      | `border-none bg-gray-900 text-card-foreground rounded-lg shadow-sm`      | Quiet dark container with no outline          |
| Verse heading     | `text-lg font-semibold leading-snug tracking-tight text-card-foreground` | Reference and translation title               |
| Result lines      | `font-mono text-sm leading-6 text-gray-300 tabular-nums`                 | Existing attempt numbers                      |
| Typed verse block | `VerseTypedText` below the card                                          | Shows the typed passage outside the stats box |

`Card` has no border and no accent stroke. Separation comes from the `bg-gray-900` surface against the darker `bg-background` page.

## Content Inside the Card

The card shows five lines. It drops **This translation**, because that line repeats **Speed**. It adds no new stats, deltas, badges, or accuracy percentages.

### Header

`CardHeader` renders the passage identity line from `ReviewSession.tsx`.

- `{verse.reference} {verse.translation}`

### Stats Body

`CardContent` renders five stat lines in a vertical stack (`space-y-2`). Text stays left-aligned inside the card for fast scanning.

- `Grade {Math.round(view.summary.score.grade)}`
- `Errors {view.summary.score.errorCount}`
- `Speed {Math.round(view.summary.score.cpm)} characters per minute ({Math.round(view.summary.wpm)} words per minute)`
- `Mastery {Math.round(view.summary.mastery)}`
- `Overall speed {Math.round(view.summary.globalCpm)} characters per minute`

A practice pass, after Redo, adds one line above the five. It reads `Practice`. The practice grade, errors, and speed replace those three lines. Mastery and overall speed stay the recorded values. The recorded grade stays on screen beside the practice grade, in `text-sm text-gray-400`, as `Recorded grade {n}`.

### Typed Passage

`VerseTypedText` stays rendered inside `#attempt-summary` below the results card, separated by `gap-8`. Keeping `VerseTypedText` below the card prevents large `text-4xl` passage text from stretching or cramping the summary card.

## Action Controls

`CardFooter` holds two square icon buttons built with `Button` from `component-library/button/index.tsx`. Both buttons render native `<button type="button">` elements.

Icons come from `lucide-react`. Each icon renders at `size-4` (`16px`) via `Button` defaults and carries `aria-hidden="true"`.

| Control    | Icon         | Variant     | Accessible name           | Order                                 |
| ---------- | ------------ | ----------- | ------------------------- | ------------------------------------- |
| Redo       | `RotateCcw`  | `secondary` | `aria-label="Redo verse"` | Left (secondary)                      |
| Next verse | `ArrowRight` | `default`   | `aria-label="Next verse"` | Right (primary forward)               |
| End review | `ArrowRight` | `default`   | `aria-label="End review"` | Replaces Next verse on the last verse |

### Placement and Hierarchy

Both buttons sit in one trailing group inside `CardFooter` (`flex items-center justify-end gap-3`). Each button uses a fixed square target (`size-11 p-0`, `44px` by `44px`).

Next sits on the right as the forward control. Its `default` variant (`bg-primary text-primary-foreground`) gives it the strongest contrast on the `bg-gray-900` card.

Redo sits immediately to the left of Next. Its `secondary` variant (`bg-secondary text-secondary-foreground`) gives it a quiet dark fill with no border, keeping it clearly subordinate to Next while staying legible on touch screens.

Neither button stretches to fill the row. Neither button sits flush against the card edge.

### Accessible Names and Tooltips

Because each button shows an icon with no visible text, `aria-label` is required on both controls.

- Redo uses `aria-label="Redo verse"`.
- Next uses `aria-label="Next verse"` on every verse except the last.
- The last verse uses `aria-label="End review"` on the same arrow button. The tooltip uses that same name.

Optional pointer tooltips may mirror those labels using the existing dark tooltip style (`border-none dark:bg-gray-800 dark:text-gray-100`).

## Interactive States

Both buttons inherit `transition-colors` and focus handling from `component-library/button/index.tsx`.

### Hover

- Redo shifts from `bg-secondary` (`hsl(217.2 32.6% 17.5%)`) to `bg-secondary/80`.
- Next shifts from `bg-primary` (`hsl(210 40% 98%)`) to `bg-primary/90`.

### Focus Ring

Keyboard focus shows a visible ring using `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-gray-900`.

The ring uses `--ring` (`hsl(212.7 26.8% 83.9%)`). Setting the ring offset to `gray-900` matches the card surface so the ring reads cleanly around both buttons.

### Disabled while a practice grade is loading

While a practice pass is being graded, Redo and the forward control both use the built-in `Button` disabled styling (`disabled:opacity-50 disabled:pointer-events-none`). They do not change on hover. They enable again when the practice grade returns, or when grading fails and the recorded result is showing. On the last verse the forward control is still named **End review** while it is disabled.

## Responsive Layout

`#app-body-container` in `app/layout.tsx` uses `mx-0 px-0` below `md` and `md:mx-8 md:px-8` at `md` and up. `#attempt-summary` provides its own mobile horizontal padding so the card stays inside clear page margins on every screen size.

### Phone (below `md`)

- `#attempt-summary` uses `flex w-full flex-col items-center gap-8 px-4 py-6`.
- The results card spans `w-full` inside that `16px` horizontal page margin.
- Card sections use `CardHeader` `p-5 pb-3`, `CardContent` `px-5 pb-4 pt-0`, and `CardFooter` `px-5 pb-5 pt-2`.
- The two `size-11` icon buttons stay grouped on the right (`flex items-center justify-end gap-3`) inside the footer padding. They do not stretch full width and do not sit edge to edge.

### Desktop (`lg` and wider)

- `#attempt-summary` uses `flex min-h-[70vh] w-full flex-col items-center gap-8 py-8`.
- The results card centers horizontally with `w-full max-w-lg` (`32rem` / `512px`).
- Card sections use `CardHeader` `p-6 pb-4`, `CardContent` `px-6 pb-5 pt-0`, and `CardFooter` `px-6 pb-6 pt-2`.
- The two `size-11` icon buttons remain right-aligned (`flex items-center justify-end gap-3`) in `CardFooter`.
- `VerseTypedText` below the card sits centered inside `w-full max-w-3xl`.
