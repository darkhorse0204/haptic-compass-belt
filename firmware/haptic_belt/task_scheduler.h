// task_scheduler.h — Non-blocking cooperative task scheduler

#ifndef TASK_SCHEDULER_H
#define TASK_SCHEDULER_H

#include <Arduino.h>

#define MAX_TASKS 10

typedef void (*TaskCallback)();

struct Task {
  const char* name;
  TaskCallback callback;
  unsigned long intervalMs;
  unsigned long lastRunMs;
  bool enabled;
};

class TaskScheduler {
public:
  TaskScheduler();
  
  // Add a task with name, callback, and interval
  bool addTask(const char* name, TaskCallback callback, unsigned long intervalMs, bool enabled = true);
  
  // Run all due tasks (call from loop())
  void run();
  
  // Enable/disable a task by name
  void enableTask(const char* name, bool enabled);
  
  // Get number of registered tasks
  int getTaskCount() const;

private:
  Task tasks[MAX_TASKS];
  int taskCount;
};

#endif
