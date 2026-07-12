export interface Task {
  id: string;
  userId: string;
  title: string;
  description?: string;
  completed: boolean;
  priority: "low" | "medium" | "high";
  dueDate?: string;
  category: string;
  createdAt: string;
}

export interface Note {
  id: string;
  userId: string;
  title: string;
  content: string;
  summary?: string;
  tags?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Expense {
  id: string;
  userId: string;
  description: string;
  amount: number;
  type: "income" | "expense";
  category: string;
  date: string; // YYYY-MM-DD
  createdAt: string;
}

export interface AutomationRule {
  id: string;
  userId: string;
  triggerEvent: "new_email_from_boss" | "new_calendar_event" | "expense_exceeded_budget" | "low_priority_tasks_overflow";
  actionType: "create_task" | "send_alert" | "summarize_notes";
  actionParams: {
    bossEmail?: string;
    budgetLimit?: number;
    taskTitle?: string;
    alertMessage?: string;
  };
  isActive: boolean;
  createdAt: string;
}

export interface Email {
  id: string;
  snippet: string;
  subject: string;
  from: string;
  date: string;
  summary?: string;
  replies?: string[];
  threadId?: string;
  messageId?: string;
  body?: string;

  // Gmail metadata for UI hierarchy
  labelIds?: string[];
  isUnread?: boolean;
  isPromotional?: boolean;
  isLowPriority?: boolean;
}


export interface CalendarEvent {
  id: string;
  summary: string;
  description?: string;
  start: {
    dateTime?: string;
    date?: string;
  };
  end: {
    dateTime?: string;
    date?: string;
  };
}

export interface ChatMessage {
  id: string;
  sender: "user" | "assistant";
  text: string;
  timestamp: string;
  actions?: {
    type: "create_task" | "create_event" | "create_expense" | "create_note";
    params: any;
  }[];
}
