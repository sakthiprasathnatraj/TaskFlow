/**
 * Shared create/edit task dialog.
 *
 * The form markup and store actions already exist; this module only makes the
 * modal reusable so task pages and search results open the same editor.
 */

import { initIcons } from './icons.js';
import { addTask, updateTask } from './store.js';
import { openModal, showToast } from './ui.js';
import { isMock, readTaskForm, taskFormHtml } from './taskView.js';

/** Opens the existing task form for a new task or a shared-store task. */
export function openTaskModal(task = null) {
  const handle = openModal({
    title: task ? 'Edit task' : 'New task',
    bodyHtml: taskFormHtml(task)
  });
  if (!handle) return;

  initIcons(handle.dialog);

  const form = handle.dialog.querySelector('[data-task-form]');
  const cancel = handle.dialog.querySelector('[data-task-form-cancel]');
  if (cancel) cancel.addEventListener('click', () => handle.close());

  if (!form) return;
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (typeof form.reportValidity === 'function' && !form.reportValidity()) return;

    const input = readTaskForm(form);
    void (async () => {
      try {
        if (task) await updateTask(task.id, input);
        else await addTask(input);
        handle.close();
        showToast(task ? 'Task updated' : (isMock() ? 'Preview task added' : 'Task created'), 'success');
      } catch (error) {
        showToast(error.message || 'Unable to save task', 'error');
      }
    })();
  });
}
