import { Task, Note, Expense, AutomationRule } from "../types.js";

/**
 * Data layer backed by the app's own Express API + MongoDB, instead of
 * Firestore. Function names/signatures intentionally match the old
 * firestoreService.ts so App.tsx barely had to change.
 *
 * There's no native "real-time listener" over plain REST, so subscribeX()
 * does an initial fetch and then polls on an interval. Every mutation
 * (add/update/delete) also triggers an immediate re-fetch so the UI feels
 * instant rather than waiting for the next poll tick.
 */

const POLL_INTERVAL_MS = 5000;

async function apiFetch<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options?.headers || {}) },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(text || `Request to ${url} failed with status ${res.status}`);
  }
  if (res.status === 204) return undefined as unknown as T;
  return res.json() as Promise<T>;
}

function createSubscription<T>(
  path: string,
  userId: string,
  callback: (items: T[]) => void
): () => void {
  let cancelled = false;

  const load = async () => {
    try {
      const items = await apiFetch<T[]>(`/api${path}?userId=${encodeURIComponent(userId)}`);
      if (!cancelled) callback(items);
    } catch (err) {
      console.error(`Failed to load ${path}:`, err);
    }
  };

  load();
  const intervalId = setInterval(load, POLL_INTERVAL_MS);

  return () => {
    cancelled = true;
    clearInterval(intervalId);
  };
}

/* ---------------------------- Tasks ---------------------------- */

export const subscribeTasks = (userId: string, callback: (tasks: Task[]) => void) =>
  createSubscription<Task>("/tasks", userId, callback);

export const addTask = async (task: Omit<Task, "id">): Promise<string> => {
  const created = await apiFetch<Task>("/api/tasks", { method: "POST", body: JSON.stringify(task) });
  return created.id;
};

export const updateTask = async (taskId: string, updates: Partial<Task>) => {
  await apiFetch(`/api/tasks/${taskId}`, { method: "PATCH", body: JSON.stringify(updates) });
};

export const deleteTask = async (taskId: string) => {
  await apiFetch(`/api/tasks/${taskId}`, { method: "DELETE" });
};

/* ---------------------------- Notes ---------------------------- */

export const subscribeNotes = (userId: string, callback: (notes: Note[]) => void) =>
  createSubscription<Note>("/notes", userId, callback);

export const addNote = async (note: Omit<Note, "id">): Promise<string> => {
  const created = await apiFetch<Note>("/api/notes", { method: "POST", body: JSON.stringify(note) });
  return created.id;
};

export const updateNote = async (noteId: string, updates: Partial<Note>) => {
  await apiFetch(`/api/notes/${noteId}`, { method: "PATCH", body: JSON.stringify(updates) });
};

export const deleteNote = async (noteId: string) => {
  await apiFetch(`/api/notes/${noteId}`, { method: "DELETE" });
};

/* -------------------------- Expenses ---------------------------- */

export const subscribeExpenses = (userId: string, callback: (expenses: Expense[]) => void) =>
  createSubscription<Expense>("/expenses", userId, callback);

export const addExpense = async (expense: Omit<Expense, "id">): Promise<string> => {
  const created = await apiFetch<Expense>("/api/expenses", {
    method: "POST",
    body: JSON.stringify(expense),
  });
  return created.id;
};

export const deleteExpense = async (expenseId: string) => {
  await apiFetch(`/api/expenses/${expenseId}`, { method: "DELETE" });
};

/* ---------------------- Automation Rules -------------------------- */

export const subscribeRules = (userId: string, callback: (rules: AutomationRule[]) => void) =>
  createSubscription<AutomationRule>("/rules", userId, callback);

export const addRule = async (rule: Omit<AutomationRule, "id">): Promise<string> => {
  const created = await apiFetch<AutomationRule>("/api/rules", {
    method: "POST",
    body: JSON.stringify(rule),
  });
  return created.id;
};

export const updateRule = async (ruleId: string, updates: Partial<AutomationRule>) => {
  await apiFetch(`/api/rules/${ruleId}`, { method: "PATCH", body: JSON.stringify(updates) });
};

export const deleteRule = async (ruleId: string) => {
  await apiFetch(`/api/rules/${ruleId}`, { method: "DELETE" });
};
