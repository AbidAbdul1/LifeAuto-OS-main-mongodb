var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// server.ts
var import_config2 = require("dotenv/config");
var import_express2 = __toESM(require("express"), 1);
var import_path = __toESM(require("path"), 1);
var import_vite = require("vite");

// src/server/routes.ts
var import_express = require("express");

// src/server/gemini.ts
var import_config = require("dotenv/config");
var import_genai = require("@google/genai");
var ai = new import_genai.GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || "",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build"
    }
  }
});
var MODEL_NAME = process.env.GEMINI_MODEL_NAME || "gemini-1.5-flash";
function safeJSONParse(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
async function generateChatResponse(message, history, context) {
  const contextString = `
Current Time: ${(/* @__PURE__ */ new Date()).toISOString()}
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
      parts: h.parts.map((p) => ({ text: p.text }))
    }));
    const prompt = `User Context: ${contextString}

User Message: "${message}"`;
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: [...formattedHistory, { role: "user", parts: [{ text: prompt }] }],
      config: {
        responseMimeType: "application/json",
        systemInstruction,
        temperature: 0.2
      }
    });
    const text = response.text || "{}";
    const parsed = safeJSONParse(text);
    if (!parsed || typeof parsed !== "object") {
      console.warn("Gemini returned non-JSON or unexpected payload:", text);
      return {
        response: "I encountered an error while processing your request. Please try again.",
        actions: []
      };
    }
    return {
      response: typeof parsed.response === "string" ? parsed.response : "I can\u2019t determine an action. Please try again.",
      actions: Array.isArray(parsed.actions) ? parsed.actions : []
    };
  } catch (error) {
    console.error("Gemini Chat Response error:", error);
    return {
      response: "I encountered an error while processing your request. Please try again.",
      actions: []
    };
  }
}
async function generateDailySummary(data) {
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
- Give a quick count of emails (total + \u201Cneeds attention\u201D if you can infer urgency).
- Highlight the top 1\u20133 most urgent/important emails (include From + Subject + why it matters).
- For the top 1 urgent email: provide 2 short AI-generated reply templates (each 1\u20132 sentences). Do NOT send actions; just show suggested replies.

## Calendar Schedules (Today)
- List the scheduled events for today (use start time/date info you can infer from event.start).
- For each top event: add a one-line focus (what the user should prepare) and a watch-out (if any).
- End with a short \u201Ctime-block suggestion\u201D (e.g., deep work + admin buffer).

## Tasks Today
- List top 3 tasks (prioritize by priority field; if missing, use completed/completion state).
- Mark whether each is completed or pending.
- Add a \u201CNext Best Action\u201D section with 1 recommended next step.

## Smart Finance Plans
- Provide a budget health snapshot from expenses (what seems on track / off track).
- Suggest 2\u20133 finance plans the user could choose from (e.g., \u201C50/30/20\u201D, \u201Cenvelope-lite\u201D, \u201Ccut-by-category\u201D), each in 1\u20132 lines.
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
        temperature: 0.5
      }
    });
    return response.text || "No summary generated.";
  } catch (error) {
    console.error("Daily summary error:", error);
    const safeStr = (v) => {
      if (v === null || v === void 0) return "";
      return String(v);
    };
    const top3 = (arr, map) => {
      if (!Array.isArray(arr)) return [];
      return arr.slice(0, 3).map(map).filter(Boolean);
    };
    const emailTopSubjects = top3(data.emails || [], (e) => safeStr(e.subject || "(No Subject)"));
    const taskTopTitles = top3(data.tasks || [], (t) => safeStr(t.title || "(Untitled)"));
    const eventTopSummaries = top3(data.events || [], (ev) => safeStr(ev.summary || "(No summary)"));
    const expenseTotal = (data.expenses || []).reduce((acc, ex) => acc + (Number(ex?.amount) || 0), 0);
    const expenseByCategory = {};
    (data.expenses || []).forEach((ex) => {
      if (ex?.type !== "expense") return;
      const cat = safeStr(ex.category || "Other");
      const amt = Number(ex?.amount) || 0;
      expenseByCategory[cat] = (expenseByCategory[cat] || 0) + amt;
    });
    const topExpenseCategories = Object.entries(expenseByCategory).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([cat, amt]) => `${cat}: $${amt.toFixed(2)}`);
    return `# Executive Morning Brief
Good morning! Here\u2019s your dashboard snapshot (Gemini fallback: deterministic counts + top items).

## Mail & Inbox Overview
- Emails in inbox: ${(data.emails || []).length}
- Top subjects: ${emailTopSubjects.length ? emailTopSubjects.map((s) => `"${s}"`).join(", ") : "N/A"}
- Next step: open the newest/most important email and decide action.

## Calendar Schedules (Today)
- Events today: ${(data.events || []).length}
- Top scheduled items: ${eventTopSummaries.length ? eventTopSummaries.map((s) => `"${s}"`).join(", ") : "N/A"}
- Prep: review time blocks and set what you need before the first event.

## Tasks Today
- Tasks open: ${(data.tasks || []).filter((t) => !t.completed).length}
- Top tasks: ${taskTopTitles.length ? taskTopTitles.map((s) => `"${s}"`).join(", ") : "N/A"}
- Next Best Action: complete your #1 task in a single focused 25-minute sprint.

## Smart Finance Plans
- Transactions captured: ${(data.expenses || []).length}
- Expense total: $${Number(expenseTotal || 0).toFixed(2)}
- Top spend categories: ${topExpenseCategories.length ? topExpenseCategories.join(" | ") : "N/A"}
- Plan: keep spending in the #1 category under today\u2019s pacing.

## Smart Notes Points
- 1 priority note for today
- Next action for your top task
- Any urgent email follow-ups
- Block 1 focus time window
- End with tomorrow\u2019s single best next step

_(Note: Gemini failed to generate the live brief. This is an automatic fallback. Sync AI to try again.)`;
  }
}
async function generateNoteSummary(title, content) {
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
        temperature: 0.3
      }
    });
    return response.text || "No summary available.";
  } catch (error) {
    console.error("Note summary error:", error);
    return "Error generating note summary.";
  }
}
async function analyzeExpenses(expenses) {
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
        temperature: 0.3
      }
    });
    return response.text || "No expense analysis available.";
  } catch (error) {
    console.error("Expense analysis error:", error);
    throw new Error(`AI analysis failed: ${error.message}`);
  }
}
async function generateBatchEmailSummary(emails) {
  const emailListStr = emails.map((e) => `From: ${e.from}
Subject: ${e.subject}
Snippet: ${e.snippet}
---`).join("\n");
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
        temperature: 0.3
      }
    });
    return response.text || "No summary generated.";
  } catch (error) {
    console.error("Batch email summary error:", error);
    return "Error generating batch email summary.";
  }
}

// src/server/models.ts
var import_mongoose = __toESM(require("mongoose"), 1);
var toJSON = {
  virtuals: true,
  versionKey: false,
  transform: (_doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    return ret;
  }
};
var TaskSchema = new import_mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true },
    description: { type: String },
    completed: { type: Boolean, default: false },
    priority: { type: String, enum: ["low", "medium", "high"], required: true },
    dueDate: { type: String },
    category: { type: String, required: true },
    createdAt: { type: String, required: true }
  },
  { toJSON }
);
var NoteSchema = new import_mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true },
    content: { type: String, required: true },
    summary: { type: String },
    tags: { type: [String] },
    createdAt: { type: String, required: true },
    updatedAt: { type: String, required: true }
  },
  { toJSON }
);
var ExpenseSchema = new import_mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    description: { type: String, required: true },
    amount: { type: Number, required: true },
    type: { type: String, enum: ["income", "expense"], required: true },
    category: { type: String, required: true },
    date: { type: String, required: true },
    createdAt: { type: String, required: true }
  },
  { toJSON }
);
var AutomationRuleSchema = new import_mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    triggerEvent: { type: String, required: true },
    actionType: { type: String, required: true },
    actionParams: { type: import_mongoose.Schema.Types.Mixed, default: {} },
    isActive: { type: Boolean, default: true },
    createdAt: { type: String, required: true }
  },
  { toJSON }
);
var TaskModel = import_mongoose.default.models.Task || import_mongoose.default.model("Task", TaskSchema);
var NoteModel = import_mongoose.default.models.Note || import_mongoose.default.model("Note", NoteSchema);
var ExpenseModel = import_mongoose.default.models.Expense || import_mongoose.default.model("Expense", ExpenseSchema);
var AutomationRuleModel = import_mongoose.default.models.AutomationRule || import_mongoose.default.model("AutomationRule", AutomationRuleSchema);

// src/server/routes.ts
var router = (0, import_express.Router)();
function registerCrudRoutes(path2, model, sortField) {
  router.get(path2, async (req, res) => {
    try {
      const { userId } = req.query;
      if (!userId) return res.status(400).json({ error: "userId query param is required." });
      const docs = await model.find({ userId }).sort({ [sortField]: -1 });
      res.json(docs.map((d) => d.toJSON()));
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });
  router.post(path2, async (req, res) => {
    try {
      const doc = await model.create(req.body);
      res.status(201).json(doc.toJSON());
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });
  router.patch(`${path2}/:id`, async (req, res) => {
    try {
      const doc = await model.findByIdAndUpdate(req.params.id, req.body, { new: true });
      if (!doc) return res.status(404).json({ error: "Not found." });
      res.json(doc.toJSON());
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });
  router.delete(`${path2}/:id`, async (req, res) => {
    try {
      await model.findByIdAndDelete(req.params.id);
      res.status(204).end();
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });
}
registerCrudRoutes("/tasks", TaskModel, "createdAt");
registerCrudRoutes("/notes", NoteModel, "createdAt");
registerCrudRoutes("/expenses", ExpenseModel, "date");
registerCrudRoutes("/rules", AutomationRuleModel, "createdAt");
var getGoogleToken = (req) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null;
  }
  return authHeader.substring(7);
};
router.post("/ai/daily-summary", async (req, res) => {
  try {
    const { tasks, events, emails, expenses } = req.body;
    const summary = await generateDailySummary({ tasks, events, emails, expenses });
    res.json({ summary });
  } catch (error) {
    console.error("/api/ai/daily-summary fatal:", error);
    res.status(500).json({
      error: error?.message || "Daily summary failed.",
      hint: "Check GEMINI_API_KEY and Gemini model access."
    });
  }
});
router.post("/ai/expense-analyze", async (req, res) => {
  try {
    const { expenses } = req.body;
    const analysis = await analyzeExpenses(expenses);
    res.json({ analysis });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});
router.post("/ai/notes-summarize", async (req, res) => {
  try {
    const { title, content } = req.body;
    const summary = await generateNoteSummary(title, content);
    res.json({ summary });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});
router.post("/ai/chat", async (req, res) => {
  try {
    const { message, history, context } = req.body;
    if (!message) {
      return res.status(400).json({ error: "Message is required." });
    }
    const result = await generateChatResponse(message, history || [], context || {});
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});
function getEmailBody(payload) {
  if (!payload) return "";
  if (payload.body && payload.body.data) {
    return Buffer.from(payload.body.data, "base64").toString("utf-8");
  }
  if (payload.parts && Array.isArray(payload.parts)) {
    for (const part of payload.parts) {
      if (part.mimeType === "text/plain" && part.body && part.body.data) {
        return Buffer.from(part.body.data, "base64").toString("utf-8");
      }
    }
    for (const part of payload.parts) {
      const body = getEmailBody(part);
      if (body) return body;
    }
  }
  return "";
}
router.get("/gmail/emails", async (req, res) => {
  const token = getGoogleToken(req);
  if (!token) {
    return res.status(401).json({ error: "Google OAuth access token is required." });
  }
  const { search } = req.query;
  try {
    let url = "https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=25";
    if (search) {
      url += `&q=${encodeURIComponent(search)}`;
    }
    const listRes = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!listRes.ok) {
      const errText = await listRes.text();
      return res.status(listRes.status).json({ error: `Gmail API list error: ${errText}` });
    }
    const listData = await listRes.json();
    const messages = listData.messages || [];
    const detailPromises = messages.map(async (msg) => {
      try {
        const detailRes = await fetch(
          `https://gmail.googleapis.com/gmail/v1/users/me/messages/${msg.id}`,
          {
            headers: { Authorization: `Bearer ${token}` }
          }
        );
        if (detailRes.ok) {
          const detail = await detailRes.json();
          const headers = detail.payload?.headers || [];
          const subject = headers.find((h) => h.name.toLowerCase() === "subject")?.value || "(No Subject)";
          const from = headers.find((h) => h.name.toLowerCase() === "from")?.value || "Unknown Sender";
          const date = headers.find((h) => h.name.toLowerCase() === "date")?.value || "";
          const messageId = headers.find((h) => h.name.toLowerCase() === "message-id")?.value || "";
          const body = getEmailBody(detail.payload) || detail.snippet || "";
          return {
            id: detail.id,
            threadId: detail.threadId || "",
            messageId,
            snippet: detail.snippet || "",
            body,
            subject,
            from,
            date
          };
        }
      } catch (err) {
        console.error(`Error fetching detail for message ${msg.id}:`, err);
      }
      return null;
    });
    const resultsWithNulls = await Promise.all(detailPromises);
    const detailedEmails = resultsWithNulls.filter((email) => email !== null);
    res.json({ emails: detailedEmails });
  } catch (error) {
    console.error("Gmail listing proxy error:", error);
    res.status(500).json({ error: error.message });
  }
});
router.post("/gmail/send", async (req, res) => {
  const token = getGoogleToken(req);
  if (!token) {
    return res.status(401).json({ error: "Google OAuth access token is required." });
  }
  const { to, subject, body, threadId, messageId } = req.body;
  if (!to || !subject || !body) {
    return res.status(400).json({ error: "to, subject, and body are required." });
  }
  try {
    const emailLines = [
      `To: ${to}`,
      `Subject: ${subject}`,
      ...messageId ? [`In-Reply-To: ${messageId}`, `References: ${messageId}`] : [],
      "Content-Type: text/plain; charset=utf-8",
      "MIME-Version: 1.0",
      "",
      body
    ];
    const rawEmail = emailLines.join("\r\n");
    const base64SafeEmail = Buffer.from(rawEmail).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    const bodyPayload = { raw: base64SafeEmail };
    if (threadId) {
      bodyPayload.threadId = threadId;
    }
    const sendRes = await fetch(
      "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(bodyPayload)
      }
    );
    if (!sendRes.ok) {
      const errText = await sendRes.text();
      return res.status(sendRes.status).json({ error: `Gmail API send error: ${errText}` });
    }
    const sendData = await sendRes.json();
    res.json({ success: true, messageId: sendData.id });
  } catch (error) {
    console.error("Gmail sending proxy error:", error);
    res.status(500).json({ error: error.message });
  }
});
router.post("/ai/summarize-emails", async (req, res) => {
  try {
    const { emails } = req.body;
    if (!emails || !Array.isArray(emails)) {
      return res.status(400).json({ error: "emails array is required." });
    }
    if (emails.length === 0) {
      return res.json({ summary: "No emails in your inbox to summarize today." });
    }
    const emailListStr = emails.map((e) => `From: ${e.from}
Subject: ${e.subject}
Snippet: ${e.snippet}
---`).join("\n");
    const prompt = `
Summarize the following email messages received today into a single, high-impact, bulleted executive summary (maximum 5 bullet points). Highlight any urgent actions, important questions, or critical senders:

${emailListStr}
`;
    const summary = await generateBatchEmailSummary(emails);
    res.json({ summary });
  } catch (error) {
    console.error("Batch email summary error:", error);
    res.status(500).json({ error: error.message });
  }
});
router.get("/calendar/events", async (req, res) => {
  const token = getGoogleToken(req);
  if (!token) {
    return res.status(401).json({ error: "Google OAuth access token is required." });
  }
  try {
    const now = /* @__PURE__ */ new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const timeMin = startOfToday.toISOString();
    const url = `https://www.googleapis.com/calendar/v3/calendars/primary/events?maxResults=10&orderBy=startTime&singleEvents=true&timeMin=${encodeURIComponent(
      timeMin
    )}`;
    const calRes = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!calRes.ok) {
      const errText = await calRes.text();
      return res.status(calRes.status).json({ error: `Calendar API list error: ${errText}` });
    }
    const calData = await calRes.json();
    res.json({ events: calData.items || [] });
  } catch (error) {
    console.error("Calendar listing proxy error:", error);
    res.status(500).json({ error: error.message });
  }
});
router.post("/calendar/events", async (req, res) => {
  const token = getGoogleToken(req);
  if (!token) {
    return res.status(401).json({ error: "Google OAuth access token is required." });
  }
  const { summary, description, start, end } = req.body;
  if (!summary || !start || !end) {
    return res.status(400).json({ error: "summary, start, and end dates are required." });
  }
  try {
    const eventBody = {
      summary,
      description: description || "Scheduled via Life Automation OS AI Assistant",
      start: { dateTime: start },
      end: { dateTime: end }
    };
    const createRes = await fetch(
      "https://www.googleapis.com/calendar/v3/calendars/primary/events",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(eventBody)
      }
    );
    if (!createRes.ok) {
      const errText = await createRes.text();
      return res.status(createRes.status).json({ error: `Calendar API create error: ${errText}` });
    }
    const createdEvent = await createRes.json();
    res.json({ success: true, event: createdEvent });
  } catch (error) {
    console.error("Calendar scheduling proxy error:", error);
    res.status(500).json({ error: error.message });
  }
});
router.post("/automation/evaluate", async (req, res) => {
  try {
    const { event, eventData, rules } = req.body;
    if (!event || !rules) {
      return res.status(400).json({ error: "event and rules are required." });
    }
    const triggeredActions = [];
    const activeRules = rules.filter((r) => r.isActive && r.triggerEvent === event);
    for (const rule of activeRules) {
      let matches = false;
      if (event === "new_email_from_boss") {
        const fromField = (eventData.from || "").toLowerCase();
        const subjectField = (eventData.subject || "").toLowerCase();
        const snippetField = (eventData.snippet || "").toLowerCase();
        const bossIdentifier = rule.actionParams?.bossEmail || "boss";
        if (fromField.includes(bossIdentifier) || fromField.includes("boss") || fromField.includes("manager") || subjectField.includes("urgent") || subjectField.includes("asap") || snippetField.includes("deadline")) {
          matches = true;
        }
      } else if (event === "expense_exceeded_budget") {
        const amount = Number(eventData.amount || 0);
        const limit = Number(rule.actionParams?.budgetLimit || 100);
        if (amount > limit) {
          matches = true;
        }
      } else if (event === "new_calendar_event") {
        matches = true;
      }
      if (matches) {
        triggeredActions.push({
          ruleId: rule.id,
          actionType: rule.actionType,
          actionParams: {
            ...rule.actionParams,
            // Dynamically construct task details or alert messages
            taskTitle: rule.actionType === "create_task" ? rule.actionParams?.taskTitle || `Action required from trigger: ${eventData.subject || "Alert"}` : void 0,
            taskDescription: rule.actionType === "create_task" ? `Automated Task created by Life OS Rule. Source: ${eventData.from || "System"}` : void 0,
            alertMessage: rule.actionType === "send_alert" ? `[Automation Triggered] ${rule.actionParams?.alertMessage || "System boundary exceeded!"}` : void 0
          }
        });
      }
    }
    res.json({ triggeredActions });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});
var routes_default = router;

// src/server/db.ts
var import_mongoose2 = __toESM(require("mongoose"), 1);
var MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/lifeauto-os";
var connected = false;
async function connectDB() {
  if (connected) return;
  import_mongoose2.default.set("strictQuery", true);
  try {
    await import_mongoose2.default.connect(MONGODB_URI);
    connected = true;
    console.log(`[MongoDB] Connected -> ${MONGODB_URI}`);
  } catch (err) {
    console.error("[MongoDB] Connection failed:", err);
    console.error(
      "[MongoDB] Make sure MongoDB is running locally (e.g. `mongod` or the MongoDB Compass/Community server), or set MONGODB_URI in your .env file to point at a reachable instance (e.g. MongoDB Atlas)."
    );
    throw err;
  }
}
import_mongoose2.default.connection.on("disconnected", () => {
  connected = false;
  console.warn("[MongoDB] Disconnected");
});

// server.ts
async function startServer() {
  const app = (0, import_express2.default)();
  const PORT = 3e3;
  console.log("[DEBUG] GEMINI_API_KEY prefix:", process.env.GEMINI_API_KEY ? `${process.env.GEMINI_API_KEY.substring(0, 7)}...` : "NOT FOUND");
  await connectDB();
  app.use(import_express2.default.json({ limit: "10mb" }));
  app.use(import_express2.default.urlencoded({ extended: true, limit: "10mb" }));
  app.use("/api", routes_default);
  if (process.env.NODE_ENV !== "production") {
    console.log("Starting server in DEVELOPMENT mode with Vite Middleware...");
    const vite = await (0, import_vite.createServer)({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    console.log("Starting server in PRODUCTION mode...");
    const distPath = import_path.default.join(process.cwd(), "dist");
    app.use(import_express2.default.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(import_path.default.join(distPath, "index.html"));
    });
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}
startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
//# sourceMappingURL=server.cjs.map