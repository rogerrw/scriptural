# Verse typer

This document defines the visual layout, typography, colors, and interaction states for the verse typer on the review screen. Product rules for scheduling, scoring, and when hiding applies live in `docs/prd/daily-review.md` and `docs/prd/recall.md`. The attempt summary and session end screen are out of scope.

## Layout and centering

The application runs in dark mode (`html` class `dark`, `body` attribute `data-mode="dark"`). The page surface is `bg-background` (`#020817`).

The typing stage fills the main review area between the header and footer using a full-height flex column (`min-h-[calc(100dvh-11rem)] w-full flex-col items-center px-4 md:px-0`). The review stack inside that column holds the metadata bar, the toggle strip, and the typer card. The stack uses `w-full max-w-3xl my-auto py-8` (`48rem` max width, `32px` top and bottom padding).

Short passages sit vertically and horizontally centered in the review viewport because `my-auto` distributes free vertical space evenly above and below the stack.

Long passages taller than the viewport expand the card vertically with no inner scrollbar. In that case `my-auto` collapses to zero, keeping the top of the review stack visible at `py-8` below the header so nothing clips above the fold. The page scrolls normally. As the person types down a long passage, the viewport scrolls smoothly to keep the active caret line between 40% and 55% from the top of the screen.

## Card surface

The typer sits inside a `Card` with `border-none`, `outline-none`, `shadow-none`, and `rounded-lg` (`0.5rem` radius).

The card background is solid `bg-gray-900` (`#111827`). This surface is one step lighter than the `bg-background` (`#020817`) page and matches the dark highlight surface of `VerseCard` (`dark:hover:bg-gray-900`).

The card never displays a border, outline, or outer focus ring in focused or unfocused states.

Inner padding is `px-6 py-8` (`24px` horizontal, `32px` vertical) below `768px` and `md:px-12 md:py-12` (`48px` on all sides) at `768px` and wider. Minimum card height is `min-h-48` (`12rem`), giving short one-line verses balanced weight and space for the blur overlay.

## Typography and spacing

Passage text uses `font-mono` with default text color `text-gray-300` (`#d1d5db`).

Type size is `text-2xl` (`1.5rem`, `24px`) below `768px` and `md:text-3xl` (`1.875rem`, `30px`) at `768px` and wider, with `leading-relaxed` (`1.625`).

Lines wrap cleanly with `justify-start` inside the centered card so every line starts from a fixed left edge. Row spacing between wrapped lines is `gap-y-5` (`20px`) below `768px` and `md:gap-y-6` (`24px`) at `768px` and wider.

Word tokens and inter-word space tokens sit side by side with `gap-x-0`. Each inter-word space occupies a fixed `w-[1ch]` slot matching one monospace glyph. That keeps spacing even and gives the caret an exact resting spot on spaces.

## Focus states and blur overlay

### Focused state

Opening a verse focuses the hidden typer input automatically. Existing focus behavior stays intact, including auto-focus on mount, click-to-focus anywhere on the card, and blocking arrow keys, paste, and drop.

In the focused state, passage text renders sharp (`blur-0`, full clarity) with no overlay. The caret is visible at the current insert position.

### Unfocused state

Losing focus on the hidden input while the typing screen is on screen activates the unfocused state. Examples include clicking outside the card, tabbing away to header links, or switching browser windows.

In the unfocused state, the passage layer applies `blur-md` (`8px` Gaussian blur), dims to `opacity-50`, and sets `pointer-events-none` and `select-none`. The caret is hidden and not rendered.

An interactive overlay covers the full card (`absolute inset-0 rounded-lg bg-gray-900/40`) with `cursor-pointer`. Clicking or activating anywhere on the overlay refocuses the hidden typer input and restores the focused state.

The overlay prompt reads exactly `click here to resume typing`. It renders in `font-mono text-base font-medium` (`16px`) using `text-gray-100` (`#f3f4f6`), shifting to `text-white` (`#ffffff`) on hover. Against `bg-gray-900` (`#111827`) and the `bg-gray-900/40` scrim, contrast stays above 12 to 1, exceeding WCAG AAA.

On passages that fit the viewport, the prompt centers horizontally and vertically inside the card. On passages taller than the viewport, the prompt container uses sticky centering (`sticky top-1/2 -translate-y-1/2`) inside the card overlay so the label remains centered in the visible viewport.

When reached by keyboard Tab, the overlay shows `focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset` so Enter or Space can resume typing without adding a resting card border.

Blur and overlay opacity transition over `150ms` ease-out. Under `prefers-reduced-motion`, the switch is instant.

## Toggles and metadata bar

Controls sit in a header strip directly above the card with `mb-3` (`12px`) separation. Controls never overlap or cover the passage. The strip matches the card width (`w-full max-w-3xl`).

The left side displays the verse reference, translation, and queue position in `font-mono text-sm text-gray-400` (`#9ca3af`).

The right side holds two plain-language controls built on `Toggle` (`size="sm"`, `h-9 px-3`, `rounded-md`, `font-mono text-xs`).

| Control label   | Off state                            | On state                                                           |
| --------------- | ------------------------------------ | ------------------------------------------------------------------ |
| Punctuation     | Punctuation filled in for the person | Punctuation typed by the person. This is the default               |
| Show difficulty | Tier readout hidden                  | Tier readout shown beside the verse reference. This is the default |

Word hiding follows the difficulty tier and does not have its own toggle. **Reveal** sits in this same top bar when the tier is 1 through 5. It is a text button labeled `Reveal`, secondary to the toggles, and it is absent at tier 0. Activating it shows the whole passage for the rest of the attempt.

When `Show difficulty` is on, a muted readout in `font-mono text-xs text-gray-400` appears inline beside the verse reference. The text is `Difficulty 3 of 5`. It does not show the mastery score. Turning `Show difficulty` off removes that readout.

Each toggle uses `bg-gray-900 text-gray-400 hover:bg-muted hover:text-gray-200` when off (`data-[state=off]`) and `bg-accent text-accent-foreground` (`#1e293b` surface, `#f8fafc` text) when on (`data-[state=on]`), with no border. Each toggle exposes `aria-pressed`.

Pointer clicks on a toggle update the control and return focus to the hidden typer input so the card does not blur. Keyboard users who Tab into the toggle bar keep focus on the toggle until they navigate back to the card.

At `640px` (`sm`) and wider, the metadata and toggle bar sit on one horizontal row (`flex-row items-center justify-between gap-4`) with the toggles side by side (`flex-row gap-2`). Below `640px`, the bar stacks vertically (`flex-col items-stretch gap-3`) and the toggles stack vertically (`flex-col items-stretch gap-2`), each spanning full width at `min-h-10` (`40px`) with left-aligned text.

## Word hiding across tiers 0 to 5

Hiding applies by word position according to the verse difficulty tier.

| Tier | Visible and hidden words |
| ---- | ------------------------ |
| 0    | Every word is visible    |
| 1    | Every 5th word is hidden |
| 2    | Every 4th word is hidden |
| 3    | Every 3rd word is hidden |
| 4    | Every 2nd word is hidden |
| 5    | Every word is hidden     |

At tiers 1 through 4, a hidden word renders as one placeholder of a fixed width, `w-8` (`2rem`), the same for every hidden word. It does not reserve `1ch` per character, so a short word and a long word look identical before typing. The placeholder is a `1px` bottom rule (`border-b border-gray-700`). While the caret is inside that word, the rule brightens to `border-gray-500`. Typed glyphs appear in front of the rule and the placeholder grows with those glyphs only. Characters not yet typed stay inside the fixed placeholder and give no further length cue. After the word is finished, the rule clears to `border-transparent`.

At tier 5 the passage is one continuous blank. It is a single `1px` rule under one line, `border-b border-gray-700`, with no per-word gaps and no word count. Typed glyphs appear in that line as they are typed. The rule brightens to `border-gray-500` while the caret is in the passage and clears to `border-transparent` when the passage is finished.

Inter-word spaces never show a bottom rule.

## Character states

| State                               | Visual treatment                                                                                     |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Untyped character in a visible word | Reference glyph in `text-gray-300 opacity-50`                                                        |
| Untyped character in a hidden word  | No cell. The word is one fixed `w-8` rule until glyphs are typed                                     |
| Matching typed character            | Typed glyph in `text-white` (`#ffffff`, full opacity)                                                |
| Mismatched typed character          | Typed glyph in `text-red-400 line-through` (`#f87171`), reference glyph stays hidden in hidden words |
| Correctly typed space               | Empty `w-[1ch]` space slot                                                                           |
| Mismatched character at a space     | Typed glyph in `text-red-400 line-through` inside the `w-[1ch]` space slot                           |

## Early space and incomplete word highlight

Pressing Space before the current word is finished is rejected. The insert index does not advance, and the caret stays in place.

A rejected early space highlights the incomplete current word in red.

On a visible word, the word wrapper gains `bg-red-500/15 rounded-sm` and `border-b-2 border-red-400`, and remaining untyped glyphs in that word shift to `text-red-400 opacity-80`.

On a hidden word, the blank wrapper gains `bg-red-500/15 rounded-sm` and its bottom rule changes to `border-b-2 border-red-400`. Untyped glyphs remain hidden.

The red highlight clears on the next accepted non-space character or Backspace.

## Caret

The caret is a `1px` vertical bar (`w-px`) with height `1.15em` in `bg-blue-400` (`#2589FE`). Contrast against `bg-gray-900` (`#111827`) exceeds 5 to 1, separating the caret clearly from white typed glyphs, dim untyped glyphs, and red mismatches.

The caret anchors to the leading left edge of the character slot at the current insert position (`typed.length`) using absolute overlay positioning so letters never shift sideways. Before the first keystroke, it sits on the leading edge of the first character. At an inter-word space, it sits on the leading edge of the `w-[1ch]` space slot.

Each accepted character (match or mismatch) advances the caret by one slot. Backspace moves the caret back one slot, and word-delete moves it back to the start of the deleted word. A rejected early space does not move the caret. Blocked inputs (arrow keys, paste, and drop) do not move the caret.

Within a line, the caret glides over `75ms` ease-out. Across a line wrap, it jumps immediately. Under `prefers-reduced-motion`, all caret moves are immediate.

The caret stays solid while typing and blinks on a `1s` cycle after `500ms` of inactivity. It is not shown when the typer is unfocused.
