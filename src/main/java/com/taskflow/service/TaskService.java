package com.taskflow.service;

import com.taskflow.entity.Task;
import com.taskflow.enums.TaskPriority;
import com.taskflow.enums.TaskStatus;
import com.taskflow.repository.TaskRepository;
import java.time.LocalDate;
import java.util.List;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class TaskService {

    private final TaskRepository taskRepository;

    public TaskService(TaskRepository taskRepository) {
        this.taskRepository = taskRepository;
    }

    public List<Task> findAll() {
        return taskRepository.findAll(Sort.by(Sort.Direction.DESC, "updatedAt"));
    }

    public Task findById(Long id) {
        return taskRepository.findById(id).orElseThrow(() -> new TaskNotFoundException(id));
    }

    @Transactional
    public Task create(String title, String description, TaskPriority priority, TaskStatus status, LocalDate dueDate) {
        Task task = new Task();
        applyFields(task, title, description, priority, status, dueDate);
        return taskRepository.save(task);
    }

    @Transactional
    public Task update(Long id, String title, String description, TaskPriority priority, TaskStatus status, LocalDate dueDate) {
        Task task = findById(id);
        applyFields(task, title, description, priority, status, dueDate);
        return taskRepository.save(task);
    }

    @Transactional
    public void delete(Long id) {
        Task task = findById(id);
        taskRepository.delete(task);
    }

    /** Client-supplied id and timestamps are never accepted or modified here. */
    private void applyFields(Task task, String title, String description, TaskPriority priority, TaskStatus status, LocalDate dueDate) {
        task.setTitle(title);
        task.setDescription(description);
        task.setPriority(priority == null ? TaskPriority.MEDIUM : priority);
        task.setStatus(status == null ? TaskStatus.TODO : status);
        task.setDueDate(dueDate);
    }
}
