import {
  ChangeDetectionStrategy,
  Component,
  computed,
  HostListener,
  inject,
  input,
  signal,
} from '@angular/core';
import { CdkDragEnd, CdkDragStart, CdkDropList } from '@angular/cdk/drag-drop';
import { Store } from '@ngrx/store';
import { ScheduleEvent } from '../schedule.model';
import { ScheduleEventComponent } from '../schedule-event/schedule-event.component';
import { safeFormatDate } from 'src/app/util/safe-format-date';
import { ScheduleService } from '../schedule.service';
import { DateTimeFormatService } from 'src/app/core/date-time-format/date-time-format.service';
import { parseDbDateStr } from 'src/app/util/parse-db-date-str';
import { TranslatePipe, TranslateService, TranslateStore } from '@ngx-translate/core';
import { getPluralKey } from '../../../util/get-plural-key';
import { TaskCopy } from '../../tasks/task.model';
import { MatIcon } from '@angular/material/icon';
import { MatTooltip } from '@angular/material/tooltip';
import { AddTaskBarComponent } from '../../tasks/add-task-bar/add-task-bar.component';
import { T } from '../../../t.const';
import { isDraggableSE } from '../map-schedule-data/is-schedule-types-type';
import { getPointerPosition } from '../../../util/get-pointer-position';
import { getMonthDropAction } from './get-month-drop-action.util';

// `grid-template-rows` repeats `var(--nr-of-weeks)`, which otherwise resolves to
// the static 6 declared on `schedule`. At 5 weeks that leaves a sixth, empty row
// and sizes every row 1/6 instead of 1/5 (#9584).
const HOST_WEEKS_VAR = '[style.--nr-of-weeks]' as const;

const HOST_BINDINGS = {
  [HOST_WEEKS_VAR]: 'weeksToShow()',
} as const;

@Component({
  selector: 'schedule-month',
  imports: [
    ScheduleEventComponent,
    TranslatePipe,
    MatIcon,
    MatTooltip,
    AddTaskBarComponent,
    CdkDropList,
  ],
  templateUrl: './schedule-month.component.html',
  styleUrl: './schedule-month.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  host: HOST_BINDINGS,
})
export class ScheduleMonthComponent {
  private _scheduleService = inject(ScheduleService);
  private _dateTimeFormatService = inject(DateTimeFormatService);
  private _translateService = inject(TranslateService);
  private _translateStore = inject(TranslateStore);
  private _store = inject(Store);
  private _isDragCancelled = false;

  readonly events = input<ScheduleEvent[] | null>([]);
  readonly daysToShow = input<string[]>([]);
  readonly weeksToShow = input<number>(6);
  readonly firstDayOfWeek = input<number>(1);
  readonly deadlineTasksByDay = input<Record<string, TaskCopy[]> | null>(null);

  /** Day (YYYY-MM-DD) whose inline add-task bar is open (#6808). */
  readonly addTaskDay = signal<string | null>(null);

  // Generate weekday headers based on firstDayOfWeek setting
  readonly weekdayHeaders = computed(() => {
    const firstDay = this.firstDayOfWeek();
    const headers: string[] = [];
    const isoTextLocale = this._dateTimeFormatService.isoTextLocale();
    const formatter = isoTextLocale
      ? new Intl.DateTimeFormat(isoTextLocale, { weekday: 'short' })
      : null;
    const locale = this._dateTimeFormatService.currentLocale();

    // Create a date for each day of week (using a week starting on Sunday)
    // January 2, 2000 was a Sunday
    const sundayDate = new Date(2000, 0, 2);

    for (let i = 0; i < 7; i++) {
      const dayIndex = (firstDay + i) % 7;
      const date = new Date(sundayDate);
      date.setDate(sundayDate.getDate() + dayIndex);
      headers.push(
        formatter ? formatter.format(date) : safeFormatDate(date, 'EEE', locale),
      );
    }

    return headers;
  });

  // Precompute the day-of-month label for every visible day, keyed on the day
  // list + current locale. Replaces a per-cell `| localeDate: 'd'` pipe (up to
  // 42 cells) so no date formatting happens during change detection; the map
  // only recomputes when the days or the locale change.
  readonly dayNumberByDay = computed<Record<string, string>>(() => {
    const locale = this._dateTimeFormatService.currentLocale();
    const map: Record<string, string> = {};
    for (const day of this.daysToShow()) {
      map[day] = safeFormatDate(day, 'd', locale);
    }
    return map;
  });

  readonly deadlineBadgesByDay = computed<
    Record<string, { count: number; tooltip: string }>
  >(() => {
    const deadlinesByDay = this.deadlineTasksByDay() || {};
    const badges: Record<string, { count: number; tooltip: string }> = {};

    for (const day of this.daysToShow()) {
      const tasks = deadlinesByDay[day] || [];
      if (tasks.length === 0) continue;

      badges[day] = {
        count: tasks.length,
        tooltip: this._translateService.instant(
          tasks.length === 1
            ? T.F.SCHEDULE.DEADLINE_TASKS_TOOLTIP_ONE
            : T.F.SCHEDULE.DEADLINE_TASKS_TOOLTIP,
          {
            count: tasks.length,
            titles: tasks.map((task) => task.title).join(', '),
          },
        ),
      };
    }

    return badges;
  });

  // Determine the reference month from the displayed days
  // Find the first day that's actually in the target month (not padding days)
  readonly referenceMonth = computed(() => {
    const days = this.daysToShow();
    if (days.length === 0) return new Date();

    // Use the middle day as reference (around day 14-15 of the month)
    // This ensures we get a day that's actually in the target month
    const middleIndex = Math.floor(days.length / 2);
    return parseDbDateStr(days[middleIndex]);
  });

  getDayClass(day: string): string {
    return this._scheduleService.getDayClass(day, this.referenceMonth());
  }

  getWeekIndex(dayIndex: number): number {
    return Math.floor(dayIndex / 7);
  }

  getDayIndex(dayIndex: number): number {
    return dayIndex % 7;
  }

  getEventsForDay(day: string): ScheduleEvent[] {
    return this._scheduleService.getEventsForDay(day, this.events() || []);
  }

  getMoreEventsKey(count: number): string {
    return getPluralKey(
      this._translateService,
      this._translateStore,
      count,
      'F.SCHEDULE.MORE_EVENTS',
    );
  }

  getEventDayStr(ev: ScheduleEvent): string | null {
    return this._scheduleService.getEventDayStr(ev);
  }

  onDayClick(day: string, ev: Event): void {
    const target = ev.target as HTMLElement | null;
    // Keep tasks, events, deadline badges and the open bar working as before
    if (target?.closest('schedule-event, .deadline-badge, add-task-bar')) {
      return;
    }
    this.addTaskDay.set(day);
  }

  onDayKeydownEnter(day: string, ev: Event): void {
    // Only when the cell itself has focus, not a child (e.g. the badge or the bar)
    if (ev.target === ev.currentTarget) {
      ev.preventDefault();
      this.addTaskDay.set(day);
    }
  }

  closeAddTask(): void {
    this.addTaskDay.set(null);
  }

  // Only tasks can be moved; calendar events and repeat projections cannot.
  canDragEvent(ev: ScheduleEvent): boolean {
    return isDraggableSE(ev);
  }

  onDragStarted(_ev: CdkDragStart<ScheduleEvent>): void {
    this._isDragCancelled = false;
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this._isDragCancelled = true;
  }

  onDragEnded(ev: CdkDragEnd<ScheduleEvent>, sourceDay: string): void {
    const isCancelled = this._isDragCancelled || ev.event?.type === 'touchcancel';
    this._isDragCancelled = false;
    const task = ev.source.data?.data as TaskCopy | undefined;
    const pos = ev.event ? getPointerPosition(ev.event) : null;
    if (isCancelled || !task || !pos || !this.canDragEvent(ev.source.data)) {
      return;
    }
    const targetDay = document
      .elementFromPoint(pos.x, pos.y)
      ?.closest('.month-day-cell')
      ?.getAttribute('data-day');
    const action = targetDay && getMonthDropAction(task, sourceDay, targetDay);
    if (action) {
      this._store.dispatch(action);
    }
  }
}
