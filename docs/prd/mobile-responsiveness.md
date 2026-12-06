# Mobile responsiveness

This document is a reference for the intended behavior of **Scriptural** on a phone and on a tablet. Open questions are not requirements. The work ships as the projects below, one surface at a time. [Daily review](daily-review.md) owns what the review page does. This document owns how that page lays out. [Themability](themability.md) owns the theme, so no requirement here touches a color.

## Current behavior

`app/layout.tsx` wraps every page in `#app-container`, which is `mx-auto flex max-h-full min-h-full max-w-screen-xl flex-col gap-8`. Inside it, `#app-body-container` is `mx-0 flex-grow px-0 md:mx-8 md:px-8`. Small screens get no horizontal inset from the shell. `html` and `body` are hardcoded `className="dark"` with `data-mode="dark"`.

The outer inset is set four more times below the shell, so the left edge lands in a different place on each surface.

| Surface         | Wrapper                                           | Small screen inset |
| --------------- | ------------------------------------------------- | ------------------ |
| Header          | `app/header/index.tsx`, `mx-4 p-4 md:mx-8 md:p-8` | 32px               |
| Home            | `app/page.tsx`, `mx-8`                            | 32px               |
| Protected pages | `app/(protected)/layout.tsx`, `mx-8`              | 32px               |
| Public pages    | `app/(public)/layout.tsx`, `fadein` only          | 0px                |
| Auth pages      | no wrapper of their own                           | 0px                |
| Footer          | `app/footer.tsx`, `mx-8 px-8`                     | 64px               |

Tailwind uses its default breakpoints. `sm` is 640px, `md` is 768px, `lg` is 1024px, and `xl` is 1280px. `tailwind.config.ts` does not change them. Almost every responsive utility in the app is an `md` utility. No file uses `sm`, `lg`, or `xl` for layout.

The header is `relative`, so it stays in flow and does not sit over the body. The logo `Link` inside it is `absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2` and is a sibling of the hamburger button and of `DesktopDailyReview`. Those two siblings carry `z-10`. The logo carries no `z-index`.

`MobileHeaderMenu` in `app/header/PrivateHeaderActions.tsx` already collapses navigation at the small step. The trigger is `md:hidden`. The drawer is a portaled `DialogPrimitive.Content` with `fixed inset-y-0 left-0 z-50 w-72 max-w-[80vw]` over a `fixed inset-0 z-50 bg-black/80` overlay. It lists **Daily Review**, **Search for a verse**, **Verse sets**, **Account settings**, and **Logout**. It has no link to the home page. `DesktopDailyReview` and `DesktopHeaderActions` are `hidden md:inline-flex` and `hidden md:flex`.

`DialogContent` in `component-library/dialog/index.tsx` is `fixed left-[50%] top-[50%] w-full max-w-lg p-6` with no viewport inset, so below 512px the dialog is exactly as wide as the viewport and its padding is the only thing between text and the screen edge. Its close button is `absolute right-4 top-4` over the content. `AddVerseDialog` overrides the cap to `max-w-2xl`, which is 672px.

`TooltipContent` is portaled at `z-50` with no collision padding. Tooltips are the only carrier for the heatmap day counts in `ReviewYearHeatmap` and for the header icon labels in `DesktopHeaderActions`. They open on hover.

`app/footer.tsx` is `mx-8 flex gap-8 px-8 py-2` with four links and no wrap, so 128px of inset and 96px of gaps are spent before any label is drawn.

`app/page.tsx` is the dashboard. `app/(protected)/dashboard/page.tsx` redirects to `/`. The page is one column of two counts and two cards. `ReviewStreak` is `flex gap-4` over seven `size-7` flames, so the row needs about 292px. Inside `mx-8` and a `CardContent` with `p-6`, the content box on a 375px screen is about 263px. `ReviewYearHeatmap` is `w-full min-w-0` and already scrolls horizontally inside its own `ScrollAreaPrimitive.Root`, with a 32px weekday label column and 11px squares.

`VerseTyper` is `mx-32 flex-grow justify-center`, which is 256px of horizontal inset. On a 375px screen inside the protected `mx-8`, that leaves about 55px for the verse. `VerseTypedText` renders the verse at `text-4xl` with `flex-wrap`. The capture input is `absolute h-0 w-0 opacity-0` with `autoFocus`, and it blocks paste and drop. `ReviewSession` renders the attempt summary and the end screen as centered columns with `min-h-[70vh]`.

`app/(protected)/verse_sets/layout.tsx` is `flex flex-row justify-center gap-8` with a `w-80 max-w-80` sidebar card and a `w-full` content pane. The row never wraps, so the two panes stay side by side at every width. `AllVersesContent` and `VerseSetContent` both add `px-12`. `VerseCard` is a `flex flex-row items-center justify-between gap-4` with the text on the left and the action buttons in a `pr-4` column on the right.

`app/(protected)/search/page.tsx` puts the whole lookup form in one `flex flex-row gap-4` row inside a `Card` with `px-8`. The `Combobox` trigger is `w-[200px]`, the translation `SelectTrigger` is `w-[180px]`, and the chapter and verse `Input` controls are `w-full`. `AddVerseDialog` repeats that row with a `w-[120px]` translation trigger.

`AccountSections` is `flex gap-8` with a `w-48` button nav beside the panel. The **Review** form already stacks its fields.

The auth screens at `/auth/signin`, `/auth/register`, `/auth/verify`, and `/auth/error` are each a `flex justify-center` around a `Card` with `w-[350px]`. They sit directly under `app/layout.tsx`, so at the small step they have no shell inset and the card is wider than a 320px viewport.

## Projects

Each project ships on its own. A later project inherits the shell and does not set the outer inset again.

**P1. Shared shell.**
**Owns.** `app/layout.tsx`, `app/header/index.tsx`, `app/header/PrivateHeaderActions.tsx`, `component-library/dialog/index.tsx`, `component-library/tooltip/index.tsx`.
**Ships.** One horizontal inset for every route, set once on `#app-body-container`. The `sm` and `md` steps as the only layout steps. A header whose logo and hamburger cannot collide. A dialog base that never touches the viewport edge. The overlap rules in R9 and R10.
**Does not redo.** Nothing. This is the first slice.

**P2. Static content pages.**
**Owns.** `/about`, `/terms`, `/privacy`, `/support`, `app/(public)/layout.tsx`, `component-library/static-content/index.tsx`.
**Ships.** One set of rules for all four pages, written once in `StaticContent`. A reading measure, heading sizes that step down at the small step, and lists and blockquotes that stay inside the content box.
**Does not redo.** The outer inset. P1 owns it, and `app/(public)/layout.tsx` keeps no `mx` of its own.

**P3. Dashboard.**
**Owns.** `app/page.tsx`, `component-library/review-streak/index.tsx`, `component-library/review-year-grid/index.tsx`.
**Ships.** The seven day streak row inside the content box. The year heatmap readable at the small step with its own horizontal scroll kept. A visible label for anything a tooltip carries.
**Does not redo.** The outer inset, and the `mx-8` on `app/page.tsx` goes away with it.

**P4. Verse review page.**
**Owns.** `app/(protected)/review/page.tsx`, `app/(protected)/review/ReviewSession.tsx`, `component-library/verseTyper/index.tsx`.
**Ships.** A verse that fills the available width with no fixed inset. A verse text size that steps down at the small step. An attempt summary and an end screen that read as one column. A capture input that does not shift the page.
**Does not redo.** The outer inset or the header. It does not change which verse loads or how an attempt is graded. [Daily review](daily-review.md) owns that.

**P5. Footer.**
**Owns.** `app/footer.tsx`.
**Ships.** Four reachable links at the small step, wrapped or stacked, with no horizontal page scroll.
**Does not redo.** The outer inset. The footer drops its own `mx-8 px-8`.

**P6. Verse sets.**
**Owns.** `app/(protected)/verse_sets/layout.tsx`, `page.tsx`, `VerseSetList.tsx`, `AllVersesContent.tsx`, `CreateVerseSetDialog.tsx`, `[id]/page.tsx`, `[id]/VerseSetContent.tsx`, `[id]/AddVerseDialog.tsx`, `component-library/verse-card/index.tsx`.
**Ships.** The set list in a drawer at the small step, so the content pane is the page. A verse card whose text and actions do not squeeze each other. `AddVerseDialog` as an inset dialog, not a sheet.
**Does not redo.** The outer inset or the dialog base. P1 owns the dialog inset and the close button. This slice owns `VerseCard` because the card also appears in verse lookup and inside `AddVerseDialog`.

**P7. Verse lookup.**
**Owns.** `app/(protected)/search/page.tsx`.
**Ships.** A stacked lookup form at the small step with full width controls. Popover and select content that stays inside the viewport.
**Does not redo.** The outer inset, the dialog base, or `VerseCard`. P6 owns the card.

**P8. User account pages.**
**Owns.** `app/(protected)/account/page.tsx`, `app/(protected)/account/AccountSections.tsx`.
**Ships.** A section picker that works without a fixed width sidebar at the small step. The **Review** form and its **Save** button reachable without horizontal scroll.
**Does not redo.** The outer inset. The field stacking inside the **Review** form already matches R8.

**P9. Auth screens.**
**Owns.** `app/auth/signin/page.tsx`, `app/auth/register/page.tsx`, `app/auth/verify/page.tsx`, `app/auth/error/page.tsx`, and the forms those pages mount.
**Ships.** A card that fits a 320px viewport and keeps its desktop width above that.
**Does not redo.** The outer inset. These routes sit directly under `app/layout.tsx`, so P1 already gives them the margin.

## Requirements

**R1.** Every route keeps horizontal space on both sides at every width. No text, card, control, or image touches the left or the right viewport edge.

**R2.** The outer horizontal inset is one shared measure. `#app-body-container` sets it for page content. `Header` and `Footer` are siblings of that container, so they use the same measure and do not add a second one. The small step replaces `px-0` with a nonzero inset. `app/page.tsx`, `app/(protected)/layout.tsx`, `AllVersesContent`, `VerseSetContent`, and `VerseTyper` drop their own `mx-4`, `mx-8`, `mx-32`, `px-8`, and `px-12` outer insets. Padding inside a card, a dialog, or a form stays where it is.

**R3.** `sm` and `md` are the only breakpoints that change layout. `sm` is the phone step and `md` is the tablet step. No new rule uses `lg` or `xl` to produce a different layout. `max-w-screen-xl` and `mx-auto` on `#app-container` stay as the only desktop width rule.

**R4.** The `md` step may keep the desktop arrangement. A slice adds a tablet specific layout only when the desktop arrangement overflows at 768px.

**R5.** The document does not scroll horizontally at 320px wide on any route. The heatmap's own scroll area in `ReviewYearHeatmap` is the one allowed horizontal scroll, and it scrolls inside its box.

**R6.** No element inside the page body keeps a fixed pixel width wider than its content box at the small step. The widths to remove or cap are `w-80 max-w-80` in `app/(protected)/verse_sets/layout.tsx`, `w-[350px]` on the four auth cards, `w-[200px]` on the `Combobox` trigger, `w-[180px]` and `w-[120px]` on the translation `SelectTrigger`, `w-48` on the account nav, and `mx-32` on `VerseTyper`.

**R7.** A fixed width that is correct on desktop is kept as a cap rather than deleted. An auth card is full width up to 350px. A combobox trigger is full width up to its desktop width.

**R8.** Every form row with more than one control stacks vertically at the small step, and each control fills the row. The rows are the `flex flex-row gap-4` form in `app/(protected)/search/page.tsx`, the `flex flex-row gap-4 py-4` row in `AddVerseDialog`, and the button row in `VerseSetContent`. The **Review** form in `AccountSections` already stacks and does not change.

**R9.** A visual component that is not nested in the DOM inside its neighbor does not overlap that neighbor. The offenders are these.

- The header logo. It is `absolute left-1/2 top-1/2` and is a sibling of the hamburger button and of `DesktopDailyReview`. The logo fits between the hamburger and the right edge of the header at 320px, or it stops being centered at the small step.
- `DialogContent`. It is `fixed` at `w-full max-w-lg` with no viewport inset, so it spans the whole screen below 512px. It gains a horizontal inset so the dialog edge is inside the viewport, and its `absolute right-4 top-4` close button does not sit over dialog text or over a form control.
- `AddVerseDialog`. Its `max-w-2xl` is 672px and is capped by the viewport at the small step.
- The hamburger drawer. It is a portaled `fixed inset-y-0 left-0 z-50 w-72 max-w-[80vw]` panel over a `z-50` overlay. It covers the header and the body on purpose. It stays above the overlay, it does not leave a strip of header visible on its right edge, and the body under it does not scroll while it is open.
- Tooltips. `TooltipContent` is portaled at `z-50` with no collision padding. A tooltip stays inside the viewport and does not cover its own trigger.

The header itself is not an offender. It is `relative` and in flow, so it never sits over the body.

**R10.** The header stays in flow. It does not become `fixed` or `sticky`. The verse set list drawer in R21 is the one new overlay, and it uses the same drawer pattern as the navigation drawer.

**R11.** Information that only a tooltip carries is reachable without hover at the small step. Each tooltip either has a visible label beside its trigger or its content is available from a tap. The tooltips are the header icon labels in `DesktopHeaderActions`, the day labels in `ReviewStreak`, and the day counts in `ReviewYearHeatmap`.

**R12.** The drawer is the only navigation at the small step. `DesktopDailyReview` and `DesktopHeaderActions` stay `md` and up. The drawer adds **Dashboard** as its first entry, linking to `/`. The other entries stay **Daily Review**, **Search for a verse**, **Verse sets**, **Account settings**, and **Logout**.

**R13.** The four footer links stay visible and reachable at 320px. They wrap to more than one row rather than pushing the page wider. The footer takes its horizontal inset from R2.

**R14.** `StaticContent` holds one set of rules for `/about`, `/terms`, `/privacy`, and `/support`. There is no per page responsive rule for those four routes. The article keeps `w-full min-w-0 max-w-full`, gains a reading measure, and steps its `text-3xl` title and its `[&_h2]` and `[&_h3]` sizes down at the small step. Lists keep their `pl-6` and blockquotes keep their left border inside the content box.

**R15.** The `ReviewStreak` row fits the dashboard card at 320px. Seven days stay visible. The row wraps, the flames shrink, or the gap shrinks at the small step.

**R16.** `ReviewYearHeatmap` keeps its own horizontal scroll and its pin to the most recent week. The weekday label column stays visible while the grid scrolls. The legend row stays inside the card.

**R17.** The dashboard stays one column at every width. The two counts and the two cards do not become a grid at the small step.

**R18.** `VerseTyper` has no fixed horizontal inset. The verse fills the width the shell gives it. `VerseTypedText` steps its `text-4xl` down at the small step so a word is not broken across lines by the per character layout. The account does not store a verse text size.

**R19.** The review page accepts the software keyboard. It does not ask for a physical keyboard. The capture input in `VerseTyper` stays off screen and does not widen the page or scroll it sideways. The verse text and the characters typed so far stay in view while the software keyboard is open.

**R20.** The attempt summary and the end screen in `ReviewSession` stay one centered column. The **Next** button and the **Back to home** link stay reachable without horizontal scroll. The `Verses in this review session` list wraps instead of overflowing.

**R21.** At the small step the verse set list is a drawer, not a column above the content. The content pane is the page. A control on that page opens the list. Choosing a set closes the drawer and shows that set. The drawer matches the navigation drawer in width, scrim, and scroll lock. The two pane row returns at `md`. `AddVerseDialog` stays an inset dialog with the shared dialog margin. It does not become a full screen sheet.

**R22.** `VerseCard` stacks its text and its action buttons at the small step. The verse text is not squeezed into a narrow column beside the buttons. The `pr-4` on the action group goes away with R2.

**R23.** The lookup form in `app/(protected)/search/page.tsx` stacks per R8. The `Combobox` trigger and the translation `SelectTrigger` are full width at the small step. The `PopoverContent` for the book list and the `SelectContent` for the translation list match the trigger width and stay inside the viewport.

**R24.** `AccountSections` stacks at the small step. The section picker is a stacked list of the same section buttons, above the panel, not tabs and not a select. The **Save** button stays reachable. The side by side layout returns at `md`.

**R25.** The auth cards at `/auth/signin`, `/auth/register`, `/auth/verify`, and `/auth/error` fit a 320px viewport. They keep their 350px width above the small step.

**R26.** Every interactive control is at least 44px on its short side at the small step. The controls to check are the drawer trigger, the drawer links, the footer links, the `VerseCard` keyboard and delete buttons, and the account section buttons.

## Out of scope

The theme is out of scope. `html` and `body` stay hardcoded `dark` with `data-mode="dark"`, and light mode is not part of this work. [Themability](themability.md) owns that change. Landscape specific layouts, an installable app, touch gestures, and a native app are out of scope. A new navigation structure is out of scope. The drawer adds **Dashboard** and otherwise keeps its entries. Reordering or removing content on a surface is out of scope. A separate `lg` or `xl` layout is out of scope. New shared components are out of scope. A full accessibility audit is out of scope beyond R11 and R26. Writing the missing body copy for `/terms` and `/support` is out of scope.

## Decided

`#app-body-container` is the one owner of the outer horizontal inset, and every other wrapper gives up its own. `sm` and `md` are the only layout steps. Tablet follows desktop unless desktop overflows at 768px. 320px is the narrowest supported width. Nothing becomes `fixed` or `sticky`, and the header stays in flow, so the absolutely positioned logo is the header overlap to fix rather than the header itself. The drawer stays the only small step navigation, and its first entry is **Dashboard**. The review page accepts the software keyboard and does not store a verse text size. Footer links wrap and keep their labels. The heatmap keeps its 11px squares and scrolls. The account picker is a stacked list. Fixed desktop widths become caps rather than deletions. The verse set list is a drawer at the small step, and `AddVerseDialog` stays an inset dialog. `VerseCard` belongs to the verse sets slice because verse lookup and `AddVerseDialog` both mount it. Auth screens are their own slice because they sit outside both route groups and their card is wider than a 320px viewport.
