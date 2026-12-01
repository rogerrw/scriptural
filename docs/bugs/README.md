# Bug reports

End-to-end findings against `main` at `77ed9d1`, compared with the documents in [docs/prd](../prd). Features a PRD describes but the code does not have yet ([Recall](../prd/recall.md), [Your verses only](../prd/your-verses-only.md)) are not reported.

| ID | Title | Severity | PRD |
| --- | --- | --- | --- |
| [001](001-set-review-ends-daily-review.md) | Set and card reviews take over the open Daily Review | High | Daily review R5, R9, R11, R13, R14, R16 |
| [002](002-set-order-null-mastery.md) | Untyped planned rows reset mastery in set review order | Medium | Daily review R3, R6 |
| [003](003-set-review-by-name.md) | Review on a set includes verses from other sets with the same name | Medium | Daily review R6 |
| [004](004-missing-verse-lookup-crash.md) | A verse that does not exist crashes the lookup; Search shows the previous verse | Medium | Honest doors R6 |
| [005](005-heatmap-browser-timezone.md) | The heatmap and the streak put the same review on different days | Low | Daily review R20 |
| [006](006-mobile-layout.md) | Pages other than the header and home overflow on a phone | Low | None |
| [007](007-logout-keeps-session.md) | Logout usually leaves the person signed in | High | None |

## Summaries

- **[001](001-set-review-ends-daily-review.md):** Starting a set or card review while a Daily Review is open ends that Daily Review before its planned attempts are typed.
- **[002](002-set-order-null-mastery.md):** A verse in a Daily Review plan counts as mastery 0 in set review order, because its planned attempt has no grade yet.
- **[003](003-set-review-by-name.md):** A set's **Review** button finds the set by name, so it also pulls in verses from any other set with the same name.
- **[004](004-missing-verse-lookup-crash.md):** Looking up a verse that does not exist throws an error, so Search shows the previous verse's text and Add Verse gives no message.
- **[005](005-heatmap-browser-timezone.md):** The heatmap counts days in the browser's timezone and the streak counts them in the account's, so one review can land on two different days.
- **[006](006-mobile-layout.md):** On a phone, the footer, the review typer, the sets sidebar and the search form are wider than the screen or squeezed too narrow.
- **[007](007-logout-keeps-session.md):** Choosing **Logout** also navigates to `/`, and that navigation cancels the sign-out request, so the person usually stays signed in.
