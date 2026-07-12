import "dotenv/config";
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || "",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

// Model name for v1beta generateContent.
// IMPORTANT: If the model is not available to your account/version, Gemini returns NOT_FOUND.
// `gemini-2.5-flash` is no longer available to new users on this key path, so we default
// to a stable fallback model that remains broadly usable.
const MODEL_NAME = (process.env.GEMINI_MODEL_NAME || "gemini-1.5-flash").trim();



/**
 * Handles general AI Chat requests, parses commands into automated dashboard actions,
 * and maintains conversational context.
 */
function safeJSONParse<T>(text: string): T | null {
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

export async function generateChatResponse(
  message: string,
  history: { role: string; parts: { text: string }[] }[],
  context: {
    tasks: any[];
    events: any[];
    emails: any[];
    expenses: any[];
    notes: any[];
  }
) {
  const contextString = `
Current Time: ${new Date().toISOString()}
Current User Data Context:
- Tasks: ${JSON.stringify(context.tasks || [])}
- Calendar Events: ${JSON.stringify(context.events || [])}
- Gmail Emails: ${JSON.stringify(context.emails || [])}
- Expenses: ${JSON.stringify(context.expenses || [])}
- Notes: ${JSON.stringify(context.notes || [])}
`;

  const systemInstruction = `
You are "Life Automation OS Assistant", a highly integrated personal AI butler.
You have the power to view and control the user's dashboard (tasks, calendar events, expenses, notes, and emails).
The user can interact with you using text or voice.

Your job is to:
1. Answer questions or converse naturally with the user.
2. Recognize and extract actionable commands in their input.
   Examples:
   - "Schedule project meeting tomorrow at 3pm" -> create a calendar event
   - "Add a high priority task to buy groceries by Friday" -> create a task
   - "Record expense of $45 for fuel today under Travel" -> create an expense
   - "Write a quick note: remember to call mom" -> create a note
   - "Summarize my emails" -> request a summary
   - "Analyze my budget" -> request expense review

You MUST return your output in strict JSON format matching this schema:
{
  "response": "A helpful, friendly, markdown-formatted message answering the user or confirming that actions are being scheduled.",
  "actions": [
    {
      "type": "create_task" | "create_event" | "create_expense" | "create_note",
      "params": {
        // for create_task: { "title": string, "description": string (optional), "priority": "low" | "medium" | "high", "dueDate": "ISOString" }
        // for create_event: { "summary": string, "description": string (optional), "start": "ISOString", "end": "ISOString" }
        // for create_expense: { "description": string, "amount": number, "type": "expense" | "income", "category": string, "date": "YYYY-MM-DD" }
        // for create_note: { "title": string, "content": string }
      }
    }
  ]
}

Only return actions if the user explicitly requested to create/schedule/record something. If they just asked a question, actions can be an empty array [].
Be smart about relative times (e.g. "tomorrow at 3pm" or "Friday"). Map them accurately relative to the Current Time provided in the context.
`;

  try {
    const formattedHistory = history.map((h) => ({
      role: h.role,
      parts: h.parts.map((p) => ({ text: p.text })),
    }));

    // Inject context into the system instruction
    const fullSystemInstruction = `${systemInstruction}\n\n${contextString}`;

    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: [...formattedHistory, { role: "user", parts: [{ text: message }] }],
      config: {
        responseMimeType: "application/json",
        systemInstruction: fullSystemInstruction,
        temperature: 0.2,
      },
    });

    const text = response.text || "{}";
    const parsed = safeJSONParse<any>(text);

    if (!parsed || typeof parsed !== "object") {
      console.warn("Gemini returned non-JSON or unexpected payload:", text);
      return {
        response: "I encountered an error while processing your request. Please try again.",
        actions: [],
      };
    }

    // Ensure schema shape
    return {
      response: typeof parsed.response === "string" ? parsed.response : "I can’t determine an action. Please try again.",
      actions: Array.isArray(parsed.actions) ? parsed.actions : [],
    };
  } catch (error: any) {
    console.error("Gemini Chat Response error:", error);
    return {
      response: "I encountered an error while processing your request. Please try again.",
      actions: [],
    };
  }
}

/**
 * Generates a beautiful executive daily summary widget.
 */
export async function generateDailySummary(data: {
  tasks: any[];
  events: any[];
  emails: any[];
  expenses: any[];
}) {
  const prompt = `
Summarize the user's day into a single, highly readable executive overview (mails + calendar + tasks today + finance plans + smart notes points).

Here is the user's dashboard context:
- Tasks: ${JSON.stringify(data.tasks || [])}
- Calendar Events (today/upcoming): ${JSON.stringify(data.events || [])}
- Gmail Inbox Emails: ${JSON.stringify(data.emails || [])}
- Expenses: ${JSON.stringify(data.expenses || [])}

Follow this exact structure (markdown) using # / ## / ### headings and '-' bullet points:

# Executive Morning Brief
(1 short greeting + 1 motivational sentence)

## Mail & Inbox Overview
- Give a quick count of emails (total + “needs attention” if you can infer urgency).
- Highlight the top 1–3 most urgent/important emails (include From + Subject + why it matters).
- For the top 1 urgent email: provide 2 short AI-generated reply templates (each 1–2 sentences). Do NOT send actions; just show suggested replies.

## Calendar Schedules (Today)
- List the scheduled events for today (use start time/date info you can infer from event.start).
- For each top event: add a one-line focus (what the user should prepare) and a watch-out (if any).
- End with a short “time-block suggestion” (e.g., deep work + admin buffer).

## Tasks Today
- List top 3 tasks (prioritize by priority field; if missing, use completed/completion state).
- Mark whether each is completed or pending.
- Add a “Next Best Action” section with 1 recommended next step.

## Smart Finance Plans
- Provide a budget health snapshot from expenses (what seems on track / off track).
- Suggest 2–3 finance plans the user could choose from (e.g., “50/30/20”, “envelope-lite”, “cut-by-category”), each in 1–2 lines.
- Add 3 concrete actions for today to improve the plan.

## Smart Notes Points
- Generate 5 concise bullet points that the user can paste into Notes.

Output must be valid markdown (headings + bullet lists). Keep it concise but high impact.
`;


  try {
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        systemInstruction: "You are an executive daily planning assistant. Be inspiring, direct, and summarize concisely.",
        temperature: 0.5,
      },
    });

    return response.text || "No summary generated.";
  } catch (error: any) {
    console.error("Daily summary error:", error);

    // Fallback ensures customer always sees real dashboard numbers & top items.
    // (Gemini is down, so we use deterministic “counts + top items” instead of AI prose.)
    const safeStr = (v: any) => {
      if (v === null || v === undefined) return "";
      return String(v);
    };

    const top3 = <T,>(arr: T[], map: (t: T) => string) => {
      if (!Array.isArray(arr)) return [];
      return arr.slice(0, 3).map(map).filter(Boolean);
    };

    const emailTopSubjects = top3(data.emails || [], (e: any) => safeStr(e.subject || "(No Subject)"));
    const taskTopTitles = top3(data.tasks || [], (t: any) => safeStr(t.title || "(Untitled)"));
    const eventTopSummaries = top3(data.events || [], (ev: any) => safeStr(ev.summary || "(No summary)"));

    const expenseTotal = (data.expenses || []).reduce((acc: number, ex: any) => acc + (Number(ex?.amount) || 0), 0);
    const expenseByCategory: Record<string, number> = {};
    (data.expenses || []).forEach((ex: any) => {
      if (ex?.type !== "expense") return;
      const cat = safeStr(ex.category || "Other");
      const amt = Number(ex?.amount) || 0;
      expenseByCategory[cat] = (expenseByCategory[cat] || 0) + amt;
    });

    const topExpenseCategories = Object.entries(expenseByCategory)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([cat, amt]) => `${cat}: $${amt.toFixed(2)}`);

    return `# Executive Morning Brief
Good morning! Here’s your dashboard snapshot (Gemini fallback: deterministic counts + top items).

## Mail & Inbox Overview
- Emails in inbox: ${(data.emails || []).length}
- Top subjects: ${emailTopSubjects.length ? emailTopSubjects.map((s) => `"${s}"`).join(", ") : "N/A"}
- Next step: open the newest/most important email and decide action.

## Calendar Schedules (Today)
- Events today: ${(data.events || []).length}
- Top scheduled items: ${eventTopSummaries.length ? eventTopSummaries.map((s) => `"${s}"`).join(", ") : "N/A"}
- Prep: review time blocks and set what you need before the first event.

## Tasks Today
- Tasks open: ${(data.tasks || []).filter((t: any) => !t.completed).length}
- Top tasks: ${taskTopTitles.length ? taskTopTitles.map((s) => `"${s}"`).join(", ") : "N/A"}
- Next Best Action: complete your #1 task in a single focused 25-minute sprint.

## Smart Finance Plans
- Transactions captured: ${(data.expenses || []).length}
- Expense total: $${Number(expenseTotal || 0).toFixed(2)}
- Top spend categories: ${topExpenseCategories.length ? topExpenseCategories.join(" | ") : "N/A"}
- Plan: keep spending in the #1 category under today’s pacing.

## Smart Notes Points
- 1 priority note for today
- Next action for your top task
- Any urgent email follow-ups
- Block 1 focus time window
- End with tomorrow’s single best next step

_(Note: Gemini failed to generate the live brief. This is an automatic fallback. Sync AI to try again.)`;

  }
}

/**
 * Summarizes Gmail emails and generates reply suggestions.
 */
export async function generateEmailSummariesAndReplies(emails: any[]) {
  const prompt = `
For the following emails, generate a 1-sentence summary and 3 quick reply suggestions for each:
Emails: ${JSON.stringify(emails)}

Output must be in JSON format matching this schema:
{
  "emails": [
    {
      "id": "email_id_here",
      "summary": "A 1-sentence smart summary of the email's content.",
      "replies": ["Short, polite reply Option 1", "Reply Option 2", "Reply Option 3"]
    }
  ]
}
`;

  try {
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        systemInstruction: "You are an inbox intelligence model. Keep summaries strictly to 1 sentence and reply suggestions under 15 words.",
        temperature: 0.2,
      },
    });

    const text = response.text || "{}";
    return JSON.parse(text);
  } catch (error: any) {
    console.error("Email processing error:", error);
    return { emails: [] };
  }
}

/**
 * Summarizes a note's text content.
 */
export async function generateNoteSummary(title: string, content: string) {
  const prompt = `
Please summarize this note:
Title: "${title}"
Content: "${content}"

Provide a clean, bulleted executive summary of the content (maximum 3 bullet points).
`;

  try {
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        systemInstruction: "Summarize the text concisely.",
        temperature: 0.3,
      },
    });

    return response.text || "No summary available.";
  } catch (error: any) {
    console.error("Note summary error:", error);
    return "Error generating note summary.";
  }
}

/**
 * Analyzes expenses and budgeting.
 */
export async function analyzeExpenses(expenses: any[]) {
  const prompt = `
Analyze the following list of transactions and expenses:
Transactions: ${JSON.stringify(expenses)}

Provide:
1. "Total Spending breakdown" (by Category).
2. "Top Leak" (where the user is spending the most).
3. "Actionable AI Recommendation" (two quick tips to optimize their budget).

Format the output as a clean, styled markdown brief. Keep it short and high-impact.
`;

  try {
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        systemInstruction: "You are a financial advisor bot. Be analytical, supportive, and clear.",
        temperature: 0.3,
      },
    });

    return response.text || "No expense analysis available.";
  } catch (error: any) {
    console.error("Expense analysis error:", error);
    return "Error generating budget analysis.";
  }
}

function buildInboxFallbackSummary(emails: any[]) {
  const topEmails = (emails || []).slice(0, 15);

  if (topEmails.length === 0) {
    return {
      ok: true,
      summary: "No emails in your inbox to summarize today.",
    };
  }

  const inboxSignals = topEmails
    .map((e: any, index: number) => `${index + 1}. ${e.subject || "(No subject)"} — ${e.from || "Unknown sender"}`)
    .join("\n");

  const topSenders = [...new Set(topEmails.map((e: any) => e.from || "Unknown sender"))].slice(0, 4);
  const actionHints = topEmails
    .filter((e: any) => /urgent|important|deadline|approval|review|follow up|tomorrow|today/i.test(e.subject || ""))
    .slice(0, 3)
    .map((e: any) => `• ${e.subject || "(No subject)"}`)
    .join("\n");

  return {
    ok: true,
    summary: [
      "Today’s inbox snapshot:",
      "- Most recent mail activity is focused on:",
      `${inboxSignals}`,
      `- Key senders: ${topSenders.join(", ")}`,
      actionHints
        ? `- Likely follow-ups:\n${actionHints}`
        : "- No obvious urgency markers were detected in the latest mail slice.",
    ].join("\n"),
  };
}

/**
 * Summarizes all today's emails into a single executive summary.
 */
export async function generateBatchEmailSummary(emails: any[]) {
  const topEmails = (emails || []).slice(0, 15);
  const emailListStr = topEmails
    .map((e: any) => `From: ${e.from}\nSubject: ${e.subject}\nSnippet: ${e.snippet}\n---`)
    .join("\n");

  const prompt = `
Summarize the following email messages received today into a single, high-impact, bulleted executive summary (maximum 5 bullet points). Highlight any urgent actions, important questions, or critical senders:

${emailListStr}
`;

  try {
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        systemInstruction: "You are an inbox intelligence assistant. Summarize the user's emails for today concisely and focus on actionable details.",
        temperature: 0.3,
      },
    });

    return { ok: true, summary: response.text || "No summary generated." };
  } catch (error: any) {
    console.error("Batch email summary error:", error);
    return buildInboxFallbackSummary(topEmails);
  }
}