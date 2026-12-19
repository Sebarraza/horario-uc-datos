/*
=====================================================================
  PROPÓSITO
  - Inicializar Firebase (Firestore) usando variables de entorno
    privadas (.env.local) para las salas de horario en conjunto.

  DESCRIPCIÓN
  - Lee la configuración desde import.meta.env.VITE_FIREBASE_*.
  - Si las variables no están definidas, exporta db = null para que
    el resto de la aplicación siga funcionando sin errores.
=====================================================================
*/
import { initializeApp, getApps } from "firebase/app";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
};

export const firebaseConfigurado = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId
);

let db = null;
if (firebaseConfigurado) {
  const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
  db = getFirestore(app);
}

export { db };
