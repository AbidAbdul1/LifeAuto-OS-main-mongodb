import { useState, useEffect } from "react";
import { Mail, RefreshCw, Send, Sparkles, User, ChevronDown, Check, ShieldAlert, ArrowRight } from "lucide-react";
import { Email } from "../types.js";
import { getAccessToken } from "../lib/firebase.js";

interface EmailWidgetProps {
  emails: Email[];
  loading: boolean;
  onRefresh: (searchQuery?: string) => void;
  onReplyEmail: (
    to: string,
    subject: string,
    body: string,
    threadId?: string,
    messageId?: string
  ) => Promise<void>;
}

export default function EmailWidget({ emails, loading, onRefresh, onReplyEmail }: EmailWidgetProps) {
  const [expandedEmailId, setExpandedEmailId] = useState<string | null>(null);
  const [customReply, setCustomReply] = useState<string>("");
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [searchVal, setSearchVal] = useState("");

  const [batchSummary, setBatchSummary] = useState<string | null>(null);
  const [batchSummaryError, setBatchSummaryError] = useState<string | null>(null);
  const [batchSummaryLoading, setBatchSummaryLoading] = useState(false);

  const visibleEmails = emails.slice(0, 15);

  const handleBatchSummarize = async () => {
    setBatchSummaryLoading(true);
    setBatchSummary(null);
    setBatchSummaryError(null);
    try {
      const token = await getAccessToken();

      if (!token) throw new Error("No Google authorization token found.");

      const res = await fetch("/api/ai/summarize-emails", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ emails: visibleEmails })
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Failed to generate AI summary.");
      }

      const data = await res.json();

      // Server now returns: { summary: { ok: true, summary: string } | { ok: false, error: ... } }
      const serverPayload = data?.summary;
      if (serverPayload && typeof serverPayload === "object" && "ok" in serverPayload) {
        if (serverPayload.ok) {
          setBatchSummary(serverPayload.summary || "");
        } else {
          setBatchSummaryError(serverPayload?.error?.message || "I couldn’t build your inbox briefing right now.");
        }
      } else {
        // Back-compat: older servers may return a string.
        if (typeof serverPayload === "string") setBatchSummary(serverPayload);
        else setBatchSummaryError("I couldn’t build your inbox briefing right now.");
      }
    } catch (err: any) {
      setBatchSummaryError(err?.message || "I couldn’t build your inbox briefing right now.");
    } finally {
      setBatchSummaryLoading(false);
    }
  };

  const toggleExpand = (id: string) => {
    setExpandedEmailId(expandedEmailId === id ? null : id);
    setCustomReply("");
  };

  const handleSendReply = async (email: Email, bodyText: string) => {
    // SECURITY DIRECTIVE: Mandate user confirmation for destructive/mutating API calls
    const confirmed = window.confirm(
      `CONFIRM OUTBOUND TRANSMISSION\n\nRecipient: ${email.from}\nSubject: Re: ${email.subject}\n\nDo you authorize sending this AI-generated response on your behalf?`
    );
    if (!confirmed) return;

    setSendingId(email.id);
    try {
      // Find recipient email address from header "From: Name <email>"
      let recipientEmail = email.from;
      const emailRegex = /<([^>]+)>/;
      const match = email.from.match(emailRegex);
      if (match && match[1]) {
        recipientEmail = match[1];
      }

      await onReplyEmail(
        recipientEmail,
        `Re: ${email.subject}`,
        bodyText,
        email.threadId,
        email.messageId
      );
      alert("Email transmitted successfully.");
      setCustomReply("");
      setExpandedEmailId(null);
    } catch (err: any) {
      alert("Error sending email: " + err.message);
    } finally {
      setSendingId(null);
    }
  };

  return (
    <div className="frosted-glass-panel rounded-3xl p-6 text-slate-100">
      <div className="flex items-center justify-between border-b border-white/5 pb-4 mb-5">
        <div>
          <h2 className="text-lg font-bold flex items-center gap-2.5">
            <Mail className="h-5 w-5 text-indigo-500" />
            <span>Gmail Integration</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Real-time workspace sync and intelligence briefings
          </p>
        </div>

        <div className="flex items-center gap-2">
          {visibleEmails.length > 0 && (
            <button
              onClick={handleBatchSummarize}
              disabled={loading || batchSummaryLoading}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 rounded-xl text-white active:scale-95 disabled:opacity-50 transition-all cursor-pointer shadow-lg shadow-indigo-650/10"
            >
              <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
              <span>AI Summarize Today</span>
            </button>
          )}
          <button
            onClick={() => onRefresh(searchVal)}
            disabled={loading}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white/5 border border-white/5 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 active:scale-95 disabled:opacity-50 transition-all cursor-pointer"
          >
            <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh Inbox</span>
          </button>
        </div>
      </div>

      {/* Gmail Search Bar */}
      <div className="mb-5 flex gap-2">
        <div className="relative flex-1">
          <input
            type="text"
            placeholder="Search mail (e.g. from:boss, is:unread, subject:urgent)..."
            value={searchVal}
            onChange={(e) => setSearchVal(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                onRefresh(searchVal);
              }
            }}
            className="w-full frosted-glass-input rounded-xl pl-4 pr-10 py-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none"
          />
          {searchVal && (
            <button
              onClick={() => {
                setSearchVal("");
                onRefresh("");
              }}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-200 text-xs font-bold bg-transparent border-0 cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
        <button
          onClick={() => onRefresh(searchVal)}
          disabled={loading}
          className="px-4.5 py-2.5 bg-white/5 border border-white/5 hover:bg-white/10 active:scale-95 rounded-xl text-xs font-bold text-slate-200 hover:text-white transition-all cursor-pointer"
        >
          Search
        </button>
      </div>

      {/* Batch Summary Output */}
      {batchSummaryError && (
        <div className="mb-5 frosted-glass-card border border-cyan-500/10 p-4.5 rounded-2xl relative shadow-lg">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <ShieldAlert className="h-5 w-5 text-cyan-400 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-xs font-semibold text-cyan-300">Inbox briefing not ready</p>
                <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">{batchSummaryError}</p>
              </div>
            </div>
            <button
              onClick={handleBatchSummarize}
              disabled={loading || batchSummaryLoading}
              className="flex items-center gap-1.5 px-3 py-2 text-[11px] font-semibold bg-cyan-600/20 border border-cyan-500/20 hover:bg-cyan-600/30 rounded-xl text-cyan-200 active:scale-95 transition-all disabled:opacity-50 disabled:pointer-events-none"
              title="Retry AI summary"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${batchSummaryLoading ? "animate-spin" : ""}`} />
              Retry
            </button>
          </div>
        </div>
      )}

      {batchSummary && (
        <div className="mb-5 frosted-glass-card border border-indigo-500/20 p-4.5 rounded-2xl relative shadow-lg">

          <button
            onClick={() => setBatchSummary(null)}
            className="absolute top-3.5 right-3.5 text-slate-500 hover:text-slate-200 cursor-pointer"
            title="Dismiss Summary"
          >
            <ChevronDown className="h-4 w-4 rotate-90" />
          </button>
          <div className="flex items-center gap-2 mb-3">
            <Sparkles className="h-4 w-4 text-cyan-400 animate-pulse" />
            <h3 className="text-xs font-bold uppercase tracking-wider font-mono text-slate-200">AI Daily Inbox Briefing</h3>
          </div>
          <div className="text-xs text-slate-300 leading-relaxed space-y-1.5 whitespace-pre-line pl-1.5">
            {batchSummary}
          </div>
        </div>
      )}

      {batchSummaryLoading && (
        <div className="mb-5 frosted-glass-card border border-cyan-500/10 p-4.5 rounded-2xl relative overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(34,211,238,0.12),transparent)] pointer-events-none" />
          <div className="relative flex items-start gap-3">
            <RefreshCw className="h-4 w-4 text-cyan-400 animate-spin mt-0.5" />
            <div className="flex-1">
              <p className="text-xs font-semibold text-cyan-200 font-mono">Building today’s inbox briefing</p>
              <div className="mt-1 space-y-1">
                <div className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-pulse" />
                  <p className="text-[11px] text-slate-400">Scanning senders + context</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-indigo-400/90 animate-pulse" style={{ animationDelay: "120ms" }} />
                  <p className="text-[11px] text-slate-400">Extracting action items</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-cyan-300/70 animate-pulse" style={{ animationDelay: "240ms" }} />
                  <p className="text-[11px] text-slate-400">Drafting a clean executive view</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}


      {loading ? (
        <div className="py-16 flex flex-col items-center justify-center gap-3">
          <div className="h-8 w-8 rounded-full border-2 border-indigo-500/20 border-t-indigo-500 animate-spin" />
          <p className="text-xs text-slate-400 font-mono">Syncing with Gmail...</p>
        </div>
      ) : visibleEmails.length === 0 ? (
        <div className="py-16 text-center bg-slate-950/20 border border-dashed border-slate-800 rounded-2xl flex flex-col items-center gap-2">
          <Mail className="h-8 w-8 text-slate-600" />
          {searchVal.trim().length > 0 ? (
            <>
              <p className="text-sm font-semibold text-slate-400">No results for your search</p>
              <p className="text-xs text-slate-500 max-w-xs leading-relaxed">
                Try a broader query (e.g. fewer filters) or refresh your inbox.
              </p>
            </>
          ) : (
            <>
              <p className="text-sm font-semibold text-slate-400">No emails synchronized</p>
              <p className="text-xs text-slate-500 max-w-xs leading-relaxed">
                Ensure you have connected Google Workspace and click Refresh Inbox to fetch your data.
              </p>
            </>
          )}
        </div>
      ) : (
        <div className="space-y-3">

          {visibleEmails.map((email) => {
            const isExpanded = expandedEmailId === email.id;
            const isUnread = !!email.isUnread;
            const isPromotional = !!email.isPromotional;
            const isLowPriority = !!email.isLowPriority;

            return (
              <div
                key={email.id}
                className={`border rounded-2xl transition-all duration-300 overflow-hidden ${
                  isExpanded
                    ? "bg-slate-950/40 border-indigo-500/30 shadow-lg"
                    : isUnread
                      ? "bg-white/5 border-indigo-500/25 hover:bg-white/10"
                      : "bg-white/5 border-white/5 hover:bg-white/10"
                }`}
              >
                {/* Header / Brief Summary */}
                <div
                  onClick={() => toggleExpand(email.id)}
                  className="p-4 flex items-start justify-between gap-4 cursor-pointer select-none"
                >
                  <div className="flex items-start gap-3.5 flex-1 min-w-0">
                    <div
                      className={`p-2.5 rounded-xl mt-1 flex-shrink-0 ${
                        isUnread
                          ? "bg-indigo-500/15 text-indigo-200"
                          : "bg-slate-800/50 text-slate-400"
                      }`}
                    >
                      <User className="h-4 w-4" />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          {isUnread && (
                            <span className="h-2 w-2 rounded-full bg-indigo-400 shadow-[0_0_0_3px_rgba(99,102,241,0.15)] flex-shrink-0" />
                          )}
                          <span
                            className={`text-xs font-bold truncate max-w-[150px] font-sans ${
                              isUnread ? "text-indigo-300" : "text-indigo-400/80"
                            }`}
                          >
                            {email.from}
                          </span>
                        </div>

                        <span className="text-[10px] text-slate-500 font-mono flex-shrink-0">
                          {email.date
                            ? new Date(email.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                            : ""}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 mt-1">
                        <p
                          className={`text-sm font-semibold truncate flex-1 ${
                            isUnread ? "text-slate-200" : "text-slate-300/80"
                          }`}
                        >
                          {email.subject}
                        </p>

                        {(isPromotional || isLowPriority) && (
                          <span
                            className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full flex-shrink-0 ${
                              isPromotional
                                ? "bg-emerald-500/10 text-emerald-300 border border-emerald-500/20"
                                : "bg-slate-500/10 text-slate-300 border border-slate-500/20"
                            }`}
                            title="Lower-priority or promotional email"
                          >
                            {isPromotional ? "Promotions" : "Low priority"}
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-slate-400 truncate mt-1 leading-relaxed">
                        {email.snippet}
                      </p>
                    </div>
                  </div>

                  <div className="text-slate-500 mt-1 flex-shrink-0">
                    <ChevronDown
                      className={`h-4 w-4 transition-transform duration-300 ${
                        isExpanded ? "rotate-180 text-cyan-400" : ""
                      } ${isUnread && !isExpanded ? "text-indigo-300" : ""}`}
                    />
                  </div>
                </div>


                {/* Expanded AI Briefing and Quick Reply Actions */}
                {isExpanded && (
                  <div className="px-4 pb-4 border-t border-white/5 pt-4 bg-slate-950/20 space-y-4">
                    {/* Original Email Content */}
                    <div className="bg-slate-950/40 border border-white/5 p-3.5 rounded-xl">
                      <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">
                        Original Email Content
                      </h4>
                      <p className="text-xs text-slate-200 leading-relaxed mt-2 whitespace-pre-wrap max-h-40 overflow-y-auto pr-1 select-text scrollbar-thin scrollbar-thumb-slate-800 scrollbar-track-transparent">
                        {email.body || email.snippet || "No content available."}
                      </p>
                    </div>



                    {/* Custom Response Textarea */}
                    <div className="space-y-2 pt-2">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">
                        Custom Draft Reply
                      </p>
                      <div className="flex gap-2">
                        <textarea
                          placeholder="Draft a custom response..."
                          value={customReply}
                          onChange={(e) => setCustomReply(e.target.value)}
                          rows={2}
                          className="flex-1 frosted-glass-input rounded-xl p-3 text-xs text-slate-200 placeholder-slate-500 focus:outline-none transition-all resize-none"
                        />
                        <button
                          onClick={() => handleSendReply(email, customReply)}
                          disabled={!customReply.trim() || sendingId !== null}
                          className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 rounded-xl flex items-center justify-center active:scale-95 transition-all disabled:opacity-50 cursor-pointer"
                          title="Transmit Draft"
                        >
                          <Send className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
