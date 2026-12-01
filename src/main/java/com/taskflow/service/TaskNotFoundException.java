package com.taskflow.service;

public class TaskNotFoundException extends RuntimeException {

    private final Long id;

    public TaskNotFoundException(Long id) {
        super("Task with id " + id + " was not found");
        this.id = id;
    }

    public Long getId() {
        return id;
    }
}
