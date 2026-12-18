// firebase-init.js
const firebaseConfig = {
    apiKey: "AIzaSyAqxBk2-ylLKAb77_FYAlTl3HyV7kdtdSQ",
    authDomain: "citas-medicas-de-una-clinica.firebaseapp.com",
    projectId: "citas-medicas-de-una-clinica",
    storageBucket: "citas-medicas-de-una-clinica.appspot.com",
    messagingSenderId: "369622829616",
    appId: "1:369622829616:web:e220a3057664b45131fbf5",
    measurementId: "G-RHJ3L6BVH3"
};

// Initialize Firebase
const app = firebase.initializeApp(firebaseConfig);

// Get a reference to the Firestore database
const db = firebase.firestore();

console.log("Firebase inicializado correctamente.");