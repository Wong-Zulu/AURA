import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  User,
} from 'firebase/auth';
import { auth } from '../firebase';

export const SCOPES = ['https://www.googleapis.com/auth/gmail.send'];

let isSigningIn = false;
let forceNextConsent = false;
// Store Gmail OAuth access token strictly in memory (never in localStorage/sessionStorage).
let cachedAccessToken: string | null = null;

export const markGmailConsentRequired = () => {
  cachedAccessToken = null;
  forceNextConsent = true;
};

export const initGmailAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthDisconnected?: () => void
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user && cachedAccessToken) {
      onAuthSuccess?.(user, cachedAccessToken);
    } else if (!isSigningIn) {
      cachedAccessToken = null;
      onAuthDisconnected?.();
    }
  });
};

export const googleSignInForGmail = async (): Promise<{
  user: User;
  accessToken: string;
} | null> => {
  try {
    isSigningIn = true;
    const authProvider = new GoogleAuthProvider();
    SCOPES.forEach((scope) => authProvider.addScope(scope));
    authProvider.setCustomParameters({
      prompt: forceNextConsent ? 'consent select_account' : 'select_account',
      include_granted_scopes: 'true',
    });

    const result = await signInWithPopup(auth, authProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      forceNextConsent = true;
      throw new Error('Could not obtain Gmail send authorisation token.');
    }

    // Verify the returned access token actually includes the gmail.send scope.
    try {
      const tokenInfoRes = await fetch(
        `https://www.googleapis.com/oauth2/v3/tokeninfo?access_token=${encodeURIComponent(
          credential.accessToken
        )}`
      );
      if (tokenInfoRes.ok) {
        const info = (await tokenInfoRes.json()) as { scope?: string };
        const grantedScopes = (info.scope || '').split(/\s+/);
        if (!grantedScopes.includes('https://www.googleapis.com/auth/gmail.send')) {
          cachedAccessToken = null;
          forceNextConsent = true;
          throw new Error(
            'Gmail send permission was not granted. Click Sign in with Google again and check "Send email on your behalf".'
          );
        }
      }
    } catch (verifyErr) {
      if (
        verifyErr instanceof Error &&
        verifyErr.message.includes('Gmail send permission was not granted')
      ) {
        throw verifyErr;
      }
      // Network check failure shouldn't block token use; server will validate with Gmail API.
    }

    forceNextConsent = false;
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
};

export const getGmailAccessToken = (): string | null => {
  return cachedAccessToken;
};

export const logoutGmail = async () => {
  await auth.signOut();
  cachedAccessToken = null;
};
