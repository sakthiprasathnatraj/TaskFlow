package com.taskflow.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.RequestParam;


@RestController
public class TestController {

    @GetMapping("/hello")
    public String sayHello() {
        return "Welcome to TaskFlow API!";
    }
    @GetMapping("/about")
    public String sayAbout() {
        return "TaskFlow - Task Management Application";
    }
    
}