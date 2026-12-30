import { getRightPanelNavigationAction } from './right-panel-navigation.util';

describe('getRightPanelNavigationAction', () => {
  const base = {
    previousRoute: '/tag/TODAY/tasks',
    currentRoute: '/tag/TODAY/tasks',
    isScheduleDayPanelOpen: false,
    isXs: false,
    isRestoreScheduleDayPanelPending: false,
  };

  it('does nothing on the first navigation', () => {
    expect(
      getRightPanelNavigationAction({
        ...base,
        previousRoute: undefined,
        currentRoute: '/planner',
      }),
    ).toBeNull();
  });

  it('does nothing when moving between task views', () => {
    expect(
      getRightPanelNavigationAction({
        ...base,
        currentRoute: '/project/p1/tasks',
        isScheduleDayPanelOpen: true,
      }),
    ).toBeNull();
  });

  it('closes the panel when leaving the task views', () => {
    expect(getRightPanelNavigationAction({ ...base, currentRoute: '/planner' })).toBe(
      'CLOSE',
    );
  });

  it('keeps the panel when moving from a task view to a board with the schedule panel open', () => {
    expect(
      getRightPanelNavigationAction({
        ...base,
        currentRoute: '/boards/b1',
        isScheduleDayPanelOpen: true,
      }),
    ).toBeNull();
  });

  it('closes when leaving a board that hosts the schedule panel', () => {
    expect(
      getRightPanelNavigationAction({
        ...base,
        previousRoute: '/boards/b1',
        currentRoute: '/planner',
        isScheduleDayPanelOpen: true,
      }),
    ).toBe('CLOSE');
  });

  it('restores the schedule day panel when returning to a task view', () => {
    expect(
      getRightPanelNavigationAction({
        ...base,
        previousRoute: '/planner',
        currentRoute: '/tag/TODAY/tasks',
        isRestoreScheduleDayPanelPending: true,
      }),
    ).toBe('RESTORE_SCHEDULE_DAY_PANEL');
  });

  it('does not restore while still on a non-task view', () => {
    expect(
      getRightPanelNavigationAction({
        ...base,
        previousRoute: '/planner',
        currentRoute: '/config',
        isRestoreScheduleDayPanelPending: true,
      }),
    ).toBeNull();
  });

  it('does not restore when nothing is pending', () => {
    expect(
      getRightPanelNavigationAction({
        ...base,
        previousRoute: '/planner',
        currentRoute: '/tag/TODAY/tasks',
      }),
    ).toBeNull();
  });

  it('does not toggle the panel off when it is already open', () => {
    expect(
      getRightPanelNavigationAction({
        ...base,
        previousRoute: '/planner',
        currentRoute: '/tag/TODAY/tasks',
        isScheduleDayPanelOpen: true,
        isRestoreScheduleDayPanelPending: true,
      }),
    ).toBeNull();
  });

  it('does not restore on small screens, where the panel is a bottom sheet', () => {
    expect(
      getRightPanelNavigationAction({
        ...base,
        previousRoute: '/planner',
        currentRoute: '/tag/TODAY/tasks',
        isXs: true,
        isRestoreScheduleDayPanelPending: true,
      }),
    ).toBeNull();
  });
});
