# Themability

This document is a reference for the intended behavior of **Themability**. The app is dark today. Themability makes the theme a saved account setting with one alternative. This document brainstorms where the setting lives, so it compares options and marks one recommendation. Only the recommendation becomes a requirement. The options that are not recommended are not requirements. Open questions are not requirements. [Daily review](daily-review.md) R19 lists **Appearance** as unavailable, and this document changes that.

This document owns the setting, the theme ids, and the persistence. The design agent owns the palette behind each id.

## Current behavior

`app/layout.tsx` hardcodes the theme. `html` carries `className="dark"`. `body` carries `data-mode="dark"` and the `dark` class. Nothing reads a stored value, so every visitor sees the same visuals.

`tailwind.config.ts` sets `darkMode` to `['class', '[data-mode="dark"]']`. Every `dark:` utility in the app resolves against those two markers. Twelve files use a `dark:` utility today.

`app/ui/global.css` defines the CSS variables twice. `:root` holds one set. `.dark` overrides that set. `tailwind.config.ts` maps `background`, `foreground`, `card`, `popover`, `primary`, `secondary`, `muted`, `accent`, `destructive`, `border`, `input`, `ring`, and the chart colors to those variables. The `--heatmap-*` variables are also defined in both blocks. Because `.dark` is always on, the `:root` set never paints.

`User` has `reviewLimit` and `timezone` as columns. There is no settings table and no JSON settings column. `loadAccountSettings` in `actions/loadAccount.ts` selects those two fields for the signed-in user. `app/(protected)/account/page.tsx` passes them to `AccountSections`. `updateReviewSettings` in `actions/reviewSettings.ts` parses its input with `safeParse`, takes the user id from `auth()`, and writes the two columns. `lib/reviewSettings.ts` holds the bounds and `accountTimeZone`, which maps a null or unrecognized stored string to a fallback.

`AccountSections.tsx` lists six sections. **Review** renders a form. **Profile**, **Email**, **Password**, **Notifications**, and **Appearance** render "This setting is not available yet." The **Review** form shows results through `FormError` and `FormSuccess` and saves on a **Save** button.

## Options

The question is where one theme id is stored.

**Option A. A `theme` column on `User`.** A string column with a database default of the current dark theme. `loadAccountSettings` adds it to the existing `select`. A server action writes it the way `updateReviewSettings` writes `reviewLimit`. This is the pattern the two existing settings already use. The database default covers every existing row with no backfill script. One read of the user row returns the theme with everything else the page needs. The cost is that each new setting is another column and another migration.

**Option B. A new `UserSettings` model.** One row per user, a one-to-one relation to `User`, with `theme` as its first field. Later settings move there. This reads well on paper and it groups settings for a future settings page. It is more expensive now. The row has to be created on sign-up and backfilled for existing users, or every read has to tolerate a missing row. A missing row is a second kind of default next to the column default, so the fallback story doubles. Every read becomes a join or a second query. `reviewLimit` and `timezone` either stay on `User`, which splits settings across two places, or they move, which touches `loadAccount.ts`, `reviewSettings.ts`, `accountTimeZone`, the review session generator, and their tests. Nothing in the app reads settings as a group today, so the grouping buys nothing yet.

**Option C. A JSON `settings` column on `User`.** One `Json` column holding a settings object. New settings need no migration. That is the only real gain, and it is paid for. A JSON column cannot carry a per-key default, so an absent key is a runtime default rather than a stored one. The database stops validating the value, so every read has to parse before it can be trusted. Prisma updates a JSON field by replacing it, so a partial write is a read, a merge, and a write, which races two tabs. A bad write stays invisible until something reads it. Renaming or retiring a key has no migration, only code that has to keep reading the old shape.

## Recommendation

**Option A is the recommendation.** A `theme` column on `User`, read in `loadAccountSettings`, written through a server action.

Option A matches the existing pattern exactly, so there is nothing new to learn and nothing to migrate twice. The database default is the answer to "what do existing users see," which is the one question this feature has to get right. Themability adds exactly one setting, so the extensibility argument for Option B is about a settings page that does not exist. Option B becomes the cheaper choice when there are enough settings that the user row is crowded, or when something needs to read settings without loading the user. Neither is true. Option C trades a migration for validation work on every read, which is the wrong trade for a value the root layout depends on.

## Projects

**Account control**, **persistence**, and **applying the theme on the root layout** are one project. They ship together. The column with no layout change stores a value that paints nothing. The layout change with no column has no value to read. The control with neither saves nothing. Splitting them produces states that cannot be tested or demoed, so they are one change.

The palette behind the alternative id is a separate project owned by the design agent. It can land before or after this one. The theme ids and the CSS variable names do not move, so the design agent fills the `:root` block in `app/ui/global.css` without touching the setting, the action, or the layout.

## Requirements

**R1.** The account stores `theme`, a string column on `User`, with a database default of `"dark"`. The migration leaves every existing row at `"dark"`, so no one's visuals change until they choose.

**R2.** The stored value is one of two theme ids, `dark` and `paper`. The column never holds CSS, a color, a variable name, or a class list. `dark` is the theme on screen today. `paper` is the one alternative, the Paper palette in [Themability design](../design/themability.md). An id names a theme slot. The palette behind it lives in `app/ui/global.css`.

**R3.** `lib/theme.ts` holds the list of ids and the resolver. `accountTheme(stored)` returns the stored id when it is in the list. It returns `dark` for null, for an empty string, and for any string that is not in the list. It throws nothing and it never returns an unresolved value, so an unknown row renders the current dark theme rather than an unstyled page. The module takes no Prisma and no React, like `lib/reviewSettings.ts`.

**R4.** `loadAccountSettings` adds `theme` to its `select`. The account page passes the resolved id to `AccountSections` alongside `reviewLimit` and `timezone`.

**R5.** **Account settings** section **Appearance** is the theme control. It no longer shows "This setting is not available yet." **Profile**, **Email**, **Password**, and **Notifications** keep that message. This replaces the **Appearance** part of [daily review](daily-review.md) R19 and leaves the rest of R19 in place.

**R6.** The control is one dropdown built from `component-library/select`. It lists both themes. The current theme is the selected option when the section opens. **Appearance** has no **Save** button. Choosing an option is the save.

**R7.** Choosing an option changes the visuals before the action returns. The client sets or removes the `dark` class on `document.documentElement`, and sets `data-mode` on `document.body` to `dark` or `light`, then calls the action. `body` does not also carry the `dark` class. `html` is the only owner of that class.

**R8.** `updateTheme` in `actions/theme.ts` is the only writer. It takes the theme id. It reads the user id from `auth()` and returns `{ error: 'Unauthorized' }` when there is no session. It parses the id with `safeParse` against the list from `lib/theme.ts` and writes nothing when the id is not in that list. A valid id writes `theme` on that user and returns a success string. Because the action rejects every other value, an unrecognized column value can only come from a direct database edit or from an id this product later retires, and R3 covers both.

**R9.** A rejected save reverts. The shell returns to the stored theme, and the dropdown returns to the stored id. The section reports the outcome the way the **Review** section does, through `FormError` on a rejected save and `FormSuccess` on an accepted one.

**R10.** An accepted save updates the session token with the new theme id, then calls `router.refresh()`. The `jwt` callback copies `theme` onto the token the way it copies `role`. A hard reload reads that token, so the new theme is what renders.

**R11.** `app/layout.tsx` applies the theme from the session token. It resolves that id with `accountTheme`. It does not query the column on each render. For `dark`, `html` carries the `dark` class and `body` carries `data-mode="dark"`. For `paper`, `html` does not carry `dark` and `body` carries `data-mode="light"`. `body` does not carry the `dark` class in either theme. The `:root` block supplies the Paper variables. No CSS variable is renamed. A retired or unknown id resolves to `dark` through R3. There is no migration of stored rows when an id is retired.

**R12.** Signed-out pages stay on the default dark theme. With no session, the root layout renders the `dark` markers from R11 without any read. `/about`, `/terms`, `/privacy`, `/support`, and the auth routes are therefore always dark. There is no public theme cookie, no `localStorage` read, and no `prefers-color-scheme` check. Signing in renders the shell with that person's theme. Signing out returns the shell to dark.

## Out of scope

A third theme is out of scope. One alternative is the whole feature. Custom palettes, user-supplied CSS, and per-page overrides are out of scope. Following the operating system preference is out of scope. A theme for signed-out visitors is out of scope, including a public cookie or a query parameter that sets one. A theme control in the header is out of scope, because the account page is the one place a setting is changed. Font choices and layout density are out of scope. Theming email, Storybook, and the heatmap beyond the variables that already exist in both blocks are out of scope. **Profile**, **Email**, **Password**, and **Notifications** stay unavailable.

## Decided

The theme is a `theme` column on `User`. It is not a `UserSettings` model and it is not a JSON settings column. The stored values are the two ids `dark` and `paper`. The column default is `"dark"`, so every existing account keeps the theme it has today. A null or unrecognized stored value resolves to `dark` at read time, and the action refuses to write anything outside the list. The dropdown label is **Theme**. The option labels are **Dark** and **Paper**.

The dropdown saves on change, so **Appearance** has no **Save** button. The apply is optimistic. The signed-in shell changes before the action returns. A rejected save reverts the shell and the dropdown to the stored theme, and the message reuses the `FormError` and `FormSuccess` pattern the **Review** section already uses.

The root layout reads the theme from the session token, not from a column query on each render. The save writes the token before refresh, so a hard reload shows the theme just chosen. A retired id falls back to `dark` with no migration. **Appearance** holds the theme and nothing else. Signed-out pages stay dark whenever there is no session. The other four sections stay unavailable.

Account control, persistence, and the root layout change are one project. The palette is the design agent's separate project.
