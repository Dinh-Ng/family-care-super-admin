import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

// TODO: Dán cấu hình Firebase Project từ Firebase Console (Project Settings -> General -> Your apps)
export const firebaseConfig = {
  apiKey: "AIzaSyDi05milX-9HniKN7EF_OEPz0geW1_wrdc",
  authDomain: "family-care-9486c.firebaseapp.com",
  projectId: "family-care-9486c",
  storageBucket: "family-care-9486c.firebasestorage.app",
  messagingSenderId: "1094181306893",
  appId: "1:1094181306893:web:1e529a097a1e3eb5ad4b44",
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
