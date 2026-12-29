import { describe, it, expect, vi } from "vitest";
import { renderHook, act } from "@testing-library/react";
import {
  TasksProvider,
  useTasks,
  type RemovedTask,
} from "../../hooks/use-tasks";
import type { ReactNode } from "react";

const wrapper = ({ children }: { children: ReactNode }) => (
  <TasksProvider>{children}</TasksProvider>
);

function renderTasksHook() {
  return renderHook(() => useTasks(), { wrapper });
}

describe("useTasks", () => {
  describe("addTask", () => {
    it("adds a task with correct defaults", () => {
      const { result } = renderTasksHook();

      act(() => {
        result.current.addTask("Write tests");
      });

      expect(result.current.tasks).toHaveLength(1);
      expect(result.current.tasks[0]!.description).toBe("Write tests");
      expect(result.current.tasks[0]!.completed).toBe(false);
      expect(result.current.tasks[0]!.id).toMatch(/^task_/);
      expect(result.current.tasks[0]!.createdAt).toBeInstanceOf(Date);
    });

    it("trims whitespace from description", () => {
      const { result } = renderTasksHook();

      act(() => {
        result.current.addTask("  padded task  ");
      });

      expect(result.current.tasks[0]!.description).toBe("padded task");
    });

    it("adds multiple tasks with unique IDs", () => {
      const { result } = renderTasksHook();

      act(() => {
        result.current.addTask("Task 1");
      });
      act(() => {
        result.current.addTask("Task 2");
      });

      expect(result.current.tasks).toHaveLength(2);
      expect(result.current.tasks[0]!.id).not.toBe(result.current.tasks[1]!.id);
    });
  });

  describe("updateTask", () => {
    it("updates the description of an existing task", () => {
      const { result } = renderTasksHook();

      act(() => {
        result.current.addTask("Original");
      });
      const id = result.current.tasks[0]!.id;

      act(() => {
        result.current.updateTask(id, "Updated");
      });

      expect(result.current.tasks[0]!.description).toBe("Updated");
    });

    it("trims whitespace from updated description", () => {
      const { result } = renderTasksHook();

      act(() => {
        result.current.addTask("Original");
      });
      const id = result.current.tasks[0]!.id;

      act(() => {
        result.current.updateTask(id, "  trimmed  ");
      });

      expect(result.current.tasks[0]!.description).toBe("trimmed");
    });

    it("does not modify other tasks", () => {
      const { result } = renderTasksHook();

      act(() => {
        result.current.addTask("Task A");
      });
      act(() => {
        result.current.addTask("Task B");
      });
      const id = result.current.tasks[0]!.id;

      act(() => {
        result.current.updateTask(id, "Task A Updated");
      });

      expect(result.current.tasks[1]!.description).toBe("Task B");
    });

    it("does not crash when ID does not exist", () => {
      const { result } = renderTasksHook();

      act(() => {
        result.current.addTask("Task A");
      });

      expect(() => {
        act(() => {
          result.current.updateTask("nonexistent", "Updated");
        });
      }).not.toThrow();

      expect(result.current.tasks[0]!.description).toBe("Task A");
    });
  });

  describe("toggleTask", () => {
    it("toggles an incomplete task to completed", () => {
      const { result } = renderTasksHook();

      act(() => {
        result.current.addTask("Task");
      });
      const id = result.current.tasks[0]!.id;

      act(() => {
        result.current.toggleTask(id);
      });

      expect(result.current.tasks[0]!.completed).toBe(true);
    });

    it("toggles a completed task back to incomplete", () => {
      const { result } = renderTasksHook();

      act(() => {
        result.current.addTask("Task");
      });
      const id = result.current.tasks[0]!.id;

      act(() => {
        result.current.toggleTask(id);
      });
      act(() => {
        result.current.toggleTask(id);
      });

      expect(result.current.tasks[0]!.completed).toBe(false);
    });

  });

  describe("deleteTask", () => {
    it("removes the task from the list", () => {
      const { result } = renderTasksHook();

      act(() => {
        result.current.addTask("Task");
      });
      const id = result.current.tasks[0]!.id;

      act(() => {
        result.current.deleteTask(id);
      });

      expect(result.current.tasks).toHaveLength(0);
    });

  });

  describe("reorderTasks", () => {
    it("moves a task from one position to another among active tasks", () => {
      const { result } = renderTasksHook();

      act(() => {
        result.current.addTask("A");
      });
      act(() => {
        result.current.addTask("B");
      });
      act(() => {
        result.current.addTask("C");
      });

      act(() => {
        result.current.reorderTasks(0, 2);
      });

      const descriptions = result.current.tasks.map((t) => t.description);
      expect(descriptions).toEqual(["B", "C", "A"]);
    });

    it("keeps completed tasks separate from active tasks", () => {
      const { result } = renderTasksHook();

      act(() => {
        result.current.addTask("A");
      });
      act(() => {
        result.current.addTask("B");
      });
      act(() => {
        result.current.addTask("C (done)");
      });

      const doneId = result.current.tasks[2]!.id;
      act(() => {
        result.current.toggleTask(doneId);
      });

      // Reorder active tasks (A, B)
      act(() => {
        result.current.reorderTasks(0, 1);
      });

      const active = result.current.tasks.filter((t) => !t.completed);
      const completed = result.current.tasks.filter((t) => t.completed);

      expect(active.map((t) => t.description)).toEqual(["B", "A"]);
      expect(completed.map((t) => t.description)).toEqual(["C (done)"]);
    });

    it("no-ops when indices are out of bounds", () => {
      const { result } = renderTasksHook();

      act(() => {
        result.current.addTask("A");
      });
      act(() => {
        result.current.addTask("B");
      });

      act(() => {
        result.current.reorderTasks(0, 5);
      });

      expect(result.current.tasks.map((t) => t.description)).toEqual([
        "A",
        "B",
      ]);
    });

    it("no-ops when startIndex is negative", () => {
      const { result } = renderTasksHook();

      act(() => {
        result.current.addTask("A");
      });

      act(() => {
        result.current.reorderTasks(-1, 0);
      });

      expect(result.current.tasks[0]!.description).toBe("A");
    });
  });

  describe("clearCompleted", () => {
    it("removes all completed tasks", () => {
      const { result } = renderTasksHook();

      act(() => {
        result.current.addTask("A");
      });
      act(() => {
        result.current.addTask("B");
      });
      act(() => {
        result.current.addTask("C");
      });

      const idA = result.current.tasks[0]!.id;
      const idC = result.current.tasks[2]!.id;

      act(() => {
        result.current.toggleTask(idA);
      });
      act(() => {
        result.current.toggleTask(idC);
      });
      act(() => {
        result.current.clearCompleted();
      });

      expect(result.current.tasks).toHaveLength(1);
      expect(result.current.tasks[0]!.description).toBe("B");
    });

    it("keeps all incomplete tasks", () => {
      const { result } = renderTasksHook();

      act(() => {
        result.current.addTask("A");
      });
      act(() => {
        result.current.addTask("B");
      });

      act(() => {
        result.current.clearCompleted();
      });

      expect(result.current.tasks).toHaveLength(2);
    });

    it("no-ops when there are no completed tasks", () => {
      const { result } = renderTasksHook();

      act(() => {
        result.current.addTask("A");
      });

      act(() => {
        result.current.clearCompleted();
      });

      expect(result.current.tasks).toHaveLength(1);
    });
  });

  describe("restoreTasks", () => {
    const addAll = (
      result: ReturnType<typeof renderTasksHook>["result"],
      descriptions: string[],
    ) => {
      for (const description of descriptions) {
        act(() => result.current.addTask(description));
      }
    };
    const descriptionsOf = (
      result: ReturnType<typeof renderTasksHook>["result"],
    ) => result.current.tasks.map((task) => task.description);

    it("puts a deleted task back in its old place", () => {
      const { result } = renderTasksHook();
      addAll(result, ["A", "B", "C"]);

      let removed: RemovedTask[] = [];
      act(() => {
        removed = result.current.deleteTask(result.current.tasks[1]!.id);
      });
      expect(descriptionsOf(result)).toEqual(["A", "C"]);

      act(() => result.current.restoreTasks(removed));
      expect(descriptionsOf(result)).toEqual(["A", "B", "C"]);
    });

    it("puts all cleared tasks back, and keeps a task that was added later", () => {
      const { result } = renderTasksHook();
      addAll(result, ["A", "B", "C"]);
      act(() => result.current.toggleTask(result.current.tasks[0]!.id));
      act(() => result.current.toggleTask(result.current.tasks[2]!.id));

      let removed: RemovedTask[] = [];
      act(() => {
        removed = result.current.clearCompleted();
      });
      addAll(result, ["D"]);
      act(() => result.current.restoreTasks(removed));

      expect(descriptionsOf(result)).toEqual(["A", "B", "C", "D"]);
      expect(result.current.tasks.map((task) => task.completed)).toEqual([
        true,
        false,
        true,
        false,
      ]);
    });
  });

  describe("localStorage persistence", () => {
    it("saves tasks to localStorage on state change", () => {
      const { result } = renderTasksHook();

      act(() => {
        result.current.addTask("Saved task");
      });

      // eslint-disable-next-line @typescript-eslint/unbound-method -- the assertion reads the mock and does not call it.
      expect(localStorage.setItem).toHaveBeenCalledWith(
        "keepfocus-tasks",
        expect.stringContaining("Saved task"),
      );
    });

    it("loads tasks that an older version saved, with fields that are gone now", () => {
      const dateStr = "2024-01-15T10:30:00.000Z";
      const savedTasks = [
        {
          id: "task_1",
          description: "Loaded task",
          completed: false,
          createdAt: dateStr,
          pomodoros: 2,
        },
      ];

      (localStorage.getItem as ReturnType<typeof vi.fn>).mockImplementation(
        (key: string) => {
          if (key === "keepfocus-tasks") return JSON.stringify(savedTasks);
          return null;
        },
      );

      const { result } = renderTasksHook();

      expect(result.current.tasks).toHaveLength(1);
      expect(result.current.tasks[0]!.description).toBe("Loaded task");
      expect(result.current.tasks[0]!.createdAt).toBeInstanceOf(Date);
    });

    it("handles corrupted localStorage gracefully", () => {
      (localStorage.getItem as ReturnType<typeof vi.fn>).mockImplementation(
        (key: string) => {
          if (key === "keepfocus-tasks") return "not valid json{{{";
          return null;
        },
      );

      const { result } = renderTasksHook();

      expect(result.current.tasks).toEqual([]);
    });
  });

  describe("context error", () => {
    it("throws when used outside TasksProvider", () => {
      // Suppress console.error for this test
      const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

      expect(() => {
        renderHook(() => useTasks());
      }).toThrow("useTasks must be used within a TasksProvider");

      consoleSpy.mockRestore();
    });
  });

  it("takes over the tasks of another tab, so that no tab overwrites them", () => {
    const { result } = renderTasksHook();
    const other = { id: "task_other", description: "Other tab", completed: false, createdAt: "2026-01-01T10:00:00.000Z" };

    act(() => {
      localStorage.setItem("keepfocus-tasks", JSON.stringify([other]));
      window.dispatchEvent(new StorageEvent("storage", { key: "keepfocus-tasks" }));
    });
    act(() => result.current.addTask("This tab"));

    const saved = JSON.parse(localStorage.getItem("keepfocus-tasks")!) as { description: string }[];
    expect(saved.map((task) => task.description)).toEqual(["Other tab", "This tab"]);
  });
});
