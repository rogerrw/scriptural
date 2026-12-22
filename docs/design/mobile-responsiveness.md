# Mobile responsiveness design spec

The requirements live in [docs/prd/mobile-responsiveness.md](../prd/mobile-responsiveness.md). Where this file disagrees with that PRD, the PRD wins. The small-step navigation and the body scrollport in the sections below match the shipped shell.

This spec defines the mobile and tablet visual and interaction design for Scriptural. Theme behavior lives in [AGENTS.md](../../AGENTS.md). Do not hardcode `dark` onto `html` or `body`. Typography stays `font-mono`. Desktop layout at `lg` and `xl` stays.

## Shared rules

### Breakpoints and desktop lock

Tailwind default breakpoints drive all layout changes.

| Step          | Viewport width      | Target layout                        |
| ------------- | ------------------- | ------------------------------------ |
| Base          | `320px` to `639px`  | Single column phone layout           |
| `sm`          | `640px` to `767px`  | Wide phone layout with wider margins |
| `md`          | `768px` to `1023px` | Tablet layout resembling desktop     |
| `lg` and `xl` | `1024px` and up     | Unchanged desktop layout             |

The minimum supported viewport width is `320px`. No screen may produce unintended horizontal page scroll at `320px` or wider.

At `lg` and `xl`, every surface must match the current desktop layout. Container max width stays `max-w-screen-xl`. Outer margins, column widths, font sizes, and control positions at `lg` and `xl` do not change.

### Spacing scale

All responsive spacing uses Tailwind spacing tokens already present in the codebase.

| Token | Pixels  | Use                                                                                |
| ----- | ------- | ---------------------------------------------------------------------------------- |
| `0`   | `0px`   | Reset redundant inner margins on small viewports                                   |
| `1`   | `4px`   | Tight vertical spacing inside stacked nav lists and labels                         |
| `2`   | `8px`   | Action button gaps, stacked dialog button gaps, compact word spacing               |
| `3`   | `12px`  | Wrapped footer row gaps, wrapped metadata gaps, drawer item padding                |
| `4`   | `16px`  | Base viewport margin, phone card padding, dialog phone margin, form field gaps     |
| `6`   | `24px`  | `sm` viewport margin, `sm` and up card padding, phone section gaps                 |
| `8`   | `32px`  | `md` and up shell margin and padding, desktop section gaps, footer link gaps       |
| `10`  | `40px`  | Minimum touch control height (`h-10`, `size-10`), desktop static section gaps      |
| `12`  | `48px`  | `lg` verse set detail horizontal padding, desktop logo height                      |
| `16`  | `64px`  | Minimum number input width in tablet horizontal rows, empty state vertical padding |
| `20`  | `80px`  | Header minimum height (`min-h-20`)                                                 |
| `32`  | `128px` | Tablet select trigger width                                                        |
| `48`  | `192px` | `md` sidebar width for Account and Verse Sets                                      |
| `72`  | `288px` | Mobile drawer panel width (`w-72`)                                                 |
| `80`  | `320px` | `lg` verse sets sidebar width (`lg:w-80`)                                          |

### Shell and horizontal margins

Every screen enforces left and right margins. No text, card, input, or button sits flush against the viewport edge.

The root container `#app-container` keeps `mx-auto flex min-h-full max-w-screen-xl flex-col bg-background`. It removes `max-h-full` so tall mobile screens expand the container naturally and keep the footer below all content. Vertical gaps between header, body, and footer use `gap-6` below `md` and `md:gap-8` at `md` and up.

The main content shell `#app-body-container` owns the shared horizontal screen margin across all routes.

| Step          | `#app-body-container` horizontal spacing | Total inset per side |
| ------------- | ---------------------------------------- | -------------------- |
| Base          | `mx-0 px-4`                              | `16px`               |
| `sm`          | `sm:px-6`                                | `24px`               |
| `md`          | `md:mx-8 md:px-8`                        | `64px`               |
| `lg` and `xl` | `md:mx-8 md:px-8`                        | `64px`               |

`#app-body-container` adds `min-w-0` so wide children cannot widen the flex column past the viewport. It must not set `w-full` alongside `md:mx-8`, which would cause horizontal overflow.

`HomePage` and `PrivateLayout` drop their own `mx-8`. They do not add it back at `lg`. The shell inset is the only outer inset, including on desktop.

### Stacking order and non-overlap

Components that are not nested must not overlap.

1. Normal document flow (`z-auto`) holds `Header`, `#app-body-container`, the desktop `Footer`, and `MobileTabBar` as sibling items in the root vertical flex column. The header, the footer, and the tab bar do not use `fixed` or `sticky` positioning.
2. Header actions (`z-10`) sit above the centered logo link inside `Header` on `md` and up. On all viewports, header controls maintain horizontal clearance from the logo and never intersect it.
3. Modal layers (`z-50`) render in portals above the entire shell. Both the mobile navigation drawer and modal dialogs mount a `fixed inset-0 z-50 bg-black/80` scrim over header, body, and footer.
4. Floating menus (`z-50`) for `Combobox` popovers, `Select` lists, `DropdownMenu`, and `Tooltip` render in portals. When opened from inside a dialog, they mount after the dialog in DOM order and paint above the dialog surface.

### Header, drawer, page, and footer states

Below `md`, a signed-in person uses `MobileTabBar` for the four primary destinations. Left to right they are **Review** (`/review`), **Search** (`/search`), **List** (`/verse_sets`), and **Home** (`/`). **Home** uses a house icon. Each item shows an icon and a label. The selected item uses `text-primary`. The bar is a sibling of `#app-body-container`, in flow, and hidden from `md` up. It is absent when there is no session. The drawer does not repeat those four links. Below `md` the footer is hidden, and **About**, **Support**, **Terms**, and **Privacy** are rows in the drawer.

Below `md` the header places the menu on the left. A signed-in header also places a round profile button on the right. The logo stays centered between them and does not overlap either control at `320px`. The menu trigger and the profile button are at least `44px` on each side. The menu is shown signed out as well, with the site links only. At `md` and up the menu and the profile button hide, `DesktopDailyReview` appears on the left, and `DesktopHeaderActions` appears on the right.

#### Closed drawer state

`#app-container` is `h-full overflow-hidden`. Header, `#app-body-container`, the desktop footer, and the mobile tab bar stack in that column. `#app-body-container` is the vertical `ScrollArea`. The document does not scroll. The header and the tab bar stay outside that scrollport. No scrim is rendered while the drawer is closed.

#### Open drawer state

The open drawer exists only below `md`. Tapping the hamburger button mounts the `z-50` scrim over header, page content, and footer and locks background scroll. The drawer panel attaches to the left edge (`inset-y-0 left-0`), spans full viewport height, uses `w-72 max-w-[80vw]`, scrolls internally (`overflow-y-auto`), and pads its contents with `p-4`. At `320px`, `max-w-[80vw]` caps the drawer at `256px` and leaves a `64px` dimmed scrim strip on the right for tap dismissal.

Inside the drawer, all text and controls obey the `p-4` inset. The header row shows a small Scriptural logo, in the theme foreground color and not a link, and a close icon button with at least a `44px` touch area. Signed in, the labeled view-mode control sits under the title. A divider, **About**, **Support**, **Terms**, and **Privacy** sit at the bottom of the drawer, and **Logout** follows those links when signed in. The drawer has no account link. A round profile button on the right of the header, shown only below `md` and only when signed in, links to `/account`. Selecting a link, tapping the close button, tapping the scrim, or pressing Escape closes the drawer and returns focus to the hamburger button. Crossing `md` closes the drawer if open.

#### Dialog over the page state

Modal dialogs (`CreateVerseSetDialog`, `AddVerseDialog`, `DeleteVerseFromSetButton`) open only when the mobile drawer is closed. An open dialog mounts the `z-50` scrim over header, page content, and footer and locks background scroll.

The dialog panel centers in the viewport and never touches any viewport edge. Below `sm`, width is `w-[calc(100vw-2rem)]` (`16px` left and right margin), corner radius is `rounded-lg`, and padding is `p-4`. At `sm`, width is `sm:w-[calc(100vw-3rem)]` (`24px` left and right margin) up to the dialog max width (`max-w-lg` by default, `max-w-2xl` for `AddVerseDialog`) and padding returns to `sm:p-6`. Vertical height caps at `max-h-[calc(100dvh-2rem)]` with `overflow-y-auto` so long forms or verse previews scroll inside the panel rather than clipping off screen.

Dialog titles reserve `pr-8` so long headings never collide with the top-right close icon at `right-4 top-4`. Form labels inside dialogs stay left-aligned on all viewports. `DialogFooter` keeps `flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2` and adds `gap-2 sm:gap-0` so stacked buttons below `sm` have `8px` vertical separation instead of touching.

### Forms and shared controls

Multi-field horizontal forms stack into a single vertical column (`flex-col gap-4`) below `md`. Side-by-side field rows begin at `md`.

Below `md`, every `Input`, `Combobox` trigger, and `SelectTrigger` takes `w-full` and a minimum height of `h-10` (`40px`). Fixed desktop pixel widths (`w-[200px]`, `w-[180px]`, `w-[120px]`) apply only at `md` or `lg`.

`Input` keeps `text-base md:text-sm` so mobile browsers do not auto-zoom on focus.

`Combobox` sets `PopoverContent` width to match its trigger width (`w-[var(--radix-popover-trigger-width)]`) and caps maximum width at `max-w-[calc(100vw-2rem)]` so dropdown lists never touch or cross viewport edges. `SelectContent` applies the same horizontal viewport cap.

### Cards and verse cards

Shared `CardHeader`, `CardContent`, and `CardFooter` use `p-4 sm:p-6` (with `pt-0` preserved on content and footer) so cards on `320px` phones retain `256px` of usable inner width instead of `240px`. At `sm`, `md`, `lg`, and `xl`, card padding stays `p-6`.

`VerseCard` changes layout below `sm`. Today its horizontal row reserves over `120px` for right-aligned action icons, squeezing verse text into a narrow column on phones.

1. Below `sm`, `VerseCard` stacks into a vertical column (`flex-col`). The top header displays the reference and translation (`p-4 pb-2`, `flex-wrap items-baseline gap-x-3 gap-y-1`). The middle content displays full-width verse text (`p-4 pt-0`). The bottom row right-aligns action buttons (`flex justify-end gap-2 px-4 pb-4`) so long book names never collide with icons.
2. At `sm` and up, `VerseCard` restores the horizontal layout (`sm:flex-row sm:items-center sm:justify-between gap-4`). The text container adds `min-w-0 flex-1` and the action container adds `shrink-0 pr-4`.
3. At `lg` and `xl`, `VerseCard` appearance is unchanged.

### What stays fixed across all viewports

The dark theme CSS variables, `html.dark`, and `body[data-mode="dark"]` do not change. The `font-mono` family does not change. The `min-h-20` header height does not change. The `11px` heatmap square size and `3px` cell gap do not change. Mobile `Input` `text-base` sizing does not change.

## Static content

This section covers `/about`, `/privacy`, `/terms`, and `/support` rendered through `PublicLayout` and `StaticContent`.

### Current issue

`#app-body-container` supplies the side inset. `StaticContent` adds no horizontal margin of its own. The page title is `text-2xl` below `sm` and `sm:text-3xl` from `sm` up.

### Responsive layout

Static pages inherit the shared `#app-body-container` margin (`px-4` below `sm`, `sm:px-6` at `sm`, `md:mx-8 md:px-8` at `md` and up). `PublicLayout` adds no extra horizontal margin.

1. Below `sm`, the page title `h1` uses `text-2xl` so headings wrap cleanly at `320px`. Section wrapper spacing tightens to `mt-6 gap-8`.
2. At `sm` and up, `h1` returns to `sm:text-3xl` and the section wrapper returns to `sm:mt-8 sm:gap-10`.
3. Inline links (`a`) and paragraphs use `break-words` so long tokens like `privacy@scriptural.app` wrap inside the column at `320px`.
4. Blockquotes keep `border-l-2 pl-4 italic` and lists keep `list-disc pl-6`.

### Desktop lock at `lg`

At `lg` and `xl`, `StaticContent` keeps `text-3xl` titles, `mt-8 gap-10` section rhythm, `text-base leading-relaxed` body copy, and `64px` total horizontal inset from `#app-body-container`.

## Home (`/`)

`/` shows the level, `ReviewStreak`, a Daily Review button, and verse ranks. The practiced-verse count, the completed-session count, `ReviewStreak`, and `ReviewYearHeatmap` render on the account Stats pane. `/dashboard` redirects to `/`.

### Current issues

`app/page.tsx` applies `mx-8` at all widths, which creates redundant gutters when combined with the shared shell margin. Inside `ReviewStreak`, seven `28px` flames separated by `gap-4` require `292px`, which overflows the inner card width on `320px` and `375px` phones.

### Responsive layout

`app/page.tsx` drops `mx-8` and does not add it back at `lg`. The two summary lines (`Practiced verses` and `Completed review sessions`) remain stacked paragraphs inside the page margin with `space-y-1`. The two cards use `mt-6 sm:mt-8`, `min-w-0 overflow-hidden`, and shared card padding (`p-4 sm:p-6`).

#### Daily review streak (`ReviewStreak`)

1. Below `sm`, the seven-day list uses a seven-column grid (`grid grid-cols-7 gap-1`) with `size-6` (`24px`) flame icons and `text-xs` weekday labels. Each day cell receives at least `36px` at a `320px` viewport, preventing horizontal overflow.
2. At `sm` and up, the list restores `sm:flex sm:gap-4` with `sm:size-7` (`28px`) flame icons.
3. Filled orange versus muted outline flames convey status visually on touch devices without requiring hover.

#### Verses reviewed heatmap (`ReviewYearHeatmap`)

1. The heatmap card obeys the shared screen margin on every viewport.
2. Inside the card, the `32px` weekday label column stays fixed on the left (`shrink-0`) and the 53-week grid scrolls horizontally inside `ScrollAreaPrimitive.Root` (`min-w-0 flex-1 overflow-hidden`).
3. On mount, the scroll viewport stays pinned to the most recent week on the right.
4. Square size (`11px`), grid gap (`3px`), and the right-aligned `Less` to `More` legend row remain fixed at all widths.

### Desktop lock at `lg`

At `lg` and `xl`, `HomePage` keeps no extra horizontal margin. It keeps `mt-8` card spacing, `p-6` card padding, `flex gap-4` with `size-7` streak flames, and the full-width heatmap layout.

## Verse review

This section covers `/review`, `ReviewSession`, `VerseTyper`, and `VerseTypedText`.

### Current issues

`VerseTyper` applies `mx-32` (`256px` combined horizontal margin) at every width. Combined with `PrivateLayout` `mx-8`, the typing container collapses to `0px` at `320px` and `55px` at `375px`. `VerseTypedText` renders `text-4xl` (`36px`) monospace characters with `gap-y-8` and `w-4` spaces, which overflows long words and pushes lines behind the mobile keyboard.

### Responsive layout

`ReviewPage` empty states (`no-verses` and `nothing-due`) add `text-center` and use `py-12 md:py-16`.

#### Typing stage

1. `ReviewSession` typing wrapper uses `gap-6 py-4 md:gap-8 md:py-8` so the verse reference and opening lines remain visible above a mobile virtual keyboard.
2. The reference line (`reference`, `translation`, and queue position) uses `text-center text-sm sm:text-base`.
3. `VerseTyper` keeps a fixed card, `h-72` below `md` and `md:h-96` from `md` up. The passage scrolls inside that card. Below `md` the stack sits at the top of the page content. From `md` up it is centered in the area below the header. The shell inset is the only horizontal inset.
4. `VerseTypedText` (`#verse-display`) scales typography, gaps, and space widths by breakpoint.

| Step          | Text size     | Word and line gaps      | Space width |
| ------------- | ------------- | ----------------------- | ----------- |
| Base          | `text-xl`     | `gap-x-2 gap-y-4`       | `w-2`       |
| `sm`          | `sm:text-2xl` | `sm:gap-x-2 sm:gap-y-6` | `sm:w-3`    |
| `md`          | `md:text-3xl` | `md:gap-x-3 md:gap-y-6` | `md:w-4`    |
| `lg` and `xl` | `lg:text-4xl` | `lg:gap-x-3 lg:gap-y-8` | `lg:w-4`    |

5. Each word flex group keeps `max-w-full flex-wrap` as a safety guard so an unusually long unbroken token cannot exceed the container width.

#### Attempt summary and ended session summary

1. Below `md`, `#attempt-summary` and `#review-session-summary` replace `min-h-[70vh]` with `min-h-0` and use `gap-6 py-4` so actions remain reachable without scrolling past blank space. At `md` and up, both restore `md:min-h-[70vh]` and desktop vertical gaps (`md:gap-10` on attempt summary, `md:gap-8` on ended summary).
2. Summary metric lines use `text-sm sm:text-base`.
3. On `#attempt-summary`, the `Next` button uses `w-full sm:w-auto md:mt-auto`.
4. On `#review-session-summary`, the `<details>` block uses `w-full max-w-lg` with `py-2` on `<summary>` so finished verse rows wrap cleanly inside the page margins.

### Desktop lock at `lg`

At `lg` and `xl`, `VerseTyper` keeps `mx-0`, `VerseTypedText` keeps `text-4xl gap-x-3 gap-y-8` with `w-4` spaces, summaries keep `min-h-[70vh]`, and `PrivateLayout` keeps no extra horizontal margin.

## Footer

This section covers `app/footer.tsx`.

### Current issue

`Footer` uses `mx-8 px-8 gap-8` without wrapping. Four icon links require roughly `524px` including margins and overflow horizontally on phones.

### Responsive layout

1. Below `sm`, `Footer` uses `mx-0 flex flex-wrap items-center gap-x-6 gap-y-3 px-4 py-4`. Each link keeps `whitespace-nowrap` and `py-1` so the four links wrap into two clean rows inside the `16px` page margins without cramped vertical tap targets.
2. At `sm`, `Footer` uses `sm:px-6 sm:gap-x-6 sm:py-3`. All four links sit on a single row at `640px`.
3. At `md` and up, `Footer` restores `md:mx-8 md:flex-nowrap md:gap-8 md:px-8 md:py-2`.
4. Footer stays in normal document flow as the last child of `#app-container` and never overlaps page content or the open drawer.

### Desktop lock at `lg`

At `lg` and `xl`, `Footer` keeps `mx-8 flex gap-8 px-8 py-2` with identical link typography, icon size (`h-4 w-4`), and opacity states.

## Verse sets

This section covers `/verse_sets`, `/verse_sets/[id]`, `VerseSetsLayout`, `VerseSetList`, `AllVersesContent`, `VerseSetContent`, `CreateVerseSetDialog`, `AddVerseDialog`, and `DeleteVerseFromSetButton`.

### Current issues

`VerseSetsLayout` places a `w-80` (`320px`) sidebar card next to the detail pane in a `flex-row` at every width. `AllVersesContent` and `VerseSetContent` add `px-12` (`96px` horizontal padding) at every width. `AddVerseDialog` lays out four form fields in a horizontal `flex-row` with fixed pixel widths (`w-[200px]` and `w-[120px]`), overflowing the dialog on phones.

### Responsive layout

#### Two-pane layout (`VerseSetsLayout` and `VerseSetList`)

1. Below `md` (both base and `sm`), the set list is not on the page. The detail pane is the page (`w-full min-w-0`). A control labeled `Verse sets` opens a left drawer that reuses the navigation drawer panel (`w-72 max-w-[80vw]`, scrim, scroll lock, internal scroll). `VerseSetList` fills that panel. Choosing a set closes the drawer and shows that set. `AddVerseDialog` stays an inset dialog.
2. At `md`, the layout switches to side-by-side columns (`md:flex-row md:items-start md:gap-6`). The sidebar is `md:w-48 md:max-w-48 md:shrink-0` (`192px`), leaving `424px` for the detail pane at `768px`. The list drawer is not used at `md` and up.
3. Each button in `VerseSetList` handles long set names without expanding the column (`whitespace-normal break-words text-left` or `truncate` inside `min-w-0`).

#### Detail panes (`AllVersesContent` and `VerseSetContent`)

1. Below `md`, horizontal padding resets to `px-0` and spacing uses `gap-6 py-2` because `#app-body-container` already supplies the screen margin.
2. At `md`, padding steps to `md:px-4 md:py-4 md:gap-6`.
3. Headings use `text-2xl font-bold break-words sm:text-3xl`.
4. The action bar (`Review` and `Add Verses`) uses `flex flex-wrap gap-2`.
5. Verse lists render responsive `VerseCard` items (`flex-col` below `sm`, `sm:flex-row` at `sm` and up).

#### Verse set dialogs

1. `CreateVerseSetDialog`, `DeleteVerseFromSetButton`, and `AddVerseDialog` inherit the shared dialog margin, max-height scrolling, and `DialogFooter` vertical gap rules.
2. Inside `AddVerseDialog`, the four-field container stacks vertically (`flex flex-col gap-4 py-4`) below `md`. `Book` (`Combobox`), `Chapter`, `Verse`, and `Translation` (`SelectTrigger`) each take `w-full` and `h-10`.
3. At `md`, the `AddVerseDialog` field container restores `md:flex-row md:gap-4`. `Book` uses `md:w-48` (`lg:w-[200px]`), `Chapter` and `Verse` use `md:min-w-0 md:flex-1` (minimum `w-16`), and `Translation` uses `md:w-[120px]`.
4. When a verse preview appears inside `AddVerseDialog`, it renders using the responsive `VerseCard` layout and scrolls inside the dialog container when vertical space is tight.

### Desktop lock at `lg`

At `lg` and `xl`, `VerseSetsLayout` keeps `lg:flex-row lg:justify-center lg:gap-8` with a `lg:h-full lg:w-80 lg:max-w-80` sidebar. `AllVersesContent` and `VerseSetContent` keep `lg:px-12 lg:py-4 lg:gap-8`. `AddVerseDialog` keeps `max-w-2xl` and its single horizontal row of four fields.

## Verse lookup

This section covers `/search` (`app/(protected)/search/page.tsx`).

### Current issue

The search card renders a `flex-row` form containing a `w-[200px]` `Combobox`, two `Input` controls, and a `w-[180px]` `SelectTrigger` inside `px-8` padding. Total width exceeds `700px` and overflows phones and `sm` viewports.

### Responsive layout

1. Below `md` (both base and `sm`), the search `Card` uses `p-4 sm:p-6` and drops `flex-row justify-center`. The `<form>` stacks into a single vertical column (`flex w-full flex-col gap-4`).
2. Below `md`, every `FormItem` takes `w-full`. `Book` (`Combobox`), `Chapter` (`Input`), `Verse` (`Input`), and `Translation` (`SelectTrigger`) each span `w-full` with `h-10`.
3. At `md`, the card uses `md:px-6 md:py-4` and the `<form>` switches to a horizontal row (`md:flex-row md:items-end md:gap-4`). `Book` uses `md:w-48`, `Chapter` and `Verse` use `md:min-w-0 md:flex-1` (minimum `w-16`), and `Translation` uses `md:w-32`. At `768px`, `Chapter` and `Verse` receive `112px` each inside the `592px` card interior.
4. The fetched result below the form renders inside the shared responsive `VerseCard`.

### Desktop lock at `lg`

At `lg` and `xl`, the search card keeps `lg:flex lg:flex-row lg:justify-center lg:px-8 lg:py-4`, and the form keeps its horizontal row with `lg:w-[200px]` for `Book` and `lg:w-[180px]` for `Translation`.

## Account

This section covers `/account` (`app/(protected)/account/page.tsx` and `AccountSections.tsx`).

### Current issue

`AccountSections` lays out a `w-48` (`192px`) sidebar next to the settings form with `gap-8` (`32px`) at all viewports. On phones, the sidebar and gap leave less than `90px` for the form fields, causing horizontal overflow.

### Responsive layout

1. Below `md` (both base and `sm`), `AccountSections` stacks vertically (`flex-col gap-6`).
2. Below `md`, the section `<nav>` is a stacked list (`flex w-full flex-col gap-2`) above the panel. It is not tabs and not a select. All six options (`Review`, `Profile`, `Email`, `Password`, `Notifications`, `Appearance`) stay visible. Each option button is full width with at least `min-h-11`, `px-3 py-2`, `rounded-md`, and `text-sm`. The active option uses `font-medium bg-gray-800` (or `bg-gray-900`) and inactive options keep `opacity-60`.
3. Below `md`, the settings panel takes `w-full min-w-0 flex flex-col gap-4`. Both inputs in `#review-settings` (`Verses per review session` and `Timezone`) span `w-full h-10`.
4. Below `sm`, the `Save` button spans `w-full`. At `sm` and up, it returns to `sm:w-auto sm:self-start`.
5. At `md`, `AccountSections` switches back to side-by-side columns (`md:flex-row md:gap-8`). The `<nav>` returns to a vertical sidebar (`md:w-48 md:shrink-0 md:flex-col md:gap-1 md:border-b-0 md:pb-0`) and the settings panel uses `min-w-0 flex-1`.

### Desktop lock at `lg`

At `lg` and `xl`, `AccountSections` keeps `flex-row gap-8`, the `w-48` vertical nav with `px-3 py-2` buttons, the settings form stack, and the `self-start` `Save` button.

## Auth screens

This section covers `/auth/signin`, `/auth/register`, `/auth/verify`, and `/auth/error`.

### Current issue

Auth pages sit directly inside `#app-body-container` (`mx-0 px-0` below `md`) and render a fixed-width `<Card className="w-[350px]">`. On viewports of `350px` or narrower, the card sits flush against or overflows the viewport edges. Even with a `px-4` shell margin, `w-[350px]` overflows any viewport under `382px`.

### Responsive layout

1. Every auth page replaces `w-[350px]` with `w-full max-w-[350px]`.
2. Auth pages inherit the shared `#app-body-container` margin (`px-4` below `sm`, `sm:px-6` at `sm`, `md:mx-8 md:px-8` at `md` and up).
3. Card header and content use shared responsive card padding (`p-4 sm:p-6`, `p-4 pt-0 sm:p-6 sm:pt-0`).
4. Forms inside auth cards stay single-column with full-width inputs and buttons.

### Desktop lock at `lg`

At `lg` and `xl`, auth cards stay centered at `350px` width with `p-6` internal padding.
