export type RightPanelNavigationAction = 'CLOSE' | 'RESTORE_SCHEDULE_DAY_PANEL' | null;

export const isWorkViewUrl = (url: string): boolean =>
  url.includes('/active/') || url.includes('/tag/') || url.includes('/project/');

/**
 * What the right panel should do after a route change.
 *
 * - Leaving the task views closes the panel (a task list is its host).
 * - The schedule day panel is remembered on leaving and reopened when the user
 *   returns to a task view, so a trip to another tab does not lose it.
 */
export const getRightPanelNavigationAction = (opts: {
  previousRoute: string | undefined;
  currentRoute: string;
  isScheduleDayPanelOpen: boolean;
  isXs: boolean;
  /** The schedule day panel was open when the user last left the task views. */
  isRestoreScheduleDayPanelPending: boolean;
}): RightPanelNavigationAction => {
  const {
    previousRoute,
    currentRoute,
    isScheduleDayPanelOpen,
    isXs,
    isRestoreScheduleDayPanelPending,
  } = opts;

  // Desktop boards are also task lists from which users can drag onto Schedule.
  const isBoard = (url: string): boolean => url.startsWith('/boards/');
  const scheduleBesideBoard = !isXs && isScheduleDayPanelOpen;
  const supportsPanel = (url: string): boolean =>
    isWorkViewUrl(url) || (scheduleBesideBoard && isBoard(url));

  if (previousRoute && supportsPanel(previousRoute) && !supportsPanel(currentRoute)) {
    return 'CLOSE';
  }

  if (
    isRestoreScheduleDayPanelPending &&
    !isScheduleDayPanelOpen &&
    !isXs &&
    (isWorkViewUrl(currentRoute) || isBoard(currentRoute))
  ) {
    return 'RESTORE_SCHEDULE_DAY_PANEL';
  }

  return null;
};
