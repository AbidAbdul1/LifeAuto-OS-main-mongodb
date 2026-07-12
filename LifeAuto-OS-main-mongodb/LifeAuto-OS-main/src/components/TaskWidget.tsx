import React, { useState } from "react";
import { CheckSquare, Trash2, Plus, Calendar, AlertTriangle, ArrowUpRight, Folder } from "lucide-react";
import { Task } from "../types.js";

interface TaskWidgetProps {
  tasks: Task[];
  onAddTask: (title: string, priority: "low" | "medium" | "high", category: string, dueDate?: string) => void;
  onToggleTask: (id: string, completed: boolean) => void;
  onDeleteTask: (id: string) => void;
}

export default function TaskWidget({ tasks, onAddTask, onToggleTask, onDeleteTask }: TaskWidgetProps) {
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<"low" | "medium" | "high">("medium");
  const [category, setCategory] = useState("Work");
  const [dueDate, setDueDate] = useState("");
  const [filter, setFilter] = useState<"all" | "active" | "completed">("all");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddTask(title, priority, category, dueDate || undefined);
    setTitle("");
    setDueDate("");
  };

  const filteredTasks = tasks.filter((t) => {
    if (filter === "active") return !t.completed;
    if (filter === "completed") return t.completed;
    return true;
  });

  const getPriorityColor = (p: string) => {
    switch (p) {
      case "high":
        return "text-rose-400 bg-rose-500/10 border-rose-500/20";
      case "medium":
        return "text-amber-400 bg-amber-500/10 border-amber-500/20";
      default:
        return "text-cyan-400 bg-cyan-500/10 border-cyan-500/20";
    }
  };

  return (
    <div className="frosted-glass-panel rounded-3xl p-6 text-slate-100">
      <div className="flex items-center justify-between border-b border-white/5 pb-4 mb-5">
        <div>
          <h2 className="text-lg font-bold flex items-center gap-2.5">
            <CheckSquare className="h-5 w-5 text-[#00C2A8]" />
            <span>Task Manager</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            {tasks.filter((t) => !t.completed).length} active tasks left
          </p>
        </div>

        {/* Filter Toggle tabs */}
        <div className="flex bg-white/5 p-1 border border-white/5 rounded-xl">
          {(["all", "active", "completed"] as const).map((mode) => (
            <button
              key={mode}
              onClick={() => setFilter(mode)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all duration-300 ${
                filter === mode
                  ? "bg-[#1F3A5F]/25 text-[#00C2A8] border border-[#00C2A8]/20"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      {/* Quick Task Creation Form */}
      <form onSubmit={handleSubmit} className="mb-6 frosted-glass-card p-4 rounded-2xl">
        <p className="text-xs font-bold text-slate-300 mb-3 tracking-wider uppercase font-mono">Create Quantum Task</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
          <input
            type="text"
            placeholder="What needs automation?"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full frosted-glass-input rounded-xl px-4 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none transition-all"
          />
          <div className="grid grid-cols-2 gap-2">
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as any)}
              className="frosted-glass-input rounded-xl px-3 py-2.5 text-sm text-slate-200 focus:outline-none transition-all"
            >
              <option value="low">Low Priority</option>
              <option value="medium">Medium Priority</option>
              <option value="high">High Priority</option>
            </select>
            <input
              type="text"
              placeholder="Work, Personal..."
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="frosted-glass-input rounded-xl px-3 py-2.5 text-sm text-slate-200 focus:outline-none transition-all"
            />
          </div>
        </div>

        <div className="flex items-center gap-3 justify-between">
          <div className="flex items-center gap-2 text-slate-400 bg-white/5 border border-white/5 px-3 py-1.5 rounded-xl">
            <Calendar className="h-4 w-4 text-[#00C2A8]" />
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="bg-transparent border-none text-xs text-slate-200 focus:outline-none focus:ring-0 cursor-pointer"
            />
          </div>

          <button
            type="submit"
            className="flex items-center gap-1.5 px-4.5 py-2 bg-gradient-to-r from-[#1F3A5F] to-[#00C2A8] hover:from-[#23436f] hover:to-[#10cfc0] active:scale-95 text-white text-xs font-bold rounded-xl transition-all shadow-md shadow-[#00C2A8]/15 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Task</span>
          </button>
        </div>
      </form>

      {/* Task List */}
      <div className="space-y-2 max-h-96 overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-slate-800">
        {filteredTasks.length === 0 ? (
          <div className="text-center py-12 bg-slate-950/20 border border-dashed border-slate-800 rounded-2xl">
            <AlertTriangle className="h-6 w-6 text-slate-600 mx-auto mb-2" />
            <p className="text-sm text-slate-400">No tasks in this projection</p>
          </div>
        ) : (
          filteredTasks.map((task) => (
            <div
              key={task.id}
              className={`flex items-center justify-between p-3.5 rounded-xl border transition-all duration-300 group ${
                task.completed
                  ? "bg-white/5 border-white/5 text-slate-500"
                  : "bg-white/5 border-white/5 text-slate-200 hover:bg-white/10"
              }`}
            >
              <div className="flex items-center gap-3.5 flex-1 min-w-0">
                <input
                  type="checkbox"
                  checked={task.completed}
                  onChange={() => onToggleTask(task.id, !task.completed)}
                  className="h-4.5 w-4.5 rounded border-slate-800 text-[#00C2A8] focus:ring-[#00C2A8] cursor-pointer focus:ring-offset-0 bg-slate-900"
                />
                <div className="flex-1 min-w-0">
                  <p className={`text-sm font-semibold truncate ${task.completed ? "line-through text-slate-500" : "text-slate-200"}`}>
                    {task.title}
                  </p>
                  <div className="flex items-center gap-3 mt-1 flex-wrap">
                    <span className="flex items-center gap-1 text-[10px] font-mono text-slate-400">
                      <Folder className="h-2.5 w-2.5" />
                      {task.category}
                    </span>
                    {task.dueDate && (
                      <span className="flex items-center gap-1 text-[10px] font-mono text-slate-400">
                        <Calendar className="h-2.5 w-2.5 text-indigo-400" />
                        {task.dueDate}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2.5 flex-shrink-0">
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full border tracking-wide uppercase ${getPriorityColor(
                    task.priority
                  )}`}
                >
                  {task.priority}
                </span>

                <button
                  onClick={() => onDeleteTask(task.id)}
                  className="p-1.5 text-slate-500 hover:text-rose-400 rounded-lg hover:bg-rose-500/5 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-all duration-300 cursor-pointer"
                  title="Trash Task"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
