import React, { useState, useRef, useEffect } from "react";
import { Sparkles, Send, Mic, MicOff, RefreshCw, Sparkle, User, ArrowRight, Check, X, ClipboardCheck, CalendarRange, Landmark } from "lucide-react";
import { ChatMessage, Task, CalendarEvent, Expense, Note } from "../types.js";

// Web Speech API interface definitions for TypeScript compiler
interface IWindow extends Window {
  webkitSpeechRecognition: any;
  SpeechRecognition: any;
}

interface ChatWidgetProps {
  tasks: Task[];
  events: CalendarEvent[];
  emails: any[];
  expenses: Expense[];
  notes: Note[];
  onAddTask: (title: string, priority: "low" | "medium" | "high", category: string) => void;
  onScheduleEvent: (summary: string, description: string, start: string, end: string) => Promise<void>;
  onAddExpense: (description: string, amount: number, type: "income" | "expense", category: string, date: string) => void;
  onAddNote: (title: string, content: string) => void;
}

export default function ChatWidget({
  tasks,
  events,
  emails,
  expenses,
  notes,
  onAddTask,
  onScheduleEvent,
  onAddExpense,
  onAddNote,
}: ChatWidgetProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      sender: "assistant",
      text: "Hello! I am your **Life Automation OS AI Butler**. I have real-time access to your tasks, notebook, expenses, Gmail inbox, and calendar.\n\nYou can converse with me or command me with statements like:\n- *'Schedule a sync session with tech team tomorrow at 3 PM'*\n- *'Add a high priority task to review budget plans'* \n- *'Add a quick note to call doctor tomorrow'*\n\nPress the mic button to talk to me!",
      timestamp: new Date().toISOString(),
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Web Speech API Voice Recognition setup
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    const customWindow = window as unknown as IWindow;
    const SpeechRecognition = customWindow.SpeechRecognition || customWindow.webkitSpeechRecognition;

    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = "en-US";

      recognition.onstart = () => {
        setIsRecording(true);
      };

      recognition.onend = () => {
        setIsRecording(false);
      };

      recognition.onerror = (event: any) => {
        console.error("Speech recognition error", event.error);
        setIsRecording(false);
      };

      recognition.onresult = (event: any) => {
        const speechToText = event.results[0][0].transcript;
        setInput(speechToText);
      };

      recognitionRef.current = recognition;
    }
  }, []);

  const toggleRecording = () => {
    if (!recognitionRef.current) {
      alert("Speech recognition is not supported in this browser. Please use Chrome, Edge, or Safari.");
      return;
    }

    if (isRecording) {
      recognitionRef.current.stop();
    } else {
      recognitionRef.current.start();
    }
  };

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!input.trim() || loading) return;

    const userMessage: ChatMessage = {
      id: Math.random().toString(),
      sender: "user",
      text: input,
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMessage]);
    const originalInput = input;
    setInput("");
    setLoading(true);

    try {
      // Build context of all dashboard metrics
      const context = {
        tasks: tasks.map((t) => ({ title: t.title, priority: t.priority, completed: t.completed })),
        events: events.map((ev) => ({ summary: ev.summary, start: ev.start, end: ev.end })),
        emails: emails.map((em) => ({ subject: em.subject, snippet: em.snippet, from: em.from })),
        expenses: expenses.map((ex) => ({ description: ex.description, amount: ex.amount, type: ex.type })),
        notes: notes.map((nt) => ({ title: nt.title, content: nt.content })),
      };

      // Prepare conversation history
      const history = messages.slice(-6).map((msg) => ({
        role: msg.sender === "assistant" ? "model" : "user",
        parts: [{ text: msg.text }],
      }));

      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: originalInput,
          history,
          context,
        }),
      });

      if (!res.ok) {
        throw new Error("AI assistant pipeline error.");
      }
      const data = await res.json();

      const assistantMessage: ChatMessage = {
        id: Math.random().toString(),
        sender: "assistant",
        text: data.response || "I was unable to determine a proper course of action.",
        timestamp: new Date().toISOString(),
        actions: data.actions || [],
      };

      setMessages((prev) => [...prev, assistantMessage]);
    } catch (err: any) {
      console.error(err);
      setMessages((prev) => [
        ...prev,
        {
          id: Math.random().toString(),
          sender: "assistant",
          text: "My neural connection was interrupted. Please check your prompt and try again.",
          timestamp: new Date().toISOString(),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  // Scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  // Execute an action block recommended by the AI
  const handleExecuteAction = async (action: any, msgId: string) => {
    try {
      if (action.type === "create_task") {
        onAddTask(action.params.title, action.params.priority || "medium", action.params.category || "AI Auto");
      } else if (action.type === "create_event") {
        await onScheduleEvent(
          action.params.summary,
          action.params.description || "Auto-scheduled via Personal AI Butler",
          action.params.start,
          action.params.end
        );
      } else if (action.type === "create_expense") {
        onAddExpense(
          action.params.description,
          action.params.amount,
          action.params.type || "expense",
          action.params.category || "Other",
          action.params.date || new Date().toISOString().split("T")[0]
        );
      } else if (action.type === "create_note") {
        onAddNote(action.params.title, action.params.content);
      }

      // Remove the executed action block from this message so it can't be clicked again
      setMessages((prev) =>
        prev.map((msg) => {
          if (msg.id === msgId) {
            return {
              ...msg,
              actions: msg.actions?.filter((a) => a !== action),
              text: msg.text + `\n\n*(✓ Automated action successfully executed: ${action.type})*`,
            };
          }
          return msg;
        })
      );
    } catch (err) {
      alert("Execution failed: " + err);
    }
  };

  // Decline action preview card
  const handleDeclineAction = (action: any, msgId: string) => {
    setMessages((prev) =>
      prev.map((msg) => {
        if (msg.id === msgId) {
          return {
            ...msg,
            actions: msg.actions?.filter((a) => a !== action),
          };
        }
        return msg;
      })
    );
  };

  const getActionIcon = (type: string) => {
    switch (type) {
      case "create_task":
        return <ClipboardCheck className="h-5 w-5 text-indigo-400" />;
      case "create_event":
        return <CalendarRange className="h-5 w-5 text-emerald-400" />;
      case "create_expense":
        return <Landmark className="h-5 w-5 text-rose-400" />;
      default:
        return <Sparkle className="h-5 w-5 text-cyan-400" />;
    }
  };

  const getActionTitle = (type: string, params: any) => {
    switch (type) {
      case "create_task":
        return `Add Task: ${params.title}`;
      case "create_event":
        return `Schedule Event: ${params.summary}`;
      case "create_expense":
        return `Record ${params.type || "expense"}: ${params.description} ($${params.amount})`;
      case "create_note":
        return `Write Note: ${params.title}`;
      default:
        return `Automated Rule Action`;
    }
  };

  return (
    <div className="frosted-glass-panel rounded-3xl p-6 text-slate-100 flex flex-col h-[520px] relative overflow-hidden">
      {/* Background Glow */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_bottom_left,rgba(99,102,241,0.04),transparent)] pointer-events-none" />

      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/5 pb-3 mb-4 flex-shrink-0 z-10">
        <div className="flex items-center gap-2.5">
          <div className="bg-gradient-to-tr from-indigo-500 to-cyan-500 p-2 rounded-xl text-white shadow-lg shadow-indigo-500/15">
            <Sparkle className="h-4 w-4 animate-spin-slow" />
          </div>
          <div>
            <h2 className="text-sm font-bold tracking-tight text-slate-100">AI Personal Butler</h2>
            <p className="text-[10px] text-slate-400 font-mono">STANDBY ON VOICE / COMMAND LINK</p>
          </div>
        </div>
      </div>

      {/* Messages Scroll Area */}
      <div className="flex-1 overflow-y-auto pr-1 space-y-4 mb-4 scrollbar-thin scrollbar-thumb-slate-800 scrollbar-track-transparent">
        {messages.map((msg) => (
          <div key={msg.id} className="space-y-2">
            <div className={`flex items-start gap-3 ${msg.sender === "user" ? "flex-row-reverse" : "flex-row"}`}>
              {/* Avatar Icon */}
              <div
                className={`h-8 w-8 rounded-xl flex items-center justify-center text-xs font-bold flex-shrink-0 ring-2 ${
                  msg.sender === "user"
                    ? "bg-slate-800 text-slate-300 ring-slate-700/30"
                    : "bg-gradient-to-tr from-indigo-600 to-cyan-600 text-white ring-indigo-500/20"
                }`}
              >
                {msg.sender === "user" ? <User className="h-4 w-4" /> : <Sparkle className="h-4 w-4" />}
              </div>

              {/* Message Bubble */}
              <div
                className={`max-w-[78%] px-4 py-3 rounded-2xl text-xs leading-relaxed font-sans whitespace-pre-wrap ${
                  msg.sender === "user"
                    ? "bg-indigo-600 text-white font-semibold rounded-tr-none"
                    : "bg-slate-950/50 border border-slate-850 text-slate-200 rounded-tl-none"
                }`}
              >
                {msg.text}
              </div>
            </div>

            {/* Action Recommendations Preview Cards */}
            {msg.sender === "assistant" && msg.actions && msg.actions.length > 0 && (
              <div className="ml-11 mr-12 space-y-2.5">
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider font-mono flex items-center gap-1.5 pl-1">
                  <span>AI Structured Recommendation</span>
                </p>
                {msg.actions.map((action, aIdx) => (
                  <div
                    key={aIdx}
                    className="bg-slate-950 border border-indigo-500/20 p-3.5 rounded-xl flex items-start justify-between gap-3 shadow-md relative overflow-hidden group"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="bg-slate-900 border border-slate-800 p-2 rounded-lg mt-0.5">
                        {getActionIcon(action.type)}
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-xs font-bold text-slate-100 truncate">
                          {getActionTitle(action.type, action.params)}
                        </h4>
                        <p className="text-[10px] text-slate-400 truncate mt-0.5 leading-relaxed">
                          Authorize quantum state modification for {action.type}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 ml-2">
                      <button
                        onClick={() => handleDeclineAction(action, msg.id)}
                        className="p-1.5 bg-slate-900 border border-slate-800 text-slate-400 hover:text-rose-400 hover:border-rose-500/20 rounded-lg active:scale-95 transition-all cursor-pointer"
                        title="Decline"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => handleExecuteAction(action, msg.id)}
                        className="p-1.5 bg-indigo-600 text-white hover:bg-indigo-500 rounded-lg active:scale-95 transition-all cursor-pointer shadow-md shadow-indigo-600/10 flex items-center gap-1 text-[10px] font-bold px-2.5"
                        title="Execute Action"
                      >
                        <Check className="h-3 w-3" />
                        <span>Run</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}

        {loading && (
          <div className="flex items-start gap-3">
            <div className="h-8 w-8 rounded-xl bg-gradient-to-tr from-indigo-600 to-cyan-600 text-white flex items-center justify-center">
              <RefreshCw className="h-4 w-4 animate-spin" />
            </div>
            <div className="bg-slate-950/30 border border-slate-850 px-4 py-3 rounded-2xl rounded-tl-none flex items-center gap-2">
              <div className="h-2 w-2 rounded-full bg-cyan-400 animate-bounce" />
              <div className="h-2 w-2 rounded-full bg-cyan-400 animate-bounce delay-75" />
              <div className="h-2 w-2 rounded-full bg-cyan-400 animate-bounce delay-150" />
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Chat bar Form */}
      <form onSubmit={handleSend} className="flex gap-2 flex-shrink-0 z-10">
        <button
          type="button"
          onClick={toggleRecording}
          className={`p-3.5 rounded-xl transition-all duration-300 flex items-center justify-center cursor-pointer ${
            isRecording
              ? "bg-rose-600 text-white animate-pulse ring-4 ring-rose-500/20"
              : "frosted-glass-input text-slate-400 hover:text-white"
          }`}
          title={isRecording ? "Recording... Click to stop" : "Use Speech Assistant Input"}
        >
          {isRecording ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </button>

        <input
          type="text"
          placeholder={isRecording ? "Listening to your voice..." : "Ask your personal AI butler..."}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={isRecording}
          className="flex-1 frosted-glass-input rounded-xl px-4 py-3 text-xs text-slate-100 placeholder-slate-500 focus:outline-none transition-all"
        />

        <button
          type="submit"
          disabled={!input.trim() || loading}
          className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white px-4.5 rounded-xl flex items-center justify-center transition-all cursor-pointer shadow-md shadow-indigo-600/15"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}