# Code comments

- Default to zero comments. Add one only when the code cannot explain itself and good names or
  small functions are not enough, not out of habit.
- When one is warranted, keep it to 1-2 lines on the non-obvious why or constraint. Never narrate
  what the code does line by line.
- Never write a comment that goes stale by the next commit: no "just fixed X", "changed from Y to
  Z" or comments that narrate the diff. Comments state lasting invariants, not history.
