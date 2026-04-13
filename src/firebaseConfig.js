// src/firebaseConfig.js

import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth"; // <-- ADICIONADO
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import { getFunctions } from "firebase/functions"; // <-- ADICIONADO

// A sua configuração do Firebase
const firebaseConfig = {
  apiKey: "AIzaSyCg3egQnRlSkFjB8VooDnixM7N0EiBCyI4",
  authDomain: "app-assistencia-infocel.firebaseapp.com",
  projectId: "app-assistencia-infocel",
  storageBucket: "app-assistencia-infocel.firebasestorage.app",
  messagingSenderId: "501694582373",
  appId: "1:501694582373:web:6e8485176b1b58466a008c"
};

// 1. Inicializa o Firebase e exporta a instância principal 'app'
export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app); // <-- ADICIONADO
export const db = getFirestore(app);
export const storage = getStorage(app);
export const functions = getFunctions(app, 'us-central1'); // Ex: 'southamerica-east1'