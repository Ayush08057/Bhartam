import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: import.meta.env?.VITE_FIREBASE_API_KEY || "AIzaSyDnmVfWqHet_eM5QZvxE4JupJ1vj_-4Hcc",
  authDomain: import.meta.env?.VITE_FIREBASE_AUTH_DOMAIN || "bharatam-f3cd7.firebaseapp.com",
  projectId: import.meta.env?.VITE_FIREBASE_PROJECT_ID || "bharatam-f3cd7",
  storageBucket: import.meta.env?.VITE_FIREBASE_STORAGE_BUCKET || "bharatam-f3cd7.firebasestorage.app",
  messagingSenderId: import.meta.env?.VITE_FIREBASE_MESSAGING_SENDER_ID || "194928349759",
  appId: import.meta.env?.VITE_FIREBASE_APP_ID || "1:194928349759:web:58f5e3fb4a9e89e153de8a",
  measurementId: import.meta.env?.VITE_FIREBASE_MEASUREMENT_ID || "G-ZL4VESHP1Q"
};

let app = null;
let auth = null;
let db = null;

try {
  if (!firebaseConfig.apiKey) {
    console.warn("Firebase VITE_FIREBASE_API_KEY is not defined. Please add your Firebase configuration to Vercel Environment Variables.");
  }
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
} catch (err) {
  console.error("Firebase failed to initialize:", err);
}

export { auth, db };
export default app;