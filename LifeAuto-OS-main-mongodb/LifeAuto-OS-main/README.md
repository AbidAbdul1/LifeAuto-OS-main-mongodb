<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/5a646c5b-d1c2-4322-bfdd-6a04fa32dc72

## Run Locally

**Prerequisites:** Node.js, and a running MongoDB server (Community Server / Compass, or Atlas).

1. Install dependencies:
   `npm install`
2. Copy `.env.example` to `.env.local` and fill in:
   - `GEMINI_API_KEY` - your Gemini API key
   - `MONGODB_URI` - defaults to `mongodb://127.0.0.1:27017/lifeauto-os` for a local Mongo server
3. Start MongoDB locally (skip if using Atlas), e.g. `mongod --dbpath <your-data-dir>`,
   or just launch the local server bundled with MongoDB Compass.
4. Run the app:
   `npm run dev`

### Viewing your data in MongoDB Compass

Open Compass and connect using the same URI as `MONGODB_URI` (default: `mongodb://127.0.0.1:27017`).
Once the app has been used at least once, you'll see a `lifeauto-os` database containing four
collections: `tasks`, `notes`, `expenses`, and `automationrules`. All CRUD operations from the
Tasks/Notes/Expenses/Automation widgets read and write directly to these collections through the
Express API in `src/server/routes.ts`.

### Data storage vs. sign-in

This app still uses **Firebase Authentication** for Google Sign-In - that's required to obtain a
Google OAuth access token for the Gmail and Calendar features (Firebase Auth is really just acting
as a thin wrapper around Google's OAuth flow here). Only the app's own data (tasks, notes, expenses,
automation rules) has been moved from Firestore to MongoDB. `firestore.rules` and
`firebase-blueprint.json` are no longer used and can be ignored/removed.

### Fixing "Sign in failed. Make sure you accepted the requested scopes."

This alert fires when the Google sign-in popup doesn't return an OAuth access token. It's a
Google Cloud / Firebase Console configuration issue, not something fixable in the code itself.
Check the following in the Firebase project referenced in `firebase-applet-config.json`
(project: `gen-lang-client-0996423384`):

1. **APIs enabled** - In Google Cloud Console → APIs & Services → Library, make sure the
   **Gmail API** and **Google Calendar API** are enabled for this project. The scopes requested
   in `src/lib/firebase.ts` (`gmail.readonly`, `gmail.send`, `calendar.events`) will fail silently
   if the corresponding APIs aren't turned on.
2. **OAuth consent screen** - In APIs & Services → OAuth consent screen, confirm the app is
   published (or your Google account is added as a test user if it's still in "Testing" mode),
   and that the Gmail/Calendar scopes above are listed under "Scopes for Google APIs".
3. **Authorized domains** - In Firebase Console → Authentication → Settings → Authorized domains,
   make sure the domain you're running the app on (e.g. `localhost`, or your deployed domain) is
   listed.
4. **You must click "Allow" for every scope** in the Google consent popup - if you close the popup
   or uncheck the Gmail/Calendar checkboxes, `credential.accessToken` comes back empty and this
   error fires.

The app now surfaces the underlying Firebase error code/message in the alert (previously it showed
a generic message), which should make it much faster to pinpoint which of the above is the culprit.
