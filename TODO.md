# Fork TODO

Planned work for this personal fork. Upstream issues and PRs refer to
[super-productivity/super-productivity](https://github.com/super-productivity/super-productivity).

## Merge upstream PR #12428: task list next to the Schedule page

- **What:** [PR #12428](https://github.com/super-productivity/super-productivity/pull/12428) (for issue [#9402](https://github.com/super-productivity/super-productivity/issues/9402)) adds a panel on the Schedule page that lists tasks without a time. Drag a task onto a time slot to schedule it, like TickTick.
- **Status:** open upstream, CI green, maintainer positive. Prefer to wait until it is merged upstream and then sync the fork, so the fork doesn't carry 26 files / +1445 lines of its own.
- **Review:** see `../pr-12428-review.md` (verdict: merge after changes).
- **When merging, also do:**
  - [ ] Apply it as one squashed diff (`git apply --3way`), not 20 cherry-picks. It conflicts in `src/app/features/right-panel/right-panel-content.component.ts`.
  - [ ] Fix the interaction with the fork's Schedule panel restore: closing the panel on `/schedule` must clear `LayoutService.isRestoreScheduleDayPanelPending`, or the panel reopens on the next task view.
  - [ ] Narrow the list in `get-tasks-to-schedule.util.ts`: skip repeat instances and tasks planned far in the future.
  - [ ] Check that it does not break the fork's month-view drag (`schedule-month`), since the PR changes `schedule-week-drag.service.ts`.
  - [ ] Check CPU while time tracking with many tasks (the list recomputes every second).
  - [ ] Optional: Escape cancels a drag from the list.
  - [ ] Live test: open the panel on Today → go to Schedule → open/close the list → back to Today; drag a task onto a time slot, onto a day header, and outside the grid.
