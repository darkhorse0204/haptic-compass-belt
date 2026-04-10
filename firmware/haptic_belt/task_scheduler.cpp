// task_scheduler.cpp — Non-blocking cooperative task scheduler

#include "task_scheduler.h"

TaskScheduler::TaskScheduler() : taskCount(0) {
  for (int i = 0; i < MAX_TASKS; i++) {
    tasks[i] = { nullptr, nullptr, 0, 0, false };
  }
}

bool TaskScheduler::addTask(const char* name, TaskCallback callback, unsigned long intervalMs, bool enabled) {
  if (taskCount >= MAX_TASKS) {
    Serial.println("[Scheduler] ERROR: Max tasks reached");
    return false;
  }
  
  tasks[taskCount] = { name, callback, intervalMs, 0, enabled };
  taskCount++;
  
  Serial.printf("[Scheduler] Added task '%s' @ %lums interval\n", name, intervalMs);
  return true;
}

void TaskScheduler::run() {
  unsigned long now = millis();
  
  for (int i = 0; i < taskCount; i++) {
    if (!tasks[i].enabled) continue;
    
    if (now - tasks[i].lastRunMs >= tasks[i].intervalMs) {
      tasks[i].lastRunMs = now;
      if (tasks[i].callback) {
        tasks[i].callback();
      }
    }
  }
}

void TaskScheduler::enableTask(const char* name, bool enabled) {
  for (int i = 0; i < taskCount; i++) {
    if (strcmp(tasks[i].name, name) == 0) {
      tasks[i].enabled = enabled;
      Serial.printf("[Scheduler] Task '%s' %s\n", name, enabled ? "enabled" : "disabled");
      return;
    }
  }
}

int TaskScheduler::getTaskCount() const {
  return taskCount;
}
