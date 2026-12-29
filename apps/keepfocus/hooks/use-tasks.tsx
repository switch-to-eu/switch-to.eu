"use client";

import { createContext, useContext, useState, useEffect, useRef, ReactNode } from 'react';
import { Task } from '../lib/types';

/** A removed task and its place in the list, for undo. */
export interface RemovedTask {
  task: Task;
  index: number;
}

interface TasksContextType {
  tasks: Task[];
  isLoading: boolean;
  // eslint-disable-next-line no-unused-vars
  addTask: (description: string) => void;
  // eslint-disable-next-line no-unused-vars
  updateTask: (id: string, description: string) => void;
  // eslint-disable-next-line no-unused-vars
  toggleTask: (id: string) => void;
  // eslint-disable-next-line no-unused-vars
  deleteTask: (id: string) => RemovedTask[];
  clearCompleted: () => RemovedTask[];
  // eslint-disable-next-line no-unused-vars
  restoreTasks: (removed: RemovedTask[]) => void;
  // eslint-disable-next-line no-unused-vars
  reorderTasks: (startIndex: number, endIndex: number) => void;
}

const TasksContext = createContext<TasksContextType | undefined>(undefined);

const TASKS_STORAGE_KEY = 'keepfocus-tasks';

function loadTasks(): Task[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(TASKS_STORAGE_KEY) ?? '[]') as Array<Omit<Task, 'createdAt'> & { createdAt: string }>;
    return parsed.map((task) => ({ ...task, createdAt: new Date(task.createdAt) }));
  } catch (error) {
    console.error('Failed to load tasks:', error);
    return [];
  }
}

export const TasksProvider = ({ children }: { children: ReactNode }) => {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  // The list as it came from storage. Saving it again could undo a newer change in another tab.
  const loadedTasks = useRef<Task[] | null>(null);

  // Load tasks on mount, and again when another tab changes them. Otherwise the
  // next change in this tab would overwrite the tasks of the other one.
  useEffect(() => {
    const load = () => {
      loadedTasks.current = loadTasks();
      setTasks(loadedTasks.current);
    };
    load();
    setIsLoading(false);

    const handleStorage = (event: StorageEvent) => {
      if (event.key === TASKS_STORAGE_KEY) load();
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  // Save tasks to localStorage when they change
  useEffect(() => {
    if (!isLoading && tasks !== loadedTasks.current) {
      try {
        localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(tasks));
      } catch (error) {
        console.error('Failed to save tasks:', error);
      }
    }
  }, [tasks, isLoading]);

  const generateId = () => `task_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;

  const addTask = (description: string) => {
    const newTask: Task = {
      id: generateId(),
      description: description.trim(),
      completed: false,
      createdAt: new Date(),
    };
    setTasks(prev => [...prev, newTask]);
  };

  const updateTask = (id: string, description: string) => {
    setTasks(prev => prev.map(task =>
      task.id === id ? { ...task, description: description.trim() } : task
    ));
  };

  const toggleTask = (id: string) => {
    setTasks(prev => prev.map(task =>
      task.id === id ? { ...task, completed: !task.completed } : task
    ));
  };

  // eslint-disable-next-line no-unused-vars
  const removeTasks = (shouldRemove: (task: Task) => boolean): RemovedTask[] => {
    const removed = tasks
      .map((task, index) => ({ task, index }))
      .filter(({ task }) => shouldRemove(task));
    const ids = new Set(removed.map(({ task }) => task.id));
    setTasks(prev => prev.filter(task => !ids.has(task.id)));
    return removed;
  };

  const deleteTask = (id: string) => removeTasks(task => task.id === id);

  const clearCompleted = () => removeTasks(task => task.completed);

  const restoreTasks = (removed: RemovedTask[]) => {
    setTasks(prev => {
      const restored = [...prev];
      // In list order, so that each index is correct again when its task goes in
      for (const { task, index } of removed) {
        restored.splice(index, 0, task);
      }
      return restored;
    });
  };

  const reorderTasks = (startIndex: number, endIndex: number) => {
    const activeTasks = tasks.filter(task => !task.completed);
    const completedTasks = tasks.filter(task => task.completed);

    if (startIndex < 0 || endIndex < 0 || startIndex >= activeTasks.length || endIndex >= activeTasks.length) {
      return;
    }

    const [movedTask] = activeTasks.splice(startIndex, 1);
    if (!movedTask) return;
    activeTasks.splice(endIndex, 0, movedTask);

    setTasks([...activeTasks, ...completedTasks]);
  };

  return (
    <TasksContext.Provider value={{
      tasks,
      isLoading,
      addTask,
      updateTask,
      toggleTask,
      deleteTask,
      clearCompleted,
      restoreTasks,
      reorderTasks,
    }}>
      {children}
    </TasksContext.Provider>
  );
};

export const useTasks = () => {
  const context = useContext(TasksContext);
  if (context === undefined) {
    throw new Error('useTasks must be used within a TasksProvider');
  }
  return context;
};
