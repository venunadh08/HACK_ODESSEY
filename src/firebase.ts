// Import the functions you need from the Firebase SDKs
import { initializeApp } from 'firebase/app';
import { getDatabase } from 'firebase/database';

// TODO: Replace the following with your app's Firebase project configuration
// This is the object you will get from the Firebase console.

  const firebaseConfig = {
  databaseURL: "https://hack-oddesey-default-rtdb.firebaseio.com",
  apiKey: "AIzaSyDwcKfWarkJ283r0jbsIyoau_V3mHIwzgs",
  authDomain: "hack-oddesey.firebaseapp.com",
  projectId: "hack-oddesey",
  storageBucket: "hack-oddesey.firebasestorage.app",
  messagingSenderId: "321763569289",
  appId: "1:321763569289:web:29089c297d763ce8c46058",
  measurementId: "G-RN07Z9DZSZ"
};

// Initialize Firebase with your configuration
const app = initializeApp(firebaseConfig);

// Initialize Cloud Firestore and export it so other parts of your app can use it
export const db = getDatabase(app);