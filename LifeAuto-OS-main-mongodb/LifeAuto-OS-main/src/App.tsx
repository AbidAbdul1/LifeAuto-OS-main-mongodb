import { useState, useEffect } from "react";
import { User as FirebaseUser } from "firebase/auth";
import {
  Sparkles,
  ShieldCheck,
  Zap,
  Globe,
  BellRing,
  Cpu,
  Mail,
  Calendar,
  Layers,
  ArrowRight,
  TrendingUp,
  LineChart,
} from "lucide-react";
import {
  initAuth,
  googleSignIn,
  getAccessToken,
  logoutUser,
} from "./lib/firebase.js";
import {
  subscribeTasks,
  addTask,
  updateTask,
  deleteTask,
  subscribeNotes,
  addNote,
  updateNote,
  deleteNote,
  subscribeExpenses,
  addExpense,
  deleteExpense,
  subscribeRules,
  addRule,
  updateRule,
  deleteRule,
} from "./lib/dbService.js";
import { Task, Note, Expense, AutomationRule, Email, CalendarEvent } from "./types.js";

import Sidebar from "./components/Sidebar.js";
import DailySummaryWidget from "./components/DailySummaryWidget.js";
import ChatWidget from "./components/ChatWidget.js";
import TaskWidget from "./components/TaskWidget.js";
import EmailWidget from "./components/EmailWidget.js";
import CalendarWidget from "./components/CalendarWidget.js";
import ExpenseWidget from "./components/ExpenseWidget.js";
import NotesWidget from "./components/NotesWidget.js";
import AutomationWidget from "./components/AutomationWidget.js";

export default function App() {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("overview");

  // Local state for synchronized database data
  const [tasks, setTasks] = useState<Task[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [rules, setRules] = useState<AutomationRule[]>([]);

  // Workspace integration states
  const [emails, setEmails] = useState<Email[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [emailsLoading, setEmailsLoading] = useState(false);
  const [eventsLoading, setEventsLoading] = useState(false);

  // Status Alerts logs
  const [alerts, setAlerts] = useState<string[]>([]);

  // Init Auth on load
  useEffect(() => {
    const unsubscribe = initAuth(
      async (firebaseUser, accessToken) => {
        setUser(firebaseUser);
        setToken(accessToken);
        setNeedsAuth(!firebaseUser);
        setLoading(false);
      },
      () => {
        setUser(null);
        setToken(null);
        setNeedsAuth(true);
        setLoading(false);
      }
    );
    return () => unsubscribe();
  }, []);

  // Real-time Firestore subscriptions for active authenticated user
  useEffect(() => {
    if (!user) {
      setTasks([]);
      setNotes([]);
      setExpenses([]);
      setRules([]);
      return;
    }

    const unsubTasks = subscribeTasks(user.uid, setTasks);
    const unsubNotes = subscribeNotes(user.uid, setNotes);
    const unsubExpenses = subscribeExpenses(user.uid, setExpenses);
    const unsubRules = subscribeRules(user.uid, setRules);

    return () => {
      unsubTasks();
      unsubNotes();
      unsubExpenses();
      unsubRules();
    };
  }, [user]);

  // Sync workspace data automatically once token is available
  useEffect(() => {
    if (token) {
      fetchGmailInbox();
      fetchCalendarEvents();
    }
  }, [token]);

  // Auth Handlers
  const handleLogin = async () => {
    setLoading(true);
    try {
      const result = await googleSignIn();
      if (result) {
        setUser(result.user);
        setToken(result.accessToken);
        setNeedsAuth(false);
      }
    } catch (err: any) {
      console.error("Login failed:", err);
      const code = err?.code ? ` (${err.code})` : "";
      alert(
        `Sign in failed${code}. Make sure you accepted the requested scopes, and that ` +
        `this domain + Gmail/Calendar APIs are enabled for the Firebase project. ` +
        `Details: ${err?.message || "Unknown error"}`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await logoutUser();
    setUser(null);
    setToken(null);
    setNeedsAuth(true);
  };

  const handleAuthTokenExpired = () => {
    alert("Your Google Workspace access session has expired. Please log in again to restore access.");
    handleLogout();
  };

  // Google Workspace API - Gmail Proxy
  const fetchGmailInbox = async (searchQuery?: string) => {
    if (!token) return;
    setEmailsLoading(true);
    try {
      let url = "/api/gmail/emails";
      if (searchQuery) {
        url += `?search=${encodeURIComponent(searchQuery)}`;
      }
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        handleAuthTokenExpired();
        return;
      }
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Could not sync Gmail.");
      }
      const data = await res.json();
      const fetchedEmails = (data.emails || []).slice(0, 15);
      setEmails(fetchedEmails);

      // Trigger Automation evaluations on email load!
      if (fetchedEmails.length > 0) {
        fetchedEmails.forEach((email: Email) => {
          evaluateWorkflow("new_email_from_boss", email);
        });
      }
    } catch (err: any) {
      console.error(err);
      addSystemAlert(`Gmail Error: ${err.message}`);
    } finally {
      setEmailsLoading(false);
    }
  };

  const handleReplyEmail = async (
    to: string,
    subject: string,
    body: string,
    threadId?: string,
    messageId?: string
  ) => {
    if (!token) throw new Error("No active credentials.");
    const res = await fetch("/api/gmail/send", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ to, subject, body, threadId, messageId }),
    });
    if (res.status === 401) {
      handleAuthTokenExpired();
      throw new Error("Google Workspace session expired.");
    }
    if (!res.ok) {
      const errTxt = await res.text();
      throw new Error(errTxt || "Failed to send email");
    }
  };

  // Google Workspace API - Calendar Proxy
  const fetchCalendarEvents = async () => {
    if (!token) return;
    setEventsLoading(true);
    try {
      const res = await fetch("/api/calendar/events", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        handleAuthTokenExpired();
        return;
      }
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Could not sync calendar.");
      }
      const data = await res.json();
      setEvents(data.events || []);
    } catch (err: any) {
      console.error(err);
      addSystemAlert(`Calendar Error: ${err.message}`);
    } finally {
      setEventsLoading(false);
    }
  };

  const handleScheduleEvent = async (
    summary: string,
    description: string,
    start: string,
    end: string
  ) => {
    if (!token) throw new Error("No active credentials.");
    const res = await fetch("/api/calendar/events", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ summary, description, start, end }),
    });
    if (res.status === 401) {
      handleAuthTokenExpired();
      throw new Error("Google Workspace session expired.");
    }
    if (!res.ok) {
      const errTxt = await res.text();
      throw new Error(errTxt || "Failed to schedule event");
    }
    // Refresh events schedule
    fetchCalendarEvents();
  };

  // Database actions wrapped with automation evaluation triggers!
  const handleAddTask = async (
    title: string,
    priority: "low" | "medium" | "high",
    category: string,
    dueDate?: string
  ) => {
    if (!user) return;
    await addTask({
      userId: user.uid,
      title,
      completed: false,
      priority,
      category,
      dueDate,
      createdAt: new Date().toISOString(),
    });
  };

  const handleToggleTask = async (id: string, completed: boolean) => {
    await updateTask(id, { completed });
  };

  const handleDeleteTask = async (id: string) => {
    await deleteTask(id);
  };

  const handleAddNote = async (title: string, content: string) => {
    if (!user) return;
    await addNote({
      userId: user.uid,
      title,
      content,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  };

  const handleUpdateNote = async (id: string, updates: Partial<Note>) => {
    await updateNote(id, { ...updates, updatedAt: new Date().toISOString() });
  };

  const handleDeleteNote = async (id: string) => {
    await deleteNote(id);
  };

  const handleAddExpense = async (
    description: string,
    amount: number,
    type: "income" | "expense",
    category: string,
    date: string
  ) => {
    if (!user) return;
    const newExpense = {
      userId: user.uid,
      description,
      amount,
      type,
      category,
      date,
      createdAt: new Date().toISOString(),
    };
    await addExpense(newExpense);

    // Trigger budget rule evaluation
    if (type === "expense") {
      evaluateWorkflow("expense_exceeded_budget", { amount, description });
    }
  };

  const handleDeleteExpense = async (id: string) => {
    await deleteExpense(id);
  };

  const handleAddRule = async (ruleData: any) => {
    if (!user) return;
    await addRule({
      userId: user.uid,
      ...ruleData,
      createdAt: new Date().toISOString(),
    });
  };

  const handleToggleRule = async (id: string, isActive: boolean) => {
    await updateRule(id, { isActive });
  };

  const handleDeleteRule = async (id: string) => {
    await deleteRule(id);
  };

  // AUTOMATION WORKFLOW INTERPRETER
  // Runs condition checks through backend and automatically performs actions!
  const evaluateWorkflow = async (event: string, eventData: any) => {
    if (rules.length === 0) return;

    try {
      const res = await fetch("/api/automation/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event,
          eventData,
          rules: rules,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        const actions = data.triggeredActions || [];
        actions.forEach((act: any) => {
          if (act.actionType === "create_task") {
            handleAddTask(act.actionParams.taskTitle, "high", "Auto Rule");
            addSystemAlert(`Rule Triggered: Auto task created - "${act.actionParams.taskTitle}"`);
          } else if (act.actionType === "send_alert") {
            addSystemAlert(`Rule Triggered: ${act.actionParams.alertMessage}`);
          }
        });
      }
    } catch (err) {
      console.error("Workflow evaluation error:", err);
    }
  };

  const addSystemAlert = (msg: string) => {
    setAlerts((prev) => [msg, ...prev].slice(0, 5));
  };

  // Rendering Loading overlay
  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-slate-100 gap-3">
        <div className="h-10 w-10 rounded-full border-4 border-blue-500/20 border-t-blue-500 animate-spin" />
        <p className="text-xs font-mono text-blue-500 uppercase tracking-widest animate-pulse">Initializing Life OS Kernel...</p>
      </div>
    );
  }

  // Sign In Portal View
  if (needsAuth || !user) {
    return (
      <main className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-6 relative overflow-hidden">
        {/* Background futuristic vector glow */}
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-blue-500/15 rounded-full filter blur-[120px] pointer-events-none" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-blue-600/15 rounded-full filter blur-[120px] pointer-events-none" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-blue-500/10 rounded-full filter blur-[160px] pointer-events-none" />

        <div className="max-w-xl w-full text-center space-y-8 relative z-10 frosted-glass-panel p-8 sm:p-12 rounded-3xl">
          <div className="space-y-4">
            <div className="inline-flex bg-white/5 border border-white/10 p-3 rounded-2xl shadow-xl shadow-blue-500/5 mb-3">
              <Zap className="h-10 w-10 text-blue-500 animate-pulse" />
            </div>
            <h1 className="text-4xl font-extrabold tracking-tight bg-gradient-to-r from-white via-blue-400 to-slate-100 bg-clip-text text-transparent sm:text-5xl">
              Life Automation OS
            </h1>
            <p className="text-base text-slate-400 max-w-md mx-auto leading-relaxed">
              An intelligent, full-stack, bento-style productivity platform integrating email, calendar, budget tracking, and notes into one cohesive workspace.
            </p>
          </div>

          {/* Core App Features Display */}
          <div className="grid grid-cols-2 gap-4 text-left max-w-lg mx-auto">
            <div className="p-4 frosted-glass-card rounded-2xl space-y-1">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-blue-500" />
                <span className="text-xs font-bold uppercase tracking-wider font-mono text-white">Gemini AI Engine</span>
              </div>
              <p className="text-[11px] text-slate-400 leading-normal">Smart briefs, text-to-speech voice chat commands, and quick replies.</p>
            </div>
            <div className="p-4 frosted-glass-card rounded-2xl space-y-1">
              <div className="flex items-center gap-2">
                <Cpu className="h-4 w-4 text-blue-500" />
                <span className="text-xs font-bold uppercase tracking-wider font-mono text-white">Automation rules</span>
              </div>
              <p className="text-[11px] text-slate-400 leading-normal">Configure rule links. If boss emails or limits exceed, auto-trigger tasks.</p>
            </div>
          </div>

          {/* Custom styled Google Sign-In button */}
          <div className="pt-2">
            <button
              onClick={handleLogin}
              className="inline-flex items-center justify-center gap-3.5 bg-blue-500/80 hover:bg-blue-500 border border-white/10 text-white font-medium px-8 py-3.5 rounded-2xl text-sm transition-all duration-300 shadow-xl cursor-pointer hover:shadow-blue-500/10 active:scale-95"
            >
              <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" className="h-5 w-5">
                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
              </svg>
              <span>Initialize Dashboard OS</span>
            </button>
            <div className="flex items-center justify-center gap-1.5 text-[10px] text-slate-400 font-mono tracking-wider uppercase mt-4">
              <ShieldCheck className="h-3.5 w-3.5 text-blue-500" />
              <span>Secure workspace sandbox authorization</span>
            </div>
          </div>
        </div>
      </main>
    );
  }

  // Render Dashboard Interface
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans flex">
      {/* Background Glows */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1200px] h-[600px] bg-gradient-to-br from-blue-500/5 to-blue-600/10 rounded-full filter blur-[150px] pointer-events-none opacity-50" />
      <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-blue-500/10 rounded-full filter blur-[120px] pointer-events-none" />
      
      {/* Sidebar Navigation */}
      <Sidebar
        user={user}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onLogout={handleLogout}
      />

      {/* Main Panel Content Workspace */}
      <main className="ml-80 p-8 min-h-screen relative z-10 overflow-y-auto" style={{width: 'calc(100% - 20rem)'}}>
        <div className="max-w-7xl mx-auto space-y-6">
          {/* Top Panel Alert Bar */}
          {alerts.length > 0 && (
            <div className="frosted-glass-panel border-l-4 border-blue-500 text-xs px-4.5 py-3 rounded-r-2xl flex items-center justify-between gap-3 shadow-md animate-bounce">
              <div className="flex items-center gap-2">
                <BellRing className="h-4 w-4 text-blue-500 animate-pulse" />
                <span className="font-semibold text-slate-400">{alerts[0]}</span>
              </div>
              <button
                onClick={() => setAlerts([])}
                className="text-slate-400 hover:text-slate-100 text-[10px] font-mono tracking-wider uppercase"
              >
                Dismiss Logs
              </button>
            </div>
          )}

          {/* RENDER VIEW ACCORDING TO SELECTED TAB */}
          {activeTab === "overview" && (
            <div className="space-y-6">
              {/* Top Banner metrics overview */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 frosted-glass-panel p-6 rounded-3xl relative overflow-hidden shadow-xl">
                <div>
                  <h1 className="text-xl font-black text-white">System Executive Dashboard</h1>
                  <p className="text-xs text-slate-400 mt-1">
                    Connecting Gmail, Calendar schedule, transactions, and notes into AI intelligence
                  </p>
                </div>
                <div className="flex items-center gap-6 text-center">
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold tracking-wider uppercase font-mono">Tasks</span>
                    <p className="text-lg font-black text-blue-500">{tasks.filter((t) => !t.completed).length}</p>
                  </div>
                  <div className="h-8 border-l border-slate-700" />
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold tracking-wider uppercase font-mono">Agendas</span>
                    <p className="text-lg font-black text-blue-500">{events.length}</p>
                  </div>
                  <div className="h-8 border-l border-slate-700" />
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold tracking-wider uppercase font-mono">Mails</span>
                    <p className="text-lg font-black text-blue-500">{emails.length}</p>
                  </div>
                </div>
              </div>

              {/* Grid: Daily summary & Live Butler */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-7">
                  <DailySummaryWidget
                    tasks={tasks}
                    events={events}
                    emails={emails}
                    expenses={expenses}
                    onTriggerTask={handleAddTask}
                  />
                </div>
                <div className="lg:col-span-5">
                  <ChatWidget
                    tasks={tasks}
                    events={events}
                    emails={emails}
                    expenses={expenses}
                    notes={notes}
                    onAddTask={handleAddTask}
                    onScheduleEvent={handleScheduleEvent}
                    onAddExpense={handleAddExpense}
                    onAddNote={handleAddNote}
                  />
                </div>
              </div>
            </div>
          )}

          {activeTab === "emails" && (
            <EmailWidget
              emails={emails}
              loading={emailsLoading}
              onRefresh={fetchGmailInbox}
              onReplyEmail={handleReplyEmail}
            />
          )}

          {activeTab === "calendar" && (
            <CalendarWidget
              events={events}
              loading={eventsLoading}
              onRefresh={fetchCalendarEvents}
              onScheduleEvent={handleScheduleEvent}
            />
          )}

          {activeTab === "tasks" && (
            <TaskWidget
              tasks={tasks}
              onAddTask={handleAddTask}
              onToggleTask={handleToggleTask}
              onDeleteTask={handleDeleteTask}
            />
          )}

          {activeTab === "expenses" && (
            <ExpenseWidget
              expenses={expenses}
              onAddExpense={handleAddExpense}
              onDeleteExpense={handleDeleteExpense}
            />
          )}

          {activeTab === "notes" && (
            <NotesWidget
              notes={notes}
              onAddNote={handleAddNote}
              onUpdateNote={handleUpdateNote}
              onDeleteNote={handleDeleteNote}
            />
          )}

          {activeTab === "automation" && (
            <AutomationWidget
              rules={rules}
              onAddRule={handleAddRule}
              onToggleRule={handleToggleRule}
              onDeleteRule={handleDeleteRule}
            />
          )}
        </div>
      </main>
    </div>
  );
}