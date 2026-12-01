/**
 * Shared task repository / source selector.
 *
 * Every page goes through this module. Backend mode delegates to js/api.js;
 * mock mode delegates to the shared collection in js/mock/dashboard.js. Both
 * sources expose the same normalized task shape and the same async interface.
 */

import { CONFIG } from './config.js';
import { ApiError, api } from './api.js';
import {
  createMockTask,
  getMockTask,
  listMockTasks,
  removeMockTask,
  updateMockTask
} from './mock/dashboard.js';

function notFound(id) {
  return new ApiError(`Task with id ${id} was not found`, 404);
}

const backendSource = {
  list: () => api.listTasks(),
  get: (id) => api.getTask(id),
  create: (input) => api.createTask(input),
  update: (id, input) => api.updateTask(id, input),
  remove: (id) => api.deleteTask(id)
};

const mockSource = {
  async list() {
    return listMockTasks();
  },
  async get(id) {
    const task = getMockTask(id);
    if (!task) throw notFound(id);
    return task;
  },
  async create(input) {
    return createMockTask(input);
  },
  async update(id, input) {
    const task = updateMockTask(id, input);
    if (!task) throw notFound(id);
    return task;
  },
  async remove(id) {
    if (!removeMockTask(id)) throw notFound(id);
    return true;
  }
};

/** Selected at call time so window.TASKFLOW_CONFIG overrides keep working. */
function source() {
  return CONFIG.useMockData === true ? mockSource : backendSource;
}

export const taskRepository = Object.freeze({
  list: () => source().list(),
  get: (id) => source().get(id),
  create: (input) => source().create(input),
  update: (id, input) => source().update(id, input),
  remove: (id) => source().remove(id),
  isMock: () => CONFIG.useMockData === true
});
