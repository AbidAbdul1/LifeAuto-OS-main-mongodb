import React, { useMemo, useState } from "react";
import {
  Calendar,
  Clock,
  Plus,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  List,
  LayoutGrid,
  AlertCircle,
} from "lucide-react";
import { CalendarEvent } from "../types.js";

interface CalendarWidgetProps {
  events: CalendarEvent[];
  loading: boolean;
  onRefresh: () => void;
  onScheduleEvent: (summary: string, description: string, start: string, end: string) => Promise<void>;
}

type ViewMode = "day" | "week" | "month" | "agenda";

const pad2 = (n: number) => String(n).padStart(2, "0");

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
}

function addDays(d: Date, days: number) {
  const nd = new Date(d);
  nd.setDate(nd.getDate() + days);
  return nd;
}

function formatYMD(d: Date) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function parseEventStart(e: CalendarEvent): Date | null {
  const s = e?.start?.dateTime || e?.start?.date;
  if (!s) return null;
  const dt = new Date(s);
  if (Number.isNaN(dt.getTime())) return null;
  return dt;
}

function parseEventEnd(e: CalendarEvent): Date | null {
  const s = e?.end?.dateTime || e?.end?.date;
  if (!s) return null;
  const dt = new Date(s);
  if (Number.isNaN(dt.getTime())) return null;
  return dt;
}

function getEventCategory(e: CalendarEvent): string {
  // Google Calendar returns description/summary. We don’t have a category field.
  // Derive a lightweight label from summary keywords.
  const t = (e.summary || "").toLowerCase();
  if (t.includes("meet")) return "Work";
  if (t.includes("study") || t.includes("dsa") || t.includes("practice")) return "Study";
  if (t.includes("gym") || t.includes("workout") || t.includes("health") || t.includes("run")) return "Health";
  if (t.includes("birthday") || t.includes("celebration")) return "Personal";
  if (t.includes("important") || t.includes("deadline") || t.includes("urgent")) return "Important";
  return "Personal";
}

const CATEGORY_COLORS: Record<string, { bg: string; ring: string; dot: string }> = {
  Work: { bg: "bg-indigo-500/15", ring: "ring-indigo-400/20", dot: "bg-indigo-400" },
  Study: { bg: "bg-cyan-500/15", ring: "ring-cyan-400/20", dot: "bg-cyan-400" },
  Health: { bg: "bg-emerald-500/15", ring: "ring-emerald-400/20", dot: "bg-emerald-400" },
  Personal: { bg: "bg-violet-500/15", ring: "ring-violet-400/20", dot: "bg-violet-400" },
  Important: { bg: "bg-rose-500/15", ring: "ring-rose-400/20", dot: "bg-rose-400" },
};

function timeLabel(d: Date) {
  return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function dayLabel(d: Date) {
  return d.toLocaleDateString([], { weekday: "long" });
}

function monthLabel(d: Date) {
  return d.toLocaleDateString([], { month: "long", year: "numeric" });
}

function monthGrid(anchor: Date) {
  // Apple-like: start at Monday
  const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  const firstWeekday = (first.getDay() + 6) % 7; // Monday=0
  const start = addDays(first, -firstWeekday);
  const days = Array.from({ length: 42 }).map((_, i) => addDays(start, i));
  return days;
}

export default function CalendarWidget({ events, loading, onRefresh, onScheduleEvent }: CalendarWidgetProps) {
  const [view, setView] = useState<ViewMode>("day");
  const [cursor, setCursor] = useState<Date>(() => new Date());
  const [showCreate, setShowCreate] = useState(false);

  const [summary, setSummary] = useState("");
  const [description, setDescription] = useState("");
  const [startLocal, setStartLocal] = useState("");
  const [endLocal, setEndLocal] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const normalizedEvents = useMemo(() => {
    const safe = Array.isArray(events) ? events : [];
    // Deduplicate defensively by id (Google Calendar event.id is stable)
    const unique = new Map<string, CalendarEvent>();
    for (const e of safe) {
      const id = e?.id || `${e.summary}-${e.start?.dateTime || e.start?.date}`;
      if (!unique.has(id)) unique.set(id, e);
    }
    return Array.from(unique.values());
  }, [events]);

  const eventsByDay = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const e of normalizedEvents) {
      const s = parseEventStart(e);
      if (!s) continue;
      const key = formatYMD(s);
      const arr = map.get(key) || [];
      arr.push(e);
      map.set(key, arr);
    }
    for (const [k, arr] of map.entries()) {
      arr.sort((a, b) => {
        const ad = parseEventStart(a)?.getTime() ?? 0;
        const bd = parseEventStart(b)?.getTime() ?? 0;
        return ad - bd;
      });
      map.set(k, arr);
    }
    return map;
  }, [normalizedEvents]);

  const dayStart = startOfDay(cursor);
  const weekStart = useMemo(() => {
    // Monday as start
    return addDays(dayStart, -((dayStart.getDay() + 6) % 7));
  }, [dayStart]);

  const selectedDayKey = formatYMD(dayStart);

  const selectedDayEvents = eventsByDay.get(selectedDayKey) || [];

  const assistant = useMemo(() => {
    // Simple AI assistant (deterministic placeholder): find free blocks between 9:00-21:00
    const workStart = new Date(dayStart);
    workStart.setHours(9, 0, 0, 0);
    const workEnd = new Date(dayStart);
    workEnd.setHours(21, 0, 0, 0);

    const blocks = [...selectedDayEvents]
      .map((e) => {
        const s = parseEventStart(e);
        const en = parseEventEnd(e) || s;
        if (!s) return null;
        const start = s;
        const end = en ? en : s;
        return { start, end, e };
      })
      .filter(Boolean) as { start: Date; end: Date; e: CalendarEvent }[];

    blocks.sort((a, b) => a.start.getTime() - b.start.getTime());

    let cursorTime = new Date(workStart);
    const free: { start: Date; end: Date }[] = [];
    for (const b of blocks) {
      if (b.start.getTime() > cursorTime.getTime()) {
        free.push({ start: new Date(cursorTime), end: new Date(b.start) });
      }
      if (b.end.getTime() > cursorTime.getTime()) cursorTime = new Date(b.end);
    }
    if (cursorTime.getTime() < workEnd.getTime()) {
      free.push({ start: new Date(cursorTime), end: new Date(workEnd) });
    }

    const best = free
      .filter((f) => (f.end.getTime() - f.start.getTime()) >= 60 * 60 * 1000)
      .sort((a, b) => b.end.getTime() - b.start.getTime() - (a.end.getTime() - a.start.getTime()))[0];

    const totalMinutes = 12 * 60;
    const scheduledMinutes = blocks.reduce((acc, b) => {
      const s = Math.max(b.start.getTime(), workStart.getTime());
      const e = Math.min(b.end.getTime(), workEnd.getTime());
      return acc + Math.max(0, (e - s) / 60000);
    }, 0);
    const pct = Math.min(100, Math.round((scheduledMinutes / totalMinutes) * 100));

    return {
      freeBest: best,
      scheduledPct: pct,
    };
  }, [selectedDayEvents, dayStart]);

  const applyPrev = () => {
    if (view === "day") setCursor((c) => addDays(c, -1));
    else if (view === "week") setCursor((c) => addDays(c, -7));
    else if (view === "month") setCursor((c) => new Date(c.getFullYear(), c.getMonth() - 1, 1));
    else setCursor((c) => addDays(c, -7));
  };

  const applyNext = () => {
    if (view === "day") setCursor((c) => addDays(c, 1));
    else if (view === "week") setCursor((c) => addDays(c, 7));
    else if (view === "month") setCursor((c) => new Date(c.getFullYear(), c.getMonth() + 1, 1));
    else setCursor((c) => addDays(c, 7));
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!summary || !startLocal || !endLocal) return;

    const start = new Date(startLocal);
    const end = new Date(endLocal);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end.getTime() <= start.getTime()) {
      alert("Invalid time range.");
      return;
    }

    const confirmed = window.confirm(
      `Confirm event?\n\n${summary}\n${start.toLocaleString()} → ${end.toLocaleString()}`
    );
    if (!confirmed) return;

    setSubmitting(true);
    try {
      await onScheduleEvent(summary.trim(), description.trim(), start.toISOString(), end.toISOString());
      setSummary("");
      setDescription("");
      setStartLocal("");
      setEndLocal("");
      setShowCreate(false);
    } catch (err: any) {
      alert("Error scheduling event: " + err?.message);
    } finally {
      setSubmitting(false);
    }
  };

  const topTitle = view === "day" ? dayLabel(dayStart) : view === "week" ? `Week of ${dayStart.toLocaleDateString([], { month: "short", day: "numeric" })}` : view === "month" ? monthLabel(cursor) : "Agenda";

  const weekDays = Array.from({ length: 7 }).map((_, i) => addDays(weekStart, i));

  const monthDays = monthGrid(cursor);

  const agendaEvents = useMemo(() => {
    const start = startOfDay(cursor);
    if (view === "agenda") {
      const from = start;
      const to = addDays(start, 30);
      return normalizedEvents.filter((e) => {
        const s = parseEventStart(e);
        if (!s) return false;
        return s.getTime() >= from.getTime() && s.getTime() <= to.getTime();
      });
    }
    return normalizedEvents;
  }, [normalizedEvents, cursor, view]);

  const assistantText = (() => {
    const free = assistant.freeBest;
    const pct = assistant.scheduledPct;
    if (!free) {
      if (pct >= 85) return "Your day is tightly scheduled. Consider moving low priority items or adding breaks.";
      return "No large free blocks detected. Consider consolidating tasks to create focus windows.";
    }
    const hrs = Math.max(1, Math.round((free.end.getTime() - free.start.getTime()) / (60 * 60 * 1000)));
    return `You have ~${hrs} hour${hrs === 1 ? "" : "s"} free today from ${timeLabel(free.start)} - ${timeLabel(free.end)}.`;
  })();

  return (
    <div className="frosted-glass-panel rounded-3xl p-6 text-slate-100 overflow-hidden">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 border-b border-white/5 pb-4 mb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <Calendar className="h-5 w-5 text-indigo-500" />
            <div>
              <h2 className="text-lg font-bold">Google Calendar</h2>
              <p className="text-xs text-slate-400 mt-0.5">Keep your schedule synchronized with Google Workspace</p>
            </div>
          </div>
          <div className="mt-3 flex items-center gap-2 text-[10px] text-slate-500 font-mono">
            <span className="inline-flex items-center gap-1 rounded-full bg-white/5 border border-white/10 px-2 py-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_18px_rgba(52,211,153,0.35)]" />
              Connected
            </span>
            <span className="opacity-70">•</span>
            <span>AI-smart views</span>
          </div>
        </div>

        <div className="flex flex-col items-end gap-2">
          <div className="flex items-center gap-2">
            <button
              onClick={() => applyPrev()}
              className="p-2 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition cursor-pointer"
              title="Previous"
            >
              <ChevronLeft className="h-4 w-4 text-slate-300" />
            </button>
            <div className="text-xs font-bold text-slate-200 px-3 py-2 rounded-xl bg-white/5 border border-white/10">
              {topTitle}
            </div>
            <button
              onClick={() => applyNext()}
              className="p-2 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition cursor-pointer"
              title="Next"
            >
              <ChevronRight className="h-4 w-4 text-slate-300" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center bg-white/5 border border-white/10 rounded-2xl p-1">
              {([
                { id: "day", label: "Day", icon: CalendarDays },
                { id: "week", label: "Week", icon: LayoutGrid },
                { id: "month", label: "Month", icon: Calendar },
                { id: "agenda", label: "Agenda", icon: List },
              ] as const).map((t) => {
                const Icon = t.icon;
                const active = view === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => setView(t.id)}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                      active
                        ? "bg-gradient-to-r from-indigo-600/30 to-cyan-600/20 text-cyan-200 shadow-[0_0_24px_rgba(99,102,241,0.18)]"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                    title={t.label}
                  >
                    <Icon className={`h-3.5 w-3.5 ${active ? "text-cyan-200" : "text-slate-400"}`} />
                    {t.label}
                  </button>
                );
              })}
            </div>

            <button
              onClick={() => setShowCreate(true)}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-2xl bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white text-xs font-bold transition shadow-md shadow-indigo-600/15 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Create Event
            </button>
            <button
              onClick={onRefresh}
              disabled={loading}
              className="inline-flex items-center justify-center p-2 rounded-2xl bg-white/5 border border-white/10 hover:bg-white/10 disabled:opacity-50 transition cursor-pointer"
              title="Sync"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""} text-slate-300`} />
            </button>
          </div>
        </div>
      </div>

      {/* Create form modal-ish */}
      {showCreate && (
        <div className="mb-6 frosted-glass-card rounded-2xl p-4.5 border border-white/5">
          <form onSubmit={handleCreateSubmit} className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-slate-300 tracking-wider uppercase font-mono">New event</p>
                <p className="text-[11px] text-slate-500 mt-0.5">Natural creation (basic fields). Recurrence & reminders can be added next phase.</p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="p-2 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 text-slate-300 transition cursor-pointer"
              >
                <span className="text-xs font-bold">✕</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="Event title (e.g., Gym)"
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                className="w-full frosted-glass-input rounded-xl px-3.5 py-2 text-xs text-slate-100 focus:outline-none"
                required
              />
              <input
                type="text"
                placeholder="Description (optional)"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full frosted-glass-input rounded-xl px-3.5 py-2 text-xs text-slate-100 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[10px] text-slate-400 font-bold uppercase font-mono">Start</label>
                <input
                  type="datetime-local"
                  value={startLocal}
                  onChange={(e) => setStartLocal(e.target.value)}
                  className="w-full frosted-glass-input rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none cursor-pointer"
                  required
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] text-slate-400 font-bold uppercase font-mono">End</label>
                <input
                  type="datetime-local"
                  value={endLocal}
                  onChange={(e) => setEndLocal(e.target.value)}
                  className="w-full frosted-glass-input rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none cursor-pointer"
                  required
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="px-3.5 py-2 rounded-xl border border-white/10 text-xs text-slate-300 hover:text-slate-100 hover:bg-white/5 transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-bold transition cursor-pointer"
              >
                {submitting ? "Scheduling..." : "Create"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Main layout: left calendar + right assistant */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-8">
          {loading ? (
            <div className="py-14 flex flex-col items-center justify-center gap-3">
              <div className="h-8 w-8 rounded-full border-2 border-indigo-500/20 border-t-indigo-500 animate-spin" />
              <p className="text-xs text-slate-400 font-mono">Syncing google schedule...</p>
            </div>
          ) : (
            <>
              {/* DAY */}
              {view === "day" && (
                <div className="bg-white/5 border border-white/5 rounded-3xl p-4">
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <p className="text-sm font-bold text-white">{dayStart.toLocaleDateString([], { weekday: "long", month: "short", day: "numeric" })}</p>
                      <p className="text-xs text-slate-400 mt-0.5">Today view</p>
                    </div>
                    <div className="text-[10px] font-mono text-slate-500">{selectedDayEvents.length} events</div>
                  </div>

                  <div className="relative rounded-2xl overflow-hidden">
                    <div className="grid grid-cols-1 md:grid-cols-[110px_1fr] gap-0">
                      <div className="hidden md:block border-r border-white/10">
                        {Array.from({ length: 8 }).map((_, i) => {
                          const hour = 8 + i;
                          return (
                            <div key={hour} className="h-16 px-3 py-2 text-[10px] text-slate-500 font-mono border-b border-white/5">
                              {timeLabel(new Date(dayStart.getFullYear(), dayStart.getMonth(), dayStart.getDate(), hour, 0, 0, 0)).replace(",", "")}
                            </div>
                          );
                        })}
                      </div>

                      <div className="bg-black/10">
                        <div className="grid grid-cols-1 gap-2">
                          {Array.from({ length: 10 }).map((_, idx) => {
                            // 8am - 6pm blocks
                            const hour = 8 + idx;
                            const nextHour = hour + 1;

                            const blockStart = new Date(dayStart);
                            blockStart.setHours(hour, 0, 0, 0);
                            const blockEnd = new Date(dayStart);
                            blockEnd.setHours(nextHour, 0, 0, 0);

                            const blockEvents = selectedDayEvents.filter((e) => {
                              const s = parseEventStart(e);
                              const en = parseEventEnd(e);
                              if (!s) return false;
                              const startOk = s.getTime() >= blockStart.getTime() && s.getTime() < blockEnd.getTime();
                              // For all-day-ish events, just drop them in the day list
                              if (Number.isNaN((en || s).getTime())) return startOk;
                              return startOk;
                            });

                            return (
                              <div key={hour} className="relative bg-white/5 border border-white/5 rounded-2xl overflow-hidden">
                                <div className="absolute top-0 left-0 h-full w-1 bg-gradient-to-b from-indigo-500/70 to-cyan-500/20" />
                                <div className="px-4 py-3">
                                  <div className="flex items-center justify-between mb-2">
                                    <span className="text-[11px] font-mono text-slate-400">{pad2(hour)}:00</span>
                                    {blockEvents.length > 0 && (
                                      <span className="text-[10px] text-cyan-300 font-bold">{blockEvents.length} </span>
                                    )}
                                  </div>

                                  {blockEvents.length === 0 ? (
                                    <div className="h-6" />
                                  ) : (
                                    <div className="space-y-2">
                                      {blockEvents.slice(0, 3).map((e) => {
                                        const s = parseEventStart(e);
                                        const cat = getEventCategory(e);
                                        const colors = CATEGORY_COLORS[cat] || CATEGORY_COLORS.Personal;
                                        return (
                                          <div key={e.id}
                                            className={`group rounded-xl ${colors.bg} ${colors.ring} border border-white/10 px-3.5 py-2 flex items-start justify-between gap-3`}
                                          >
                                            <div className="min-w-0">
                                              <div className="flex items-center gap-2">
                                                <span className={`w-2.5 h-2.5 rounded-full ${colors.dot} shadow-[0_0_20px_rgba(99,102,241,0.35)]`} />
                                                <p className="text-xs font-bold text-slate-100 truncate">{e.summary}</p>
                                              </div>
                                              {e.description && (
                                                <p className="text-[10px] text-slate-400 truncate mt-1">{e.description}</p>
                                              )}
                                              <div className="text-[10px] text-slate-500 font-mono mt-1 flex items-center gap-2">
                                                <Clock className="h-3.5 w-3.5" />
                                                <span>{s ? timeLabel(s) : ""} • {cat}</span>
                                              </div>
                                            </div>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* WEEK */}
              {view === "week" && (
                <div className="bg-white/5 border border-white/5 rounded-3xl p-4">
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <p className="text-sm font-bold text-white">Week</p>
                      <p className="text-xs text-slate-400 mt-0.5">Monday to Sunday</p>
                    </div>
                    <div className="text-[10px] font-mono text-slate-500">{normalizedEvents.length} events total</div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-7 gap-2">
                    {weekDays.map((d) => {
                      const key = formatYMD(d);
                      const dayEvents = eventsByDay.get(key) || [];
                      const isToday = formatYMD(new Date()) === key;
                      return (
                        <div key={key} className={`rounded-2xl border p-3 ${isToday ? "border-indigo-400/30 bg-indigo-500/10" : "border-white/10 bg-white/5"}`}>
                          <div className="flex items-center justify-between mb-2">
                            <p className={`text-[11px] font-bold ${isToday ? "text-indigo-200" : "text-slate-200"}`}>
                              {d.toLocaleDateString([], { weekday: "short" })}
                            </p>
                            <p className="text-[10px] text-slate-500 font-mono">{d.getDate()}</p>
                          </div>
                          <div className="space-y-2">
                            {dayEvents.length === 0 ? (
                              <div className="text-[10px] text-slate-500">No events</div>
                            ) : (
                              dayEvents.slice(0, 4).map((e) => {
                                const s = parseEventStart(e);
                                const cat = getEventCategory(e);
                                const colors = CATEGORY_COLORS[cat] || CATEGORY_COLORS.Personal;
                                return (
                                  <div key={e.id} className={`rounded-xl border border-white/10 px-2.5 py-2 ${colors.bg} ${colors.ring}`}>
                                    <div className="flex items-start gap-2">
                                      <span className={`w-2 h-2 rounded-full ${colors.dot} mt-1`} />
                                      <div className="min-w-0">
                                        <p className="text-[10px] font-bold text-slate-100 truncate">{e.summary}</p>
                                        <p className="text-[10px] text-slate-400 font-mono">{s ? timeLabel(s) : ""}</p>
                                      </div>
                                    </div>
                                  </div>
                                );
                              })
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* MONTH */}
              {view === "month" && (
                <div className="bg-white/5 border border-white/5 rounded-3xl p-4">
                  <div className="grid grid-cols-7 gap-2 mb-2">
                    {Array.from({ length: 7 }).map((_, i) => {
                      const labels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
                      return (
                        <div key={i} className="text-[10px] text-slate-500 font-mono text-center">
                          {labels[i]}
                        </div>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-7 gap-2">
                    {monthDays.map((d) => {
                      const key = formatYMD(d);
                      const dayEvents = eventsByDay.get(key) || [];
                      const inMonth = d.getMonth() === cursor.getMonth();
                      const isToday = formatYMD(new Date()) === key;
                      return (
                        <button
                          type="button"
                          key={key}
                          onClick={() => {
                            setCursor(d);
                            setView("day");
                          }}
                          className={`text-left rounded-2xl border p-2.5 transition cursor-pointer ${
                            isToday
                              ? "border-indigo-400/40 bg-indigo-500/15"
                              : inMonth
                              ? "border-white/10 bg-white/5 hover:bg-white/10"
                              : "border-white/5 bg-black/10 opacity-60 hover:opacity-70"
                          }`}
                        >
                          <div className="flex items-center justify-between mb-2">
                            <span className={`text-[11px] font-bold ${isToday ? "text-indigo-200" : "text-slate-200"}`}>
                              {d.getDate()}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
