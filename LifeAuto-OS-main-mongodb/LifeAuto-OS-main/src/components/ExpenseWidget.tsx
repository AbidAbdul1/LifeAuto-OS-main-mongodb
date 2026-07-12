import React, { useState, useEffect } from "react";
import { DollarSign, Trash2, Plus, BrainCircuit, TrendingUp, TrendingDown, RefreshCw, AlertCircle } from "lucide-react";
import { Expense } from "../types.js";

interface ExpenseWidgetProps {
  expenses: Expense[];
  onAddExpense: (description: string, amount: number, type: "income" | "expense", category: string, date: string) => void;
  onDeleteExpense: (id: string) => void;
}

export default function ExpenseWidget({ expenses, onAddExpense, onDeleteExpense }: ExpenseWidgetProps) {
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [type, setType] = useState<"income" | "expense">("expense");
  const [category, setCategory] = useState("Food");
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);

  const [aiAnalysis, setAiAnalysis] = useState("");
  const [analyzing, setAnalyzing] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim() || !amount) return;
    onAddExpense(description, Number(amount), type, category, date);
    setDescription("");
    setAmount("");
  };

  // Calculations
  const incomeTotal = expenses.filter((e) => e.type === "income").reduce((acc, c) => acc + c.amount, 0);
  const expenseTotal = expenses.filter((e) => e.type === "expense").reduce((acc, c) => acc + c.amount, 0);
  const balance = incomeTotal - expenseTotal;

  // Category totals for expenses
  const categoryTotals: { [key: string]: number } = {};
  expenses
    .filter((e) => e.type === "expense")
    .forEach((e) => {
      categoryTotals[e.category] = (categoryTotals[e.category] || 0) + e.amount;
    });

  const runAnalysis = async () => {
    if (expenses.length === 0) {
      setAiAnalysis("No transactions recorded to analyze.");
      return;
    }
    setAnalyzing(true);
    try {
      const res = await fetch("/api/ai/expense-analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expenses }),
      });
      
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({ error: "Server error" }));
        console.error("Expense analysis API error:", errorData);
        throw new Error(errorData.error || "Analysis failed");
      }
      
      const data = await res.json();
      setAiAnalysis(data.analysis || "No analysis returned.");
    } catch (err) {
      console.error("Analysis error:", err);
      setAiAnalysis("⚠️ Could not generate analysis. Click the refresh button to try again. Check browser console for details.");
    } finally {
      setAnalyzing(false);
    }
  };

  useEffect(() => {
    if (expenses.length > 0 && !aiAnalysis) {
      runAnalysis();
    }
  }, [expenses.length]);

  return (
    <div className="frosted-glass-panel rounded-3xl p-6 text-slate-100">
      <div className="flex items-center justify-between border-b border-white/5 pb-4 mb-5">
        <div>
          <h2 className="text-lg font-bold flex items-center gap-2.5">
            <DollarSign className="h-5 w-5 text-indigo-500" />
            <span>Finance Hub & Budget</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Track transactions and analyze spending categories
          </p>
        </div>
      </div>

      {/* Stats Cards Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="bg-white/5 border border-white/5 p-4 rounded-2xl shadow-md">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">Net Balance</p>
          <p className={`text-xl font-extrabold mt-1.5 ${balance >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
            ${balance.toFixed(2)}
          </p>
        </div>
        <div className="bg-white/5 border border-white/5 p-4 rounded-2xl shadow-md flex items-start justify-between">
          <div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">Total Income</p>
            <p className="text-xl font-extrabold text-emerald-400 mt-1.5">${incomeTotal.toFixed(2)}</p>
          </div>
          <TrendingUp className="h-4 w-4 text-emerald-500 mt-0.5" />
        </div>
        <div className="bg-white/5 border border-white/5 p-4 rounded-2xl shadow-md flex items-start justify-between">
          <div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">Total Outflow</p>
            <p className="text-xl font-extrabold text-rose-400 mt-1.5">${expenseTotal.toFixed(2)}</p>
          </div>
          <TrendingDown className="h-4 w-4 text-rose-500 mt-0.5" />
        </div>
      </div>

      {/* Split grid: Form and Budget bars */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-6">
        {/* Transaction input form */}
        <form onSubmit={handleSubmit} className="frosted-glass-card p-4 rounded-2xl space-y-3">
          <p className="text-xs font-bold text-slate-300 uppercase tracking-wider font-mono">Add Transaction</p>
          <div className="space-y-2.5">
            <input
              type="text"
              placeholder="Description (e.g. Hostinger, AWS, Dinner)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full frosted-glass-input rounded-xl px-3.5 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none"
              required
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                placeholder="Amount ($)"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="frosted-glass-input rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none"
                min="0.01"
                step="0.01"
                required
              />
              <select
                value={type}
                onChange={(e) => setType(e.target.value as any)}
                className="frosted-glass-input rounded-xl px-2 py-2 text-xs text-slate-200 focus:outline-none"
              >
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="frosted-glass-input rounded-xl px-2 py-2 text-xs text-slate-200 focus:outline-none"
              >
                <option value="Food">Food</option>
                <option value="Housing">Housing</option>
                <option value="Utilities">Utilities</option>
                <option value="Software">Software & Tech</option>
                <option value="Entertainment">Entertainment</option>
                <option value="Salary">Salary & Income</option>
                <option value="Other">Other</option>
              </select>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="frosted-glass-input rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none cursor-pointer"
                required
              />
            </div>
          </div>
          <button
            type="submit"
            className="w-full bg-indigo-600 hover:bg-indigo-500 active:scale-98 text-white text-xs font-bold py-2 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Record Transaction</span>
          </button>
        </form>

        {/* Dynamic Budget Categories Breakdown */}
        <div className="frosted-glass-card p-4 rounded-2xl flex flex-col justify-between">
          <div>
            <p className="text-xs font-bold text-slate-300 uppercase tracking-wider font-mono mb-3">Outflow Breakdown</p>
            {Object.keys(categoryTotals).length === 0 ? (
              <div className="h-28 flex items-center justify-center text-xs text-slate-500">
                No outbound expenses mapped yet.
              </div>
            ) : (
              <div className="space-y-2.5 max-h-36 overflow-y-auto pr-1">
                {Object.entries(categoryTotals).map(([cat, val]) => {
                  const percent = expenseTotal > 0 ? (val / expenseTotal) * 100 : 0;
                  return (
                    <div key={cat} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-300">{cat}</span>
                        <span className="text-slate-400 font-mono">${val.toFixed(2)} ({percent.toFixed(0)}%)</span>
                      </div>
                      <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                        <div
                          className="bg-indigo-500 h-full rounded-full transition-all duration-500"
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* AI Spending Analysis Widget */}
      <div className="frosted-glass-card border border-indigo-500/10 p-4.5 rounded-2xl relative overflow-hidden">
        <div className="absolute top-4 right-4 flex items-center gap-2">
          <button
            onClick={runAnalysis}
            disabled={analyzing}
            className="p-1.5 bg-white/5 border border-white/5 text-slate-400 hover:text-white rounded-lg transition-all"
            title="Recalculate analysis"
          >
            <RefreshCw className={`h-3 w-3 ${analyzing ? "animate-spin" : ""}`} />
          </button>
        </div>

        <h3 className="text-xs font-bold uppercase tracking-wider font-mono text-cyan-400 flex items-center gap-1.5">
          <BrainCircuit className="h-4 w-4" />
          <span>AI Spending Analysis</span>
        </h3>

        {analyzing ? (
          <div className="py-6 flex items-center gap-2 text-xs text-slate-400 font-mono">
            <div className="h-3 w-3 border border-t-cyan-400 rounded-full animate-spin" />
            <span>Analyzing transactions...</span>
          </div>
        ) : aiAnalysis ? (
          <div className="text-xs text-slate-300 leading-relaxed mt-3 space-y-2 pr-1 max-h-40 overflow-y-auto font-sans">
            {aiAnalysis.split("\n").map((line, idx) => {
              if (line.trim().startsWith("###") || line.trim().startsWith("##")) {
                return (
                  <p key={idx} className="font-bold text-cyan-400 uppercase tracking-wide text-[10px] mt-2 mb-1">
                    {line.replace(/###|##/g, "").trim()}
                  </p>
                );
              }
              return <p key={idx}>{line}</p>;
            })}
          </div>
        ) : (
          <p className="text-xs text-slate-500 mt-2.5">
            Add transactions to automatically synthesize budget tracking advice.
          </p>
        )}
      </div>

      {/* Transaction List History Table */}
      <div className="mt-5 border border-white/5 rounded-2xl overflow-hidden bg-white/5">
        <div className="p-3 bg-white/5 border-b border-white/5 flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider font-mono text-slate-400">Transaction History</span>
        </div>
        <div className="max-h-56 overflow-y-auto divide-y divide-white/5">
          {expenses.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">No transactions recorded yet</div>
          ) : (
            expenses.map((exp) => (
              <div key={exp.id} className="p-3.5 flex items-center justify-between text-xs hover:bg-white/5 transition-colors">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-200 truncate">{exp.description}</p>
                  <p className="text-[10px] text-slate-400 mt-0.5">{exp.date} • {exp.category}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`font-mono font-bold ${exp.type === "income" ? "text-emerald-400" : "text-rose-400"}`}>
                    {exp.type === "income" ? "+" : "-"}${exp.amount.toFixed(2)}
                  </span>
                  <button
                    onClick={() => onDeleteExpense(exp.id)}
                    className="p-1 text-slate-500 hover:text-rose-400 rounded transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}