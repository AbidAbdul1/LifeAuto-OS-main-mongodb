import React, { useState } from "react";
import { Cpu, Plus, Trash2, ShieldAlert, Sparkles, AlertCircle, ToggleLeft, ToggleRight } from "lucide-react";
import { AutomationRule } from "../types.js";

interface AutomationWidgetProps {
  rules: AutomationRule[];
  onAddRule: (rule: Omit<AutomationRule, "id" | "userId" | "createdAt">) => void;
  onToggleRule: (id: string, isActive: boolean) => void;
  onDeleteRule: (id: string) => void;
}

export default function AutomationWidget({ rules, onAddRule, onToggleRule, onDeleteRule }: AutomationWidgetProps) {
  const [triggerEvent, setTriggerEvent] = useState<any>("new_email_from_boss");
  const [actionType, setActionType] = useState<any>("create_task");
  const [bossEmail, setBossEmail] = useState("boss@company.com");
  const [budgetLimit, setBudgetLimit] = useState("100");
  const [taskTitle, setTaskTitle] = useState("Urgent Action Required");
  const [alertMessage, setAlertMessage] = useState("Warning: Expense boundary exceeded!");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onAddRule({
      triggerEvent,
      actionType,
      actionParams: {
        bossEmail: triggerEvent === "new_email_from_boss" ? bossEmail : undefined,
        budgetLimit: triggerEvent === "expense_exceeded_budget" ? Number(budgetLimit) : undefined,
        taskTitle: actionType === "create_task" ? taskTitle : undefined,
        alertMessage: actionType === "send_alert" ? alertMessage : undefined,
      },
      isActive: true,
    });
  };

  const getTriggerLabel = (event: string) => {
    switch (event) {
      case "new_email_from_boss":
        return "New email from boss / manager";
      case "expense_exceeded_budget":
        return "Transaction exceeds budget limit";
      case "new_calendar_event":
        return "New scheduled calendar event";
      default:
        return event;
    }
  };

  const getActionLabel = (action: string) => {
    switch (action) {
      case "create_task":
        return "Auto-create high-priority task";
      case "send_alert":
        return "Send system notifications & logs";
      default:
        return action;
    }
  };

  return (
    <div className="frosted-glass-panel rounded-3xl p-6 shadow-xl text-slate-100">
      <div className="flex items-center justify-between border-b border-white/5 pb-4 mb-5">
        <div>
          <h2 className="text-lg font-bold flex items-center gap-2.5">
            <Cpu className="h-5 w-5 text-indigo-500" />
            <span>Workflow Automation Engine</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Build custom trigger-action logic to manage your life automatically
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Editor Creator Form */}
        <form onSubmit={handleSubmit} className="frosted-glass-card p-5 rounded-2xl space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-white/5">
            <Sparkles className="h-4 w-4 text-cyan-400" />
            <p className="text-xs font-bold text-slate-300 uppercase tracking-wider font-mono">Create Workflow Link</p>
          </div>

          <div className="space-y-3">
            {/* IF Trigger */}
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-indigo-400 uppercase tracking-wider font-mono">IF Trigger Event occurs</label>
              <select
                value={triggerEvent}
                onChange={(e) => setTriggerEvent(e.target.value as any)}
                className="w-full frosted-glass-input rounded-xl px-3 py-2.5 text-xs text-slate-200 focus:outline-none"
              >
                <option value="new_email_from_boss">New email from boss / manager</option>
                <option value="expense_exceeded_budget">Transaction exceeds budget limit</option>
                <option value="new_calendar_event">New calendar event scheduled</option>
              </select>
            </div>

            {/* Parameter Fields depending on Trigger */}
            {triggerEvent === "new_email_from_boss" && (
              <div className="space-y-1 pl-2 border-l border-indigo-500/20">
                <label className="text-[9px] font-bold text-slate-400 uppercase font-mono">Boss email filter</label>
                <input
                  type="text"
                  placeholder="boss@company.com or keyword"
                  value={bossEmail}
                  onChange={(e) => setBossEmail(e.target.value)}
                  className="w-full frosted-glass-input rounded-xl px-3 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none"
                />
              </div>
            )}

            {triggerEvent === "expense_exceeded_budget" && (
              <div className="space-y-1 pl-2 border-l border-indigo-500/20">
                <label className="text-[9px] font-bold text-slate-400 uppercase font-mono">Limit Amount ($)</label>
                <input
                  type="number"
                  placeholder="100"
                  value={budgetLimit}
                  onChange={(e) => setBudgetLimit(e.target.value)}
                  className="w-full frosted-glass-input rounded-xl px-3 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none"
                />
              </div>
            )}

            {/* THEN Action */}
            <div className="space-y-1 pt-1">
              <label className="text-[10px] font-bold text-cyan-400 uppercase tracking-wider font-mono">THEN Execute Action</label>
              <select
                value={actionType}
                onChange={(e) => setActionType(e.target.value as any)}
                className="w-full frosted-glass-input rounded-xl px-3 py-2.5 text-xs text-slate-200 focus:outline-none"
              >
                <option value="create_task">Auto-create high-priority task</option>
                <option value="send_alert">Send system notifications & logs</option>
              </select>
            </div>

            {/* Parameter Fields depending on Action */}
            {actionType === "create_task" && (
              <div className="space-y-1 pl-2 border-l border-cyan-500/20">
                <label className="text-[9px] font-bold text-slate-400 uppercase font-mono">Automated Task Title</label>
                <input
                  type="text"
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  className="w-full frosted-glass-input rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none"
                />
              </div>
            )}

            {actionType === "send_alert" && (
              <div className="space-y-1 pl-2 border-l border-cyan-500/20">
                <label className="text-[9px] font-bold text-slate-400 uppercase font-mono">Alert Notification Message</label>
                <input
                  type="text"
                  value={alertMessage}
                  onChange={(e) => setAlertMessage(e.target.value)}
                  className="w-full frosted-glass-input rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none"
                />
              </div>
            )}
          </div>

          <button
            type="submit"
            className="w-full bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 text-white text-xs font-bold py-2.5 rounded-xl transition-all shadow-md shadow-indigo-600/10 cursor-pointer"
          >
            Create Link Rule
          </button>
        </form>

        {/* Existing active rules */}
        <div className="space-y-3.5">
          <p className="text-xs font-bold text-slate-300 uppercase tracking-wider font-mono">Linked Workflows</p>
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {rules.length === 0 ? (
              <div className="py-12 text-center bg-white/5 border border-dashed border-white/5 rounded-2xl">
                <Cpu className="h-6 w-6 text-slate-600 mx-auto mb-2" />
                <p className="text-xs text-slate-500">No automation links established yet.</p>
              </div>
            ) : (
              rules.map((rule) => (
                <div
                  key={rule.id}
                  className={`p-3.5 rounded-2xl border transition-all duration-300 flex items-center justify-between gap-4 ${
                    rule.isActive ? "bg-white/5 border-white/5" : "bg-slate-950/20 border-white/5 opacity-60"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                      <span className="text-[9px] font-mono bg-indigo-950 text-indigo-400 border border-indigo-900 px-2 py-0.5 rounded-full">
                        IF
                      </span>
                      <p className="text-xs font-bold text-slate-200 truncate">
                        {getTriggerLabel(rule.triggerEvent)}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[9px] font-mono bg-cyan-950 text-cyan-400 border border-cyan-900 px-2 py-0.5 rounded-full">
                        THEN
                      </span>
                      <p className="text-xs font-semibold text-slate-300 truncate">
                        {getActionLabel(rule.actionType)}
                      </p>
                    </div>

                    {/* Specific details display */}
                    <div className="mt-2 text-[10px] font-mono text-slate-400 pl-1.5 border-l border-white/5">
                      {rule.triggerEvent === "new_email_from_boss" && `Boss filter: ${rule.actionParams?.bossEmail}`}
                      {rule.triggerEvent === "expense_exceeded_budget" && `Budget thresh: $${rule.actionParams?.budgetLimit}`}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => onToggleRule(rule.id, !rule.isActive)}
                      className="p-1 text-slate-400 hover:text-white transition-colors cursor-pointer"
                      title={rule.isActive ? "Deactivate Link" : "Activate Link"}
                    >
                      {rule.isActive ? (
                        <ToggleRight className="h-6 w-6 text-indigo-400" />
                      ) : (
                        <ToggleLeft className="h-6 w-6 text-slate-600" />
                      )}
                    </button>
                    <button
                      onClick={() => onDeleteRule(rule.id)}
                      className="p-1 text-slate-500 hover:text-rose-400 transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
