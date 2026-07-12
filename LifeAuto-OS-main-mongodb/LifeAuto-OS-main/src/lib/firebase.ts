import { initializeApp } from "firebase/app";
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  User,
} from "firebase/auth";
import firebaseConfig from "../../firebase-applet-config.json";

// Initialize Firebase App
const app = initializeApp(firebaseConfig);

// Firebase is now used ONLY for Google Sign-In (to obtain a Google OAuth
// access token for the Gmail/Calendar proxy routes). App data (tasks,
// notes, expenses, automation rules) is stored in MongoDB instead of
// Firestore - see src/lib/dbService.ts and src/server/routes.ts.
export const auth = getAuth(app);

// Google Auth Provider setup for Workspace Integration
const provider = new GoogleAuthProvider();
// Force Google to show the consent screen so scopes checkboxes are visible
provider.setCustomParameters({ prompt: "consent" });
// Add required Google Workspace scopes
provider.addScope("https://www.googleapis.com/auth/gmail.readonly");
provider.addScope("https://www.googleapis.com/auth/gmail.send");
provider.addScope("https://www.googleapis.com/auth/calendar.events");

// Cache access token in memory - persist in sessionStorage to survive page refreshes
let cachedAccessToken: string | null = null;
try {
  cachedAccessToken = sessionStorage.getItem("google_oauth_token");
} catch (e) {
  console.warn("Failed to load oauth token from sessionStorage:", e);
}
let isSigningIn = false;

/**
 * Listens to authentication state changes.
 */
export const initAuth = (
  onAuthSuccess?: (user: User, token: string | null) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
    } else {
      cachedAccessToken = null;
      try {
        sessionStorage.removeItem("google_oauth_token");
      } catch (e) {}
      if (onAuthFailure) onAuthFailure();
    }
  });
};

/**
 * Sign in with Google using Popup flow.
 * Must be triggered by user action (e.g., button click).
 */
export const googleSignIn = async (): Promise<{ user: User; accessToken: string } | null> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error("Failed to retrieve Google OAuth access token from Firebase Auth.");
    }

    cachedAccessToken = credential.accessToken;
    try {
      sessionStorage.setItem("google_oauth_token", cachedAccessToken);
    } catch (e) {
      console.warn("Failed to save oauth token to sessionStorage:", e);
    }
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (error: any) {
    console.error("Firebase Sign In popup error:", error);
    throw error;
  } finally {
    isSigningIn = false;
  }
};

/**
 * Returns the active cached access token in memory.
 */
export const getAccessToken = async (): Promise<string | null> => {
  return cachedAccessToken;
};

/**
 * Signs out the current user and clears memory cache.
 */
export const logoutUser = async () => {
  await auth.signOut();
  cachedAccessToken = null;
  try {
    sessionStorage.removeItem("google_oauth_token");
  } catch (e) {
    console.warn("Failed to remove oauth token from sessionStorage:", e);
  }
};