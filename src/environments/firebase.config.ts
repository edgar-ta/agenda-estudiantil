// ÚNICO lugar con las credenciales de Firebase.
// Para cambiar de proyecto: Consola de Firebase > Configuración del proyecto > Tus apps > Configuración del SDK.
// La app (environment.ts / environment.prod.ts) y el service worker (vía main.ts) leen estos valores.
export const firebaseConfig = {
  apiKey: "AIzaSyCbmn4O2rjJbL8tgTMdH3mj8E2Qg-9bLAc",
  authDomain: "proyecto-pwa-4e194.firebaseapp.com",
  projectId: "proyecto-pwa-4e194",
  storageBucket: "proyecto-pwa-4e194.firebasestorage.app",
  messagingSenderId: "435438573240",
  appId: "1:435438573240:web:3c9d6cb54e4758c5b1864d",
  measurementId: "G-B49S4N7PX1"
};

// Cloud Messaging > Certificados push web > Par de claves (clave pública).
export const fcmVapidKey = 'BCm1zZaoLY8g7Ai_0WoW36Pvud20qxsAybWOZMf0KMg5FbrCdZjnZD54nPQn0PadYW3eU2doeVqbLpe6hBoFekU';
