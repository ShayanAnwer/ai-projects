# Improve the harness

Run this at Deploy, after the review fixes and before the merge. If the review's Important findings aren't fixed yet, say so first.

1. Look at what went wrong on this change: the review's findings, what the person corrected and what the checks caught. Count the same kind of mistake twice even when both happen in this one change.
2. For a mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead. Leave one-off mistakes alone: they belong to the review, not the harness.
3. Remove anything out of date, including figures that no longer hold, such as the test counts at the top of docs/STATUS.md.
4. Tell the person what you changed and why, and what you saw but left alone.
5. Improve this file, so that the next round makes a better change. Keep this as the last step.
