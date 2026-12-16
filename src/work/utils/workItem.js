/**
 * The API returns a work item flat: assigneePublicId + assigneeDisplayName,
 * projectPublicId + projectName. There is no nested `assignee` object to hand
 * an avatar, so this makes one -- in a single place, because a card and a
 * detail modal disagreeing about who is assigned is worse than either being
 * wrong on its own.
 *
 * Null when nobody is assigned; AssigneeAvatar renders nothing for null.
 */
export const assigneeOf = (task) =>
  task?.assigneePublicId
    ? {
        publicId: task.assigneePublicId,
        displayName: task.assigneeDisplayName,
      }
    : null;

/**
 * The form's own field names are not the API's. `projectId` and `assigneeId`
 * bind to nothing on CreateWorkItemDto/UpdateWorkItemDto, so a body carrying
 * them saved a task with no project and nobody assigned -- no error, no clue on
 * screen, just a task that quietly left its project.
 *
 * `isEdit` decides what an empty project means. On a create it is simply a
 * standalone task. On an edit the server keeps whatever project the task
 * already has unless told otherwise, so choosing "No project" has to say so
 * with clearProject.
 */
export const toWorkItemDto = (form, { isEdit = false } = {}) => {
  const dto = {
    title:            form.title.trim(),
    summary:          form.summary.trim() || null,
    description:      form.description.trim() || null,
    projectPublicId:  form.projectId || null,
    status:           form.status,
    priority:         form.priority,
    startDate:        form.startDate || null,
    dueDate:          form.dueDate || null,
    labelIds:         form.labelIds,
    assigneePublicId: form.assigneeId || null,
  };

  if (isEdit && !form.projectId) dto.clearProject = true;

  return dto;
};

const UNKNOWN_TASK = "(unknown task)";

/** Shown when a log has a task id but no title, e.g. the task was deleted. */
export const linkedItemTitle = (log) => log?.workItemTitle || UNKNOWN_TASK;

/**
 * A time log comes back flat: workItemId + workItemTitle. WorkItemPicker wants
 * an item with publicId and title, so rebuild one. Null for an unlinked log.
 */
export const linkedItemOf = (log) =>
  log?.workItemId
    ? { publicId: log.workItemId, title: linkedItemTitle(log) }
    : null;

// In Progress first, then To Do: what you are most likely logging time against.
const PICKER_RANK = { InProgress: 0, Todo: 1 };

/**
 * Orders the task picker's options: In Progress, then To Do, then everything
 * else. The API ignores the `statuses` filter, so Done tasks come back mixed
 * in with open ones; this pushes them down instead of trusting the server.
 * Stable, so each group keeps the server's order (most recently updated first).
 */
export const sortForPicker = (items = []) =>
  [...items].sort(
    (a, b) => (PICKER_RANK[a?.status] ?? 2) - (PICKER_RANK[b?.status] ?? 2)
  );
