import { useState, useEffect } from "react";
import { Sparkles, RefreshCw, Clock, ArrowRight, ShieldAlert } from "lucide-react";
import { Task, Expense, Email, CalendarEvent } from "../types.js";

interface DailySummaryProps {
  tasks: Task[];
  events: CalendarEvent[];
  emails: Email[];
  expenses: Expense[];
  onTriggerTask: (
    title: string,
    priority: "low" | "medium" | "high",
    category?: string,
    dueDate?: string
  ) => void | Promise<void>;
}

export default function DailySummaryWidget({
  tasks,
  events,
  emails,
  expenses,
  onTriggerTask,
}: DailySummaryProps) {
  const [summary, setSummary] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const fetchSummary = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/daily-summary", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          tasks: tasks.map((t) => ({ title: t.title, priority: t.priority, completed: t.completed })),
          events: events.map((e) => ({ summary: e.summary, start: e.start })),
          emails: emails.map((m) => ({ subject: m.subject, from: m.from, snippet: m.snippet })),
          expenses: expenses.map((ex) => ({ description: ex.description, amount: ex.amount, type: ex.type, category: ex.category })),
        }),
      });

      if (!res.ok) throw new Error("Server responded with error generating summary.");
      const data = await res.json();
      setSummary(data.summary || "No daily summary has been synthesized yet.");
    } catch (err: any) {
      console.error(err);
      setError("Briefing generation failed.");
    } finally {

      setLoading(false);
    }
  };

  useEffect(() => {
    // Fetch once on mount (customer-controlled via the "Sync AI" button).
    // Prevents repeated Gemini calls as data loads/refetches.
    if (summary === "") fetchSummary();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Helper to quickly format raw markdown into clean paragraphs and styled lists
  const renderFormattedSummary = (text: string) => {
    if (!text) return null;
    const lines = text.split("\n");
    return lines.map((line, idx) => {
      const trimmed = line.trim();
      if (trimmed.startsWith("###")) {
        return (
          <h4 key={idx} className="text-sm font-semibold text-teal-accent mt-4 mb-2 uppercase tracking-wider font-sans">
            {trimmed.replace("###", "").trim()}
          </h4>
        );
      } else if (trimmed.startsWith("##")) {
        return (
          <h3 key={idx} className="text-base font-bold text-cool-white mt-5 mb-2 font-sans border-b border-slate-200 pb-1">
            {trimmed.replace("##", "").trim()}
          </h3>
        );
      } else if (trimmed.startsWith("#")) {
        return (
          <h2 key={idx} className="text-lg font-extrabold text-cool-white mt-6 mb-3 font-sans">
            {trimmed.replace("#", "").trim()}
          </h2>
        );
      } else if (trimmed.startsWith("-") || trimmed.startsWith("*")) {
        return (
          <div key={idx} className="flex items-start gap-2.5 my-1.5 text-slate-muted pl-2">
            <ArrowRight className="h-3.5 w-3.5 text-teal-accent mt-1 flex-shrink-0" />
            <span className="text-sm leading-relaxed">{trimmed.substring(1).trim()}</span>
          </div>
        );
      } else if (trimmed) {
        return (
          <p key={idx} className="text-sm text-slate-muted leading-relaxed my-2">
            {trimmed}
          </p>
        );
      }
      return <div key={idx} className="h-1" />;
    });
  };

  return (
    <div className="frosted-glass-panel rounded-3xl p-6 relative overflow-hidden">
      {/* Visual background grid accent */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(0,194,168,0.03),transparent)] pointer-events-none" />

      <div className="flex items-center justify-between border-b border-slate-200/10 pb-4 mb-4 relative z-10">
        <div className="flex items-center gap-2.5">
          <div className="bg-gradient-to-tr from-ink-blue to-teal-accent p-2 rounded-xl text-white shadow-md shadow-teal-accent/15">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-cool-white tracking-tight">Executive Briefing</h3>
            <div className="flex items-center gap-1.5 text-slate-muted font-mono text-[10px]">
              <Clock className="h-3 w-3" />
              <span>SYNTHESIZED LIVE VIA GEMINI</span>
            </div>
          </div>
        </div>

        <button
          onClick={fetchSummary}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-slate-100/5 border border-slate-200/10 rounded-xl text-slate-muted hover:text-cool-white hover:bg-slate-100/10 active:scale-95 disabled:opacity-50 disabled:pointer-events-none transition-all duration-300 cursor-pointer"
        >
          <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
          <span>Sync AI</span>
        </button>
      </div>

      {loading ? (
        <div className="py-12 flex flex-col items-center justify-center gap-3.5 text-center">
          <div className="relative">
            <div className="h-12 w-12 rounded-full border-4 border-slate-200/10 border-t-slate-200 animate-spin" />
            <Sparkles className="h-5 w-5 text-teal-accent absolute inset-0 m-auto animate-pulse" />
          </div>
          <div className="space-y-1">
            <p className="text-xs text-slate-muted font-semibold font-mono tracking-wider uppercase">Processing Dashboard Metrics...</p>
            <p className="text-[11px] text-slate-muted">Analyzing tasks, Gmail inbox, schedule and budget parameters...</p>
          </div>
        </div>
      ) : error ? (

        <div className="p-4 bg-slate-100/5 border border-rose-400/20 rounded-2xl flex items-start gap-3">
          <ShieldAlert className="h-5 w-5 text-rose-400 mt-0.5 flex-shrink-0" />
          <div className="flex-1">
            <p className="text-xs font-semibold text-rose-400">Briefing isn’t ready yet</p>
            <p className="text-[11px] text-slate-muted mt-0.5 leading-relaxed">
              I couldn’t generate your executive briefing right now. You can retry and I’ll re-run the summary.
            </p>
          </div>
          <button
            onClick={fetchSummary}
            className="ml-2 flex items-center gap-1.5 px-3 py-2 text-[11px] font-semibold bg-rose-400/10 border border-rose-400/20 hover:bg-rose-400/20 rounded-xl text-rose-400 active:scale-95 transition-all disabled:opacity-50 disabled:pointer-events-none"
            disabled={loading}
            title="Retry briefing generation"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Retry
          </button>
        </div>
      ) : (
        <div className="relative z-10 max-h-96 overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-slate-300 scrollbar-track-transparent">

          {renderFormattedSummary(summary)}
        </div>
      )}
    </div>
  );
}