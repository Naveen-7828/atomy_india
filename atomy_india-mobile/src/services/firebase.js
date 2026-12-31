import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  getRedirectResult,
  signInWithCredential,
  signInWithPopup,
  signInWithRedirect,
} from 'firebase/auth';

export const GOOGLE_WEB_CLIENT_ID =
  '419085565010-5lk1km3fjq0hg3s8cr6tb9e2a5eh5rvc.apps.googleusercontent.com';

export const GOOGLE_ANDROID_CLIENT_ID =
  '419085565010-8n3gj1usfi8i3u7prhse88us2s96a4gg.apps.googleusercontent.com';

const firebaseConfig = {
  apiKey: 'AIzaSyBg1unNzYhi9Z-aEqPItWuD92Swjvj7AOg',
  authDomain: 'atomy-india-d973a.firebaseapp.com',
  projectId: 'atomy-india-d973a',
  storageBucket: 'atomy-india-d973a.firebasestorage.app',
  messagingSenderId: '419085565010',
  appId: '1:419085565010:web:1aed3a408571a10b81338b',
  measurementId: 'G-E385EJXQVS',
};

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

export async function signInWithGoogleWebPopup() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    const result = await signInWithPopup(auth, provider);
    const user = result.user;
    const idToken = await user.getIdToken();
    return {
      idToken,
      email: user.email,
      name: user.displayName || (user.email ? user.email.split('@')[0] : 'Google User'),
    };
  } catch (err) {
    if (
      err?.code === 'auth/popup-blocked' ||
      err?.code === 'auth/operation-not-supported-in-this-environment'
    ) {
      await signInWithRedirect(auth, provider);
      return null;
    }
    throw err;
  }
}

export async function consumeGoogleWebRedirectResult() {
  const result = await getRedirectResult(auth);
  if (!result?.user) return null;
  const user = result.user;
  const idToken = await user.getIdToken();
  return {
    idToken,
    email: user.email,
    name: user.displayName || (user.email ? user.email.split('@')[0] : 'Google User'),
  };
}

export async function signInWithGoogleIdToken(googleIdToken) {
  const credential = GoogleAuthProvider.credential(googleIdToken);
  const result = await signInWithCredential(auth, credential);
  const user = result.user;
  const firebaseIdToken = await user.getIdToken();
  return {
    idToken: firebaseIdToken,
    email: user.email,
    name: user.displayName || (user.email ? user.email.split('@')[0] : 'Google User'),
  };
}
