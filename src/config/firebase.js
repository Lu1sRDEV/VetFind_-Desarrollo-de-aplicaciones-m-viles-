// Importa las funciones necesarias del SDK modular de Firebase (v9 / v10)
import { initializeApp, getApps, getApp } from 'firebase/app';
import { initializeAuth, getAuth, getReactNativePersistence } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import AsyncStorage from '@react-native-async-storage/async-storage';


// 1. Tus credenciales oficiales obtenidas desde la consola de Firebase
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyA4V7tJZ3kzaSVGLBP8eQSJGMjQ_x1T5xE",
  authDomain: "vetfind-8a09a.firebaseapp.com",
  projectId: "vetfind-8a09a",
  storageBucket: "vetfind-8a09a.firebasestorage.app",
  messagingSenderId: "855544983043",
  appId: "1:855544983043:web:c8302e51bcd621c9c2e836",
  measurementId: "G-K450DGW18W"
};

// Initialize Firebase de forma idempotente y segura en builds nativos
const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

// Inicializar Firebase Authentication configurado con persistencia local para React Native
let authInstance;
try {
  authInstance = initializeAuth(app, {
    persistence:
      typeof getReactNativePersistence === 'function'
        ? getReactNativePersistence(AsyncStorage)
        : undefined,
  });
} catch (e) {
  authInstance = getAuth(app);
}
export const auth = authInstance;

// 4. Inicializar Cloud Firestore (Base de datos para usuarios y perfiles)
export const db = getFirestore(app);

// 5. Inicializar Firebase Storage (Para almacenar las fotos de perfil y avistamientos)
export const storage = getStorage(app);