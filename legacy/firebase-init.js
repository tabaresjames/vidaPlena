// firebase-init.js
const firebaseConfig = {
    apiKey: "REDACTED_API_KEY",
    authDomain: "REDACTED_PROJECT.firebaseapp.com",
    projectId: "REDACTED_PROJECT",
    storageBucket: "REDACTED_PROJECT.appspot.com",
    messagingSenderId: "REDACTED",
    appId: "REDACTED",
    measurementId: "REDACTED"
};

// Initialize Firebase
const app = firebase.initializeApp(firebaseConfig);

// Get a reference to the Firestore database
const db = firebase.firestore();

console.log("Firebase inicializado correctamente.");