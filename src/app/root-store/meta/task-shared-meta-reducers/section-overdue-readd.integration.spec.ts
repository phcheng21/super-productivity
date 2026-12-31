/**
 * Upstream issue #7744: a task in a TODAY section must land in that section
 * again when it is added back from the Overdue panel.
 *
 * The day-change cleanup (`localRemoveOverdueFromToday`) removes yesterday's
 * tasks from TODAY_TAG.taskIds. The section meta-reducer used to strip those
 * ids from the TODAY sections as a side effect.
 */
import { Action, ActionReducer } from '@ngrx/store';
import { sectionSharedMetaReducer } from './section-shared.reducer';
import { taskSharedSchedulingMetaReducer } from './task-shared-scheduling.reducer';
import { TaskSharedActions } from '../task-shared.actions';
import { RootState } from '../../root-state';
import { TASK_FEATURE_NAME } from '../../../features/tasks/store/task.reducer';
import { TAG_FEATURE_NAME } from '../../../features/tag/store/tag.reducer';
import {
  SECTION_FEATURE_NAME,
  sectionReducer,
} from '../../../features/section/store/section.reducer';
import { Section, SectionState } from '../../../features/section/section.model';
import { WorkContextType } from '../../../features/work-context/work-context.model';
import { TODAY_TAG } from '../../../features/tag/tag.const';
import { Tag } from '../../../features/tag/tag.model';
import { groupTasksBySection } from '../../../features/section/section.util';
import { deleteSection } from '../../../features/section/store/section.actions';
import { appStateFeatureKey } from '../../app-state/app-state.reducer';
import { createBaseState, createMockTask } from './test-utils';

describe('TODAY section membership across overdue + "Add to Today" (#7744)', () => {
  const TODAY = '2026-03-29';
  const YESTERDAY = '2026-03-28';

  const todaySection = (id: string, taskIds: string[]): Section => ({
    id,
    contextId: TODAY_TAG.id,
    contextType: WorkContextType.TAG,
    title: id,
    taskIds,
  });

  const buildState = (sections: Section[], taskIdList: string[]): RootState => {
    const base = createBaseState();
    const entities = Object.fromEntries(
      taskIdList.map((id) => [id, createMockTask({ id, title: id, dueDay: YESTERDAY })]),
    );
    return {
      ...base,
      [TASK_FEATURE_NAME]: { ...base[TASK_FEATURE_NAME], ids: taskIdList, entities },
      [TAG_FEATURE_NAME]: {
        ...base[TAG_FEATURE_NAME],
        entities: {
          ...base[TAG_FEATURE_NAME].entities,
          [TODAY_TAG.id]: {
            ...base[TAG_FEATURE_NAME].entities[TODAY_TAG.id],
            taskIds: taskIdList,
          } as Tag,
        },
      },
      [SECTION_FEATURE_NAME]: {
        ids: sections.map((s) => s.id),
        entities: Object.fromEntries(sections.map((s) => [s.id, s])),
      } as SectionState,
      [appStateFeatureKey]: { todayStr: TODAY, startOfNextDayDiffMs: 0 },
    } as unknown as RootState;
  };

  let reducer: ActionReducer<any, Action>;

  beforeEach(() => {
    reducer = sectionSharedMetaReducer(
      taskSharedSchedulingMetaReducer((s: any, a: Action) => ({
        ...s,
        [SECTION_FEATURE_NAME]: sectionReducer(s[SECTION_FEATURE_NAME], a),
      })) as ActionReducer<RootState, Action>,
    );
  });

  const sectionsOf = (s: any): SectionState => s[SECTION_FEATURE_NAME];
  const todayIds = (s: any): string[] =>
    (s[TAG_FEATURE_NAME].entities[TODAY_TAG.id] as Tag).taskIds;
  const dayChange = (s: any, ids: string[]): any =>
    reducer(s, TaskSharedActions.localRemoveOverdueFromToday({ taskIds: ids }));
  const addToToday = (s: any, ids: string[]): any =>
    reducer(
      s,
      TaskSharedActions.planTasksForToday({
        taskIds: ids,
        today: TODAY,
        startOfNextDayDiffMs: 0,
      }),
    );
  const render = (s: any): ReturnType<typeof groupTasksBySection<{ id: string }>> =>
    groupTasksBySection(
      todayIds(s).map((id) => ({ id })),
      Object.values(sectionsOf(s).entities) as Section[],
    );

  it('keeps the section id when the day change parks the task in Overdue', () => {
    const s = dayChange(buildState([todaySection('s1', ['t1'])], ['t1']), ['t1']);
    expect(todayIds(s)).toEqual([]);
    expect(sectionsOf(s).entities['s1']!.taskIds).toEqual(['t1']);
  });

  it('single "Add to Today" restores the section', () => {
    let s = dayChange(buildState([todaySection('s1', ['t1'])], ['t1']), ['t1']);
    s = addToToday(s, ['t1']);
    expect(todayIds(s)).toEqual(['t1']);
    expect(render(s).dict['s1'].map((t) => t.id)).toEqual(['t1']);
    expect(render(s).noSection).toEqual([]);
  });

  it('"add all overdue" restores sections of several tasks in different sections', () => {
    let s = dayChange(
      buildState(
        [todaySection('s1', ['a', 'b']), todaySection('s2', ['c'])],
        ['a', 'b', 'c', 'd'],
      ),
      ['a', 'b', 'c', 'd'],
    );
    s = addToToday(s, ['a', 'b', 'c', 'd']);
    const r = render(s);
    expect(r.dict['s1'].map((t) => t.id)).toEqual(['a', 'b']);
    expect(r.dict['s2'].map((t) => t.id)).toEqual(['c']);
    expect(r.noSection.map((t) => t.id)).toEqual(['d']);
  });

  it('a task that was in no section stays in no section', () => {
    let s = dayChange(buildState([todaySection('s1', ['t1'])], ['t1', 't2']), [
      't1',
      't2',
    ]);
    s = addToToday(s, ['t2']);
    expect(render(s).noSection.map((t) => t.id)).toEqual(['t2']);
    expect(sectionsOf(s).entities['s1']!.taskIds).toEqual(['t1']);
  });

  it('a section deleted while the task was overdue does not break re-adding', () => {
    let s = dayChange(buildState([todaySection('s1', ['t1'])], ['t1']), ['t1']);
    s = reducer(s, deleteSection({ id: 's1' }));
    s = addToToday(s, ['t1']);
    expect(todayIds(s)).toEqual(['t1']);
    expect(render(s).noSection.map((t) => t.id)).toEqual(['t1']);
  });

  it('a task archived/deleted while overdue is still scrubbed from the section', () => {
    let s = dayChange(buildState([todaySection('s1', ['t1', 't2'])], ['t1', 't2']), [
      't1',
      't2',
    ]);
    s = reducer(
      s,
      TaskSharedActions.deleteTask({
        task: s[TASK_FEATURE_NAME].entities['t1'],
      } as any),
    );
    expect(sectionsOf(s).entities['s1']!.taskIds).toEqual(['t2']);
  });

  it('an explicit (persistent) removal from Today still strips the section', () => {
    const s = reducer(
      buildState([todaySection('s1', ['t1'])], ['t1']),
      TaskSharedActions.removeTasksFromTodayTag({ taskIds: ['t1'] }),
    );
    expect(sectionsOf(s).entities['s1']!.taskIds).toEqual([]);
  });
});
