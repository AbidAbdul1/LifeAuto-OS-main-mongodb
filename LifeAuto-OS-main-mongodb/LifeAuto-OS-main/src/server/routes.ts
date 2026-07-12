import { Router, Request, Response } from "express";
import {
  generateChatResponse,
  generateDailySummary,
  generateEmailSummariesAndReplies,
  generateNoteSummary,
  analyzeExpenses,
  generateBatchEmailSummary,
} from "./gemini.js";
import { TaskModel, NoteModel, ExpenseModel, AutomationRuleModel } from "./models.js";

const router = Router();

/**
 * Generic CRUD route factory backed by MongoDB (Mongoose).
 * Mirrors the shape of the old Firestore-based service so the frontend
 * only needed to swap out how it talks to the backend, not what it sends.
 */
function registerCrudRoutes(path: string, model: any, sortField: string) {
  // List all documents for a given user
  router.get(path, async (req: Request, res: Response) => {
    try {
      const { userId } = req.query;
      if (!userId) return res.status(400).json({ error: "userId query param is required." });
      const docs = await model.find({ userId }).sort({ [sortField]: -1 });
      res.json(docs.map((d: any) => d.toJSON()));
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Create a new document
  router.post(path, async (req: Request, res: Response) => {
    try {
      const doc = await model.create(req.body);
      res.status(201).json(doc.toJSON());
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Update an existing document
  router.patch(`${path}/:id`, async (req: Request, res: Response) => {
    try {
      const doc = await model.findByIdAndUpdate(req.params.id, req.body, { new: true });
      if (!doc) return res.status(404).json({ error: "Not found." });
      res.json(doc.toJSON());
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Delete a document
  router.delete(`${path}/:id`, async (req: Request, res: Response) => {
    try {
      await model.findByIdAndDelete(req.params.id);
      res.status(204).end();
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });
}

registerCrudRoutes("/tasks", TaskModel, "createdAt");
registerCrudRoutes("/notes", NoteModel, "createdAt");
registerCrudRoutes("/expenses", ExpenseModel, "date");
registerCrudRoutes("/rules", AutomationRuleModel, "createdAt");

// Middleware to extract Google OAuth token from Authorization header
const getGoogleToken = (req: Request): string | null => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null;
  }
  return authHeader.substring(7);
};

// Interface for automation rule
interface AutomationRule {
  id: string;
  userId: string;
  triggerEvent: string; // 'new_email_from_boss' | 'new_calendar_event' | 'expense_exceeded_budget'
  actionType: string; // 'create_task' | 'send_alert'
  actionParams: any;
  isActive: boolean;
}

/**
 * Endpoint to generate Daily Summary
 */
router.post("/ai/daily-summary", async (req: Request, res: Response) => {
  try {
    const { tasks, events, emails, expenses } = req.body;
    const summary = await generateDailySummary({ tasks, events, emails, expenses });
    res.json({ summary });
  } catch (error: any) {
    console.error("/api/ai/daily-summary fatal:", error);
    res.status(500).json({
      error: error?.message || "Daily summary failed.",
      hint: "Check GEMINI_API_KEY and Gemini model access.",
    });
  }
});

/**
 * Endpoint to analyze expenses
 */
router.post("/ai/expense-analyze", async (req: Request, res: Response) => {
  try {
    const { expenses } = req.body;
    const analysis = await analyzeExpenses(expenses);
    res.json({ analysis });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * Endpoint to summarize a note
 */
router.post("/ai/notes-summarize", async (req: Request, res: Response) => {
  try {
    const { title, content } = req.body;
    const summary = await generateNoteSummary(title, content);
    res.json({ summary });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * Endpoint for Chat Assistant + Voice Commands
 */
router.post("/ai/chat", async (req: Request, res: Response) => {
  try {
    const { message, history, context } = req.body;
    if (!message) {
      return res.status(400).json({ error: "Message is required." });
    }
    const result = await generateChatResponse(message, history || [], context || {});
    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

function getEmailBody(payload: any): string {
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

/**
 * Proxied Gmail API: List & Summarize Emails
 */
router.get("/gmail/emails", async (req: Request, res: Response) => {
  const token = getGoogleToken(req);
  if (!token) {
    return res.status(401).json({ error: "Google OAuth access token is required." });
  }

  const { search } = req.query;

  try {
    // 1. Fetch recent message list (max 25 results, with optional Gmail search query)
    let url = "https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=25";
    if (search) {
      url += `&q=${encodeURIComponent(search as string)}`;
    }

    const listRes = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!listRes.ok) {
      const errText = await listRes.text();
      return res.status(listRes.status).json({ error: `Gmail API list error: ${errText}` });
    }

    const listData = (await listRes.json()) as { messages?: { id: string }[] };
    const messages = listData.messages || [];

    // 2. Fetch details for each email in parallel
    const detailPromises = messages.map(async (msg) => {
      try {
        const detailRes = await fetch(
          `https://gmail.googleapis.com/gmail/v1/users/me/messages/${msg.id}`,
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        );
        if (detailRes.ok) {
          const detail = (await detailRes.json()) as any;
          const headers = detail.payload?.headers || [];
          const subject = headers.find((h: any) => h.name.toLowerCase() === "subject")?.value || "(No Subject)";
          const from = headers.find((h: any) => h.name.toLowerCase() === "from")?.value || "Unknown Sender";
          const date = headers.find((h: any) => h.name.toLowerCase() === "date")?.value || "";
          const messageId = headers.find((h: any) => h.name.toLowerCase() === "message-id")?.value || "";
          const body = getEmailBody(detail.payload) || detail.snippet || "";

          const labelIds: string[] = Array.isArray(detail.labelIds) ? detail.labelIds : [];
          const isUnread = labelIds.includes("UNREAD");
          const isPromotional =
            labelIds.includes("CATEGORY_PROMOTIONS") ||
            labelIds.includes("CATEGORY_SOCIAL") ||
            labelIds.includes("PROMOTIONS");
          const isLowPriority = labelIds.includes("LOW_PRIORITY");

          return {
            id: detail.id,
            threadId: detail.threadId || "",
            messageId,
            snippet: detail.snippet || "",
            body,
            subject,
            from,
            date,
            labelIds,
            isUnread,
            isPromotional,
            isLowPriority,
          };

        }
      } catch (err) {
        console.error(`Error fetching detail for message ${msg.id}:`, err);
      }
      return null;
    });

    const resultsWithNulls = await Promise.all(detailPromises);
    const detailedEmails = resultsWithNulls.filter((email): email is any => email !== null);

    res.json({ emails: detailedEmails });
  } catch (error: any) {
    console.error("Gmail listing proxy error:", error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * Proxied Gmail API: Send email reply
 */
router.post("/gmail/send", async (req: Request, res: Response) => {
  const token = getGoogleToken(req);
  if (!token) {
    return res.status(401).json({ error: "Google OAuth access token is required." });
  }

  const { to, subject, body, threadId, messageId } = req.body;
  if (!to || !subject || !body) {
    return res.status(400).json({ error: "to, subject, and body are required." });
  }

  try {
    // Construct MIME message (RFC 2822)
    const emailLines = [
      `To: ${to}`,
      `Subject: ${subject}`,
      ...(messageId ? [`In-Reply-To: ${messageId}`, `References: ${messageId}`] : []),
      "Content-Type: text/plain; charset=utf-8",
      "MIME-Version: 1.0",
      "",
      body,
    ];
    const rawEmail = emailLines.join("\r\n");
    const base64SafeEmail = Buffer.from(rawEmail)
      .toString("base64")
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");

    const bodyPayload: any = { raw: base64SafeEmail };
    if (threadId) {
      bodyPayload.threadId = threadId;
    }

    const sendRes = await fetch(
      "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(bodyPayload),
      }
    );

    if (!sendRes.ok) {
      const errText = await sendRes.text();
      return res.status(sendRes.status).json({ error: `Gmail API send error: ${errText}` });
    }

    const sendData = await sendRes.json();
    res.json({ success: true, messageId: sendData.id });
  } catch (error: any) {
    console.error("Gmail sending proxy error:", error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * Endpoint to batch-summarize all of today's emails
 */
router.post("/ai/summarize-emails", async (req: Request, res: Response) => {
  try {
    const { emails } = req.body;
    if (!emails || !Array.isArray(emails)) {
      return res.status(400).json({ error: "emails array is required." });
    }

    if (emails.length === 0) {
      return res.json({ summary: "No emails in your inbox to summarize today." });
    }

    const emailListStr = emails
      .map((e: any) => `From: ${e.from}\nSubject: ${e.subject}\nSnippet: ${e.snippet}\n---`)
      .join("\n");

    const prompt = `
Summarize the following email messages received today into a single, high-impact, bulleted executive summary (maximum 5 bullet points). Highlight any urgent actions, important questions, or critical senders:

${emailListStr}
`;

    // Note: MODEL_NAME is defined at module-level in gemini.ts or here. Since routes.ts imports gemini.ts,
    // wait, we can call a function in gemini.ts instead! That would keep code organization clean.
    // Let's implement batch emails summarization in gemini.ts and call it from here!
    // Yes, calling a helper from gemini.ts is much better.
    // Let's define the endpoint here but let's check if we can import a new function.
    // Let's write the generation inline here since we have GoogleGenAI initialized in gemini.ts,
    // or let's write it in gemini.ts.
    // Wait, ai is initialized inside gemini.ts, but is it exported? No, it's not exported.
    // So we MUST implement the actual API call in gemini.ts and export a function!
    // Let's create `generateBatchEmailSummary(emails)` in gemini.ts and import it here.
    // That is extremely clean!
    // Let's call the function `generateBatchEmailSummary(emails)` in routes.ts.
    
    const result = await generateBatchEmailSummary(emails);
    res.json({ summary: result });

  } catch (error: any) {
    console.error("Batch email summary error:", error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * Proxied Google Calendar: Fetch events
 */
router.get("/calendar/events", async (req: Request, res: Response) => {
  const token = getGoogleToken(req);
  if (!token) {
    return res.status(401).json({ error: "Google OAuth access token is required." });
  }

  try {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const timeMin = startOfToday.toISOString();
    const url = `https://www.googleapis.com/calendar/v3/calendars/primary/events?maxResults=10&orderBy=startTime&singleEvents=true&timeMin=${encodeURIComponent(
      timeMin
    )}`;

    const calRes = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!calRes.ok) {
      const errText = await calRes.text();
      return res.status(calRes.status).json({ error: `Calendar API list error: ${errText}` });
    }

    const calData = await calRes.json();
    res.json({ events: calData.items || [] });
  } catch (error: any) {
    console.error("Calendar listing proxy error:", error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * Proxied Google Calendar: Create calendar event
 */
router.post("/calendar/events", async (req: Request, res: Response) => {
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
      end: { dateTime: end },
    };

    const createRes = await fetch(
      "https://www.googleapis.com/calendar/v3/calendars/primary/events",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(eventBody),
      }
    );

    if (!createRes.ok) {
      const errText = await createRes.text();
      return res.status(createRes.status).json({ error: `Calendar API create error: ${errText}` });
    }

    const createdEvent = await createRes.json();
    res.json({ success: true, event: createdEvent });
  } catch (error: any) {
    console.error("Calendar scheduling proxy error:", error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * Evaluate rule-based Automation Rules (If X -> Do Y)
 */
router.post("/automation/evaluate", async (req: Request, res: Response) => {
  try {
    const { event, eventData, rules } = req.body;
    if (!event || !rules) {
      return res.status(400).json({ error: "event and rules are required." });
    }

    const triggeredActions: any[] = [];
    const activeRules = rules.filter((r: AutomationRule) => r.isActive && r.triggerEvent === event);

    for (const rule of activeRules) {
      // Evaluate trigger conditions
      let matches = false;

      if (event === "new_email_from_boss") {
        // Condition: sender contains 'boss' or 'manager' or subject/snippet is urgent
        const fromField = (eventData.from || "").toLowerCase();
        const subjectField = (eventData.subject || "").toLowerCase();
        const snippetField = (eventData.snippet || "").toLowerCase();

        const bossIdentifier = rule.actionParams?.bossEmail || "boss";
        if (
          fromField.includes(bossIdentifier) ||
          fromField.includes("boss") ||
          fromField.includes("manager") ||
          subjectField.includes("urgent") ||
          subjectField.includes("asap") ||
          snippetField.includes("deadline")
        ) {
          matches = true;
        }
      } else if (event === "expense_exceeded_budget") {
        // Condition: total spending or single transaction exceeding threshhold
        const amount = Number(eventData.amount || 0);
        const limit = Number(rule.actionParams?.budgetLimit || 100);
        if (amount > limit) {
          matches = true;
        }
      } else if (event === "new_calendar_event") {
        // Condition: calendar event is scheduled
        matches = true;
      }

      if (matches) {
        triggeredActions.push({
          ruleId: rule.id,
          actionType: rule.actionType,
          actionParams: {
            ...rule.actionParams,
            // Dynamically construct task details or alert messages
            taskTitle: rule.actionType === "create_task" 
              ? (rule.actionParams?.taskTitle || `Action required from trigger: ${eventData.subject || "Alert"}`)
              : undefined,
            taskDescription: rule.actionType === "create_task"
              ? `Automated Task created by Life OS Rule. Source: ${eventData.from || "System"}`
              : undefined,
            alertMessage: rule.actionType === "send_alert"
              ? `[Automation Triggered] ${rule.actionParams?.alertMessage || "System boundary exceeded!"}`
              : undefined
          }
        });
      }
    }

    res.json({ triggeredActions });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;