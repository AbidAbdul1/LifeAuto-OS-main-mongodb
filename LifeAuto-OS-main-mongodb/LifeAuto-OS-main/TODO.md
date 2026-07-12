# TODO — UI/UX fixes for AI briefing + Gmail inbox

## Plan-Approved Steps
1. DailySummaryWidget: replace failed-state copy with distinct calm error UI + Retry action.
2. EmailWidget: upgrade AI Summarize loading state to feel alive (staged/progress messaging + subtle animation).
3. Gemini batch email summary: stop returning the literal "Error generating batch email summary" string; return a sentinel/structured error. Update client to render calm error card with Retry.
4. Gmail email hierarchy: enrich Gmail proxy with label metadata (unread/promotions/spam) and update EmailWidget UI with visual hierarchy + subtle promo/low-priority pill.
5. Empty state: when search query returns zero results, show "No results for your search" messaging.

## Progress
- [x] Step 1
- [x] Step 2
- [x] Step 3
- [ ] Step 4
- [ ] Step 5



