import { Action } from '@ngrx/store';
import { PlannerActions } from '../../planner/store/planner.actions';
import { TaskSharedActions } from '../../../root-store/meta/task-shared.actions';
import { TaskCopy } from '../../tasks/task.model';
import { DEFAULT_GLOBAL_CONFIG } from '../../config/default-global-config.const';
import { getRemindAtForDroppedTime } from '../../tasks/util/remind-option-to-milliseconds';
import { parseDbDateStr } from '../../../util/parse-db-date-str';
import { getDbDateStr } from '../../../util/get-db-date-str';

/**
 * The action that re-plans a task dropped on another day of the month view, or
 * null when nothing changes. A timed task keeps its clock time on the new day.
 */
export const getMonthDropAction = (
  task: TaskCopy,
  sourceDay: string,
  targetDay: string,
): Action | null => {
  if (!targetDay || sourceDay === targetDay) {
    return null;
  }
  if (task.dueWithTime) {
    const due = new Date(task.dueWithTime);
    if (getDbDateStr(due) === targetDay) {
      return null;
    }
    const newDue = parseDbDateStr(targetDay);
    newDue.setHours(
      due.getHours(),
      due.getMinutes(),
      due.getSeconds(),
      due.getMilliseconds(),
    );
    const dueWithTime = newDue.getTime();
    const remindAt = getRemindAtForDroppedTime(
      task,
      dueWithTime,
      DEFAULT_GLOBAL_CONFIG.reminder.defaultTaskRemindOption!,
    );
    return TaskSharedActions.reScheduleTaskWithTime({
      task,
      dueWithTime,
      ...(typeof remindAt === 'number' ? { remindAt } : {}),
      isMoveToBacklog: false,
    });
  }
  if (task.dueDay === targetDay) {
    return null;
  }
  return PlannerActions.planTaskForDay({ task, day: targetDay, isAddToTop: false });
};
