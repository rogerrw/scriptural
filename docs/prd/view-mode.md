# View mode

This document is a reference for the light and dark control in **Appearance**. Open questions are not requirements. [Themability](themability.md) owns theme ids and palettes. The controls that write `viewMode` stay. From `md` up one is the footer icon. Below `md` one is the labeled row in the header menu. **Appearance** writes the same column.

## Current behavior

`User.viewMode` is `light` or `dark`, default `dark`. `accountViewMode` maps a null or unknown value to `dark`. `themeMarkers` turns that value into the `dark` class on `html` and `data-mode` on `body`.

`ViewModeToggle` in `app/ViewModeToggle.tsx` is shown for a signed-in person. From `md` up the footer shows it as one icon button. Below `md` the header menu shows the same control as a labeled row under the menu title, and the footer is hidden. The icon is the mode it will switch to. A press writes `viewMode` through `updateAppearance`, updates the session, and refreshes. A failed write restores the previous mode on the shell and on the button.

`AppearanceSection` edits `lightTheme` and `darkTheme` with two selects. Above those selects, a toggle group writes `viewMode`. The left side reads Light and the right side reads Dark. The pressed side is the resolved mode. Choosing the pressed side writes nothing. Choosing the other side uses the same save as the footer button.

## Requirements

**R1.** **Appearance** shows a view-mode control above the **Light theme** select. The label is **View mode**. The control has two sides. The left side reads `Light`. The right side reads `Dark`. One side is pressed. The pressed side is the resolved `viewMode`.

**R2.** The control is a toggle group with exactly one selected item. The group lives at `component-library/toggle-group` and uses the same tokens as `component-library/toggle`. Add `@radix-ui/react-toggle-group` for that group.

**R3.** Choosing the pressed side writes nothing. Choosing the other side uses the same save as the footer button. The shell updates before the action returns. The session is updated. The page refreshes. A failed save restores the pressed side and the shell to the stored mode, and **Appearance** shows the error the theme selects already show.

**R4.** The footer button and this control write the same column. After either save succeeds, a refresh shows that mode in both places.

**R5.** A null or unknown `viewMode` still resolves to `dark`, so **Dark** is pressed.

## Out of scope

Removing the control is out of scope. Below `md` it lives in the header menu. From `md` up it stays in the footer. Changing `lightTheme`, `darkTheme`, or the palettes is out of scope. A view mode for signed-out pages is out of scope. The control stays hidden without a session.

## Decided

The appearance control is a two-sided toggle group. Light is one side and Dark is the other. A single on-off toggle cannot show both sides. It writes `viewMode`, the same column the footer already writes, so the two controls cannot store two modes. The theme selects stay, because they choose the palette inside a mode and this control chooses the mode.
