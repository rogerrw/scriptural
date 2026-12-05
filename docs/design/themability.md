# Themability

Scriptural ships with two themes. The current dark palette stays the default. One warm light paper theme joins it as the only alternative.

## Themes

The default theme is **Dark** with id `dark`. It preserves the existing slate palette in the `.dark` block of `app/ui/global.css`.

The alternative theme is **Paper** with id `paper`. A warm paper light theme removes dark-screen glare in daylight while keeping long scripture passages quiet and easy to read.

There is no theme builder and no third palette.

## Paper palette

The `paper` palette lives in the `:root` block of `app/ui/global.css`. Every core token uses a bare HSL triple so `tailwind.config.ts` wraps it in `hsl(...)`.

| Token                      | HSL          | Role                                                           |
| -------------------------- | ------------ | -------------------------------------------------------------- |
| `--background`             | `38 30% 95%` | Warm off-white page canvas                                     |
| `--foreground`             | `28 18% 15%` | Primary sepia-charcoal ink for verse and body text             |
| `--card`                   | `38 26% 92%` | Slightly recessed paper surface for dashboard and search cards |
| `--card-foreground`        | `28 18% 15%` | Ink inside cards                                               |
| `--popover`                | `40 33% 97%` | Slightly lifted paper sheet for menus, selects, and tooltips   |
| `--popover-foreground`     | `28 18% 15%` | Ink inside menus, selects, and tooltips                        |
| `--primary`                | `11 70% 39%` | `#AA381E` fill for primary buttons                             |
| `--primary-foreground`     | `38 30% 96%` | Paper-white text on the `#AA381E` fill                         |
| `--secondary`              | `36 20% 88%` | Soft warm stone fill for secondary surfaces                    |
| `--secondary-foreground`   | `28 20% 18%` | Ink on secondary surfaces                                      |
| `--muted`                  | `36 18% 89%` | Quiet warm fill for muted containers and dividers              |
| `--muted-foreground`       | `30 12% 38%` | Warm graphite for translations, labels, and dates              |
| `--accent`                 | `36 22% 86%` | Hover and active row surface                                   |
| `--accent-foreground`      | `28 18% 15%` | Ink on hovered and active rows                                 |
| `--destructive`            | `0 62% 45%`  | Muted crimson for errors, typos, and logout                    |
| `--destructive-foreground` | `38 30% 96%` | Light text on destructive fills                                |
| `--border`                 | `35 16% 82%` | Quiet hairline borders and separators                          |
| `--input`                  | `35 16% 78%` | Border for text inputs and select triggers                     |
| `--ring`                   | `11 70% 34%` | `#AA381E` focus ring                                           |

The year grid in `component-library/review-year-grid/index.tsx` reads `--heatmap-0` through `--heatmap-4` directly as CSS colors and does not use `--chart-1` through `--chart-5`. Both sets stay defined in `app/ui/global.css` so existing chart tokens remain coherent and `lib/review-year.test.ts` stays valid.

| Token         | HSL               | Role                         |
| ------------- | ----------------- | ---------------------------- |
| `--chart-1`   | `22 65% 46%`      | Terracotta chart series      |
| `--chart-2`   | `152 38% 36%`     | Sage forest chart series     |
| `--chart-3`   | `208 36% 38%`     | Slate blue chart series      |
| `--chart-4`   | `42 68% 48%`      | Muted ochre chart series     |
| `--chart-5`   | `348 45% 44%`     | Muted plum chart series      |
| `--heatmap-0` | `hsl(18 16% 88%)` | Empty day cell on warm paper |
| `--heatmap-1` | `hsl(16 48% 78%)` | Lowest active review level   |
| `--heatmap-2` | `hsl(14 60% 58%)` | Moderate review level        |
| `--heatmap-3` | `hsl(11 70% 39%)` | High review level, `#AA381E` |
| `--heatmap-4` | `hsl(11 74% 27%)` | Peak review level            |

In the existing `.dark` block, `--card` equals `--background` (`222.2 84% 4.9%`), which forced cards to hardcode `bg-gray-900` for contrast. Lifting `--card` in `.dark` to `222 40% 10%` lets cards use `bg-card` in both themes while keeping the current dark appearance.

## Account appearance control

The account page in `app/(protected)/account/AccountSections.tsx` uses a left navigation rail and a right content panel. **Appearance** moves directly below **Review** in the left rail so both active sections sit together above the four unavailable sections (**Profile**, **Email**, **Password**, and **Notifications**).

Selecting **Appearance** switches the right panel to the **Appearance** heading, matching the layout and typography of **Review**. Below the heading sits a single dropdown built with the shared `Select` component from `component-library/select/index.tsx`.

The field label is **Theme**. The dropdown has two options.

1. **Dark** maps to id `dark`.
2. **Paper** maps to id `paper`.

Selecting an option updates the page immediately with no Save button. The choice saves to the account in the background so future sessions open in the same theme.

## Root element switching

Today `app/layout.tsx` pins the `dark` class on `html` and pins both the `dark` class and `data-mode="dark"` on `body`. Two systems depend on those attributes. The `.dark` variable block in `app/ui/global.css` matches the `dark` class. Tailwind dark utilities match `data-mode="dark"` because `tailwind.config.ts` configures that attribute selector.

When `dark` is active, `html` carries the `dark` class and `body` carries `data-mode="dark"`. The duplicate `dark` class on `body` is removed so only `html` owns the theme class.

When `paper` is active, the `dark` class is removed from `html` and `data-mode` on `body` switches to `light`. Removing the `dark` class activates the `:root` paper tokens in `app/ui/global.css`. Switching `data-mode` away from `dark` turns off every `dark:` Tailwind utility at the same time.

Picking a theme in **Appearance** flips both attributes on the live document so every tokenized surface repaints without a reload. The signed-in session carries the theme, and the first server render uses that session value so a reload does not flash dark before switching to paper.

## Hardcoded surfaces to move onto tokens

Hardcoded grays and whites break the `paper` theme in two ways. Surfaces without a light fallback completely ignore the theme and stay dark or invisible on warm paper. Surfaces with Tailwind `gray-*` pairs switch lightness but stay cold blue-gray instead of warm paper and ink.

### Surfaces that ignore a token theme completely

| File                                                 | Current classes or fill                                                                                | Failure in Paper                                                                             | Token replacement                                                               |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `component-library/verseTyper/index.tsx`             | `text-white` on matched letters, `text-red-400` on wrong letters                                       | Correctly typed letters vanish against warm paper, and mistyped letters lose contrast        | `text-foreground` and `text-destructive`                                        |
| `app/header/index.tsx` and `public/logo.svg`         | Inline SVG `fill="white"` loaded through `Image`                                                       | The Scriptural wordmark and mark disappear on warm paper                                     | Render the mark with `currentColor` or provide an ink-colored asset for `paper` |
| `app/(protected)/verse_sets/layout.tsx`              | `bg-gray-800` on sidebar header, `text-gray-900 dark:text-gray-300` on title                           | Header stays dark charcoal while title turns near-black, making it unreadable                | `bg-muted` or `bg-secondary` with `text-foreground`                             |
| `app/(protected)/verse_sets/VerseSetList.tsx`        | `bg-gray-900` on `ScrollArea`, `bg-gray-800 text-gray-100` on selected row                             | Entire sidebar list stays near-black while unselected `text-gray-700` rows become unreadable | `bg-card` on list, `bg-accent text-accent-foreground` on selected row           |
| `app/(protected)/search/page.tsx`                    | `bg-gray-900` on search filter `Card`                                                                  | Filter bar stays near-black on warm paper                                                    | Default `Card` `bg-card`                                                        |
| `app/(protected)/verse_sets/[id]/AddVerseDialog.tsx` | `bg-gray-800 text-gray-700 hover:text-gray-900 dark:bg-gray-900 dark:text-gray-300` on `DialogContent` | Dialog background stays dark charcoal while body text turns dark gray                        | Default `DialogContent` `bg-background text-foreground`                         |

### Surfaces with hardcoded gray scales or fixed accent colors

| File                                                  | Current classes                                                                                                                                                                                                       | Issue in Paper                                                                           | Token replacement                                                                                                     |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `app/layout.tsx`                                      | `text-gray-700 dark:text-gray-300` on `#app-container`                                                                                                                                                                | Overrides `text-foreground` from `body` across the whole app, including `app/footer.tsx` | Remove both classes so text inherits `text-foreground`                                                                |
| `app/page.tsx`                                        | `bg-transparent text-gray-700 dark:bg-gray-900 dark:text-gray-300` on both dashboard cards                                                                                                                            | Ignores `--card` and `--card-foreground`, flattening cards on paper                      | `bg-card text-card-foreground`                                                                                        |
| `component-library/verse-card/index.tsx`              | `bg-transparent text-gray-700 dark:text-gray-300 dark:hover:bg-gray-900`                                                                                                                                              | Ignores warm ink and drops the hover surface in `paper`                                  | `bg-transparent text-card-foreground hover:bg-card`                                                                   |
| `app/header/PrivateHeaderActions.tsx`                 | `dark:bg-gray-800 dark:text-gray-100` on tooltips, `text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800` on mobile links, `bg-gray-200 dark:bg-gray-800` on separator, `text-red-400` on logout | Uses cold grays and low-contrast red instead of warm theme tokens                        | Default `TooltipContent` popover tokens, `text-foreground hover:bg-accent`, `bg-border`, and `text-destructive`       |
| `app/(protected)/verse_sets/VerseSetList.tsx`         | `text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800` on items, `bg-gray-200 dark:bg-gray-800` on separators                                                                                    | Uses cold grays instead of warm tokens                                                   | `text-foreground hover:bg-accent` and `bg-border`                                                                     |
| `app/(protected)/verse_sets/CreateVerseSetDialog.tsx` | `text-gray-700 hover:text-gray-900 dark:text-gray-300 dark:hover:bg-gray-700` on trigger button                                                                                                                       | Overrides the `ghost` button tokens with cold grays                                      | Remove custom color classes and let `variant="ghost"` style the button                                                |
| `component-library/static-content/index.tsx`          | `text-gray-600 dark:text-gray-300` and `border-gray-400 dark:border-gray-600` on blockquotes                                                                                                                          | Static pages (`about`, `support`, `terms`, `privacy`) stay cold gray                     | `text-foreground` and `border-border`                                                                                 |
| `app/ui/formMessage.tsx`                              | `bg-red-500` on `FormError`, `bg-emerald-500` on `FormSuccess`                                                                                                                                                        | Fixed bright fills clash with warm paper and lack paired foreground ink                  | `bg-destructive text-destructive-foreground` on `FormError` and paired high-contrast foreground text on `FormSuccess` |

`app/footer.tsx` has no hardcoded colors of its own and relies on opacity transitions over inherited text color. Removing the hardcoded grays in `app/layout.tsx` makes the footer follow both themes automatically.

Mobile navigation layout and the `VerseTyper` typing interaction stay unchanged.
