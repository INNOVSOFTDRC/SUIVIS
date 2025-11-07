import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getAuth } from 'firebase/auth'; // Import for Firebase Auth
import { FirebaseError } from 'firebase/app'; // Explicitly import FirebaseError for type checking

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyBG3HhELLuwJRN7mFb2gUnTpC0RFY0n1lc",
  authDomain: "suivis-f5b06.firebaseapp.com",
  projectId: "suivis-f5b06",
  storageBucket: "suivis-f5b06.firebasestorage.app",
  messagingSenderId: "619705079753",
  appId: "1:619705079753:web:ef79aa66c036367084fa18"
};

// Vérifie si les valeurs de configuration Firebase requises sont présentes.
const requiredConfigKeys: (keyof typeof firebaseConfig)[] = ['apiKey', 'authDomain', 'projectId'];
const missingKeys = requiredConfigKeys.filter(key => !firebaseConfig[key]);

if (missingKeys.length > 0) {
    const container = document.getElementById('root');
    if (container) {
        container.innerHTML = `
<div style="padding: 2rem; text-align: center; font-family: sans-serif; color: #333;">
    <h1 style="color: #F59E0B; font-size: 1.5rem;">Configuration de Firebase Manquante</h1>
    <p style="margin-top: 1rem;">La configuration Firebase dans <code>services/firebaseClient.ts</code> est incomplète. Clés manquantes : ${missingKeys.join(', ')}</p>
</div>
`;
    }
    throw new Error(`La configuration Firebase est incomplète. Clés manquantes : ${missingKeys.join(', ')}`);
}

// Initialise Firebase
const app = initializeApp(firebaseConfig);

// Initialise Cloud Firestore et obtient une référence au service
export const db = getFirestore(app);
// Initialise Firebase Auth
export const auth = getAuth(app);
