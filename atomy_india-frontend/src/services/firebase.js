import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup } from 'firebase/auth';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyBg1unNzYhi9Z-aEqPItWuD92Swjvj7AOg',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'atomy-india-d973a.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'atomy-india-d973a',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'atomy-india-d973a.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '419085565010',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:419085565010:web:1aed3a408571a10b81338b',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-E385EJXQVS',
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export async function signInWithGooglePopup() {
  const result = await signInWithPopup(auth, googleProvider);
  const user = result.user;
  const idToken = await user.getIdToken();
  return {
    idToken,
    email: user.email,
    name: user.displayName || (user.email ? user.email.split('@')[0] : 'Google User'),
    photoURL: user.photoURL || '',
  };
}
