import React, { useState } from 'react';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail } from 'firebase/auth';
import { FirebaseError } from 'firebase/app'; // Correct import for FirebaseError
import { auth } from '../services/firebaseClient';
import { createEvangelistProfile, verifyEvangelistEmailAndPhone } from '../services/dbService'; // Import new verification function
import { Evangelist } from '../types';
import { Spinner } from './common'; // Import Spinner

interface AuthPageProps {
  onAuthSuccess: () => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({ onAuthSuccess }) => {
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [address, setAddress] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [resetMessage, setResetMessage] = useState('');
  const [showForgotPassword, setShowForgotPassword] = useState(false); // State to control forgot password UI

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setResetMessage('');
    setLoading(true);

    try {
      if (isRegister) {
        // Registration
        if (!fullName || !whatsappNumber || !address) {
          setError('Veuillez remplir tous les champs obligatoires.');
          setLoading(false);
          return;
        }

        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        const uid = userCredential.user.uid;

        // Note: The 'id' and 'availability' fields are handled by dbService
        const evangelistProfileData: Omit<Evangelist, 'id' | 'availability' | 'lastAvailabilityUpdate'> = {
          fullName,
          whatsappNumber,
          address,
          email: email,
        };
        await createEvangelistProfile(uid, evangelistProfileData);
        onAuthSuccess(); // Notify parent of success
      } else {
        // Login
        await signInWithEmailAndPassword(auth, email, password);
        onAuthSuccess(); // Notify parent of success
      }
    } catch (err: any) {
      if (err instanceof FirebaseError) {
        switch (err.code) {
          case 'auth/email-already-in-use':
            setError('Cette adresse e-mail est déjà utilisée.');
            break;
          case 'auth/invalid-email':
            setError('L\'adresse e-mail n\'est pas valide.');
            break;
          case 'auth/weak-password':
            setError('Le mot de passe doit contenir au moins 6 caractères.');
            break;
          case 'auth/invalid-credential':
            setError('Adresse e-mail ou mot de passe incorrect.');
            break;
          case 'auth/missing-password':
            setError('Veuillez entrer un mot de passe.');
            break;
          default:
            setError(`Erreur d'authentification : ${err.message}`);
        }
      } else if (err && typeof err === 'object' && 'message' in err) {
        setError(err.message as string);
      }
      else {
        setError(`Une erreur inattendue s'est produite : ${err.message || String(err)}`);
      }
      console.error('Authentication error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    setError('');
    setResetMessage('');
    if (!email) {
      setError('Veuillez entrer votre adresse e-mail.');
      return;
    }
    if (!whatsappNumber) {
      setError('Veuillez entrer votre numéro WhatsApp pour la vérification.');
      return;
    }

    setLoading(true);
    try {
      const isVerified = await verifyEvangelistEmailAndPhone(email, whatsappNumber);
      if (!isVerified) {
        setError('La combinaison e-mail et numéro WhatsApp ne correspond à aucun compte enregistré.');
        setLoading(false);
        return;
      }

      // If verified, send password reset email via Firebase
      await sendPasswordResetEmail(auth, email);
      setResetMessage('Un e-mail de réinitialisation de mot de passe a été envoyé à votre adresse e-mail. Veuillez vérifier votre boîte de réception pour finaliser le changement de mot de passe.');
      setShowForgotPassword(false); // Hide forgot password UI after sending email
      setEmail(''); // Clear email after initiating reset
      setWhatsappNumber(''); // Clear whatsapp number
    } catch (err: any) {
      if (err instanceof FirebaseError) {
        switch (err.code) {
          case 'auth/invalid-email':
            setError('L\'adresse e-mail n\'est pas valide.');
            break;
          case 'auth/user-not-found':
            setError('Aucun utilisateur trouvé avec cette adresse e-mail.');
            break;
          default:
            setError(`Erreur lors de l'envoi de l'e-mail de réinitialisation : ${err.message}`);
        }
      } else {
        setError(`Une erreur inattendue est survenue lors de la réinitialisation : ${err.message || String(err)}`);
      }
      console.error('Password reset error:', err);
    } finally {
      setLoading(false);
    }
  };


  const toggleForgotPassword = () => {
    setShowForgotPassword(prev => !prev);
    setError('');
    setResetMessage('');
    setWhatsappNumber(''); // Clear phone number when toggling
    setPassword(''); // Clear password when toggling
    setEmail(''); // Clear email when toggling
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-slate-100 dark:bg-slate-900">
      <div className="bg-white dark:bg-slate-800 p-8 rounded-xl shadow-lg w-full max-w-md">
        <h1 className="text-3xl font-bold text-center text-blue-600 dark:text-blue-400 mb-8">
          SUIVIS PRO
        </h1>
        <h2 className="text-2xl font-semibold text-center text-gray-800 dark:text-white mb-6">
          {isRegister ? 'Créer un compte' : (showForgotPassword ? 'Récupérer le Compte' : 'Connexion')}
        </h2>

        {error && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative mb-4" role="alert">
            <strong className="font-bold">Erreur :</strong>
            <span className="block sm:inline ml-2">{error}</span>
          </div>
        )}
        {resetMessage && (
          <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded relative mb-4" role="alert">
            <strong className="font-bold">Succès :</strong>
            <span className="block sm:inline ml-2">{resetMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
              Adresse e-mail
            </label>
            <input
              type="email"
              id="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="mt-1 block w-full px-3 py-2 bg-slate-100 dark:bg-slate-700 border border-gray-300 dark:border-slate-600 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 text-gray-900 dark:text-white"
            />
          </div>
          {!showForgotPassword && ( // Hide password field if in forgot password mode
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Mot de passe
              </label>
              <input
                type="password"
                id="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="mt-1 block w-full px-3 py-2 bg-slate-100 dark:bg-slate-700 border border-gray-300 dark:border-slate-600 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 text-gray-900 dark:text-white"
              />
            </div>
          )}


          {isRegister && (
            <>
              <div>
                <label htmlFor="fullName" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                  Nom complet
                </label>
                <input
                  type="text"
                  id="fullName"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  className="mt-1 block w-full px-3 py-2 bg-slate-100 dark:bg-slate-700 border border-gray-300 dark:border-slate-600 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 text-gray-900 dark:text-white"
                />
              </div>
              <div>
                <label htmlFor="whatsappNumber" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                  Numéro WhatsApp
                </label>
                <input
                  type="tel"
                  id="whatsappNumber"
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  required
                  className="mt-1 block w-full px-3 py-2 bg-slate-100 dark:bg-slate-700 border border-gray-300 dark:border-slate-600 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 text-gray-900 dark:text-white"
                />
              </div>
              <div>
                <label htmlFor="address" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                  Adresse (Ville, Pays, etc.)
                </label>
                <input
                  type="text"
                  id="address"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  required
                  className="mt-1 block w-full px-3 py-2 bg-slate-100 dark:bg-slate-700 border border-gray-300 dark:border-slate-600 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 text-gray-900 dark:text-white"
                />
              </div>
            </>
          )}

          {showForgotPassword && !isRegister && (
            <div>
              <label htmlFor="recoveryWhatsappNumber" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Numéro WhatsApp enregistré
              </label>
              <input
                type="tel"
                id="recoveryWhatsappNumber"
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                required
                className="mt-1 block w-full px-3 py-2 bg-slate-100 dark:bg-slate-700 border border-gray-300 dark:border-slate-600 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 text-gray-900 dark:text-white"
              />
            </div>
          )}

          {!showForgotPassword && (
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 text-white py-2 px-4 rounded-md font-semibold hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 dark:focus:ring-offset-slate-800 transition-colors duration-200"
            >
              {loading ? <Spinner className="w-5 h-5 animate-spin mx-auto" /> : (isRegister ? 'S\'inscrire' : 'Se connecter')}
            </button>
          )}
          {showForgotPassword && !isRegister && (
             <button
              type="button"
              onClick={handleResetPassword}
              disabled={loading}
              className="w-full bg-blue-600 text-white py-2 px-4 rounded-md font-semibold hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 dark:focus:ring-offset-slate-800 transition-colors duration-200"
            >
              {loading ? <Spinner className="w-5 h-5 animate-spin mx-auto" /> : 'Réinitialiser mon mot de passe'}
            </button>
          )}
        </form>

        {!isRegister && (
            <div className="mt-4 text-center flex justify-center space-x-4">
                <button
                    type="button"
                    onClick={toggleForgotPassword}
                    disabled={loading}
                    className="text-blue-600 hover:text-blue-800 font-medium text-sm"
                >
                    {showForgotPassword ? 'Annuler la récupération' : 'Mot de passe oublié ?'}
                </button>
            </div>
        )}

        <p className="mt-6 text-center text-gray-600 dark:text-gray-400">
          {isRegister ? 'Vous avez déjà un compte ? ' : 'Pas encore de compte ? '}
          <button
            type="button"
            onClick={() => {
              setIsRegister(!isRegister);
              setError('');
              setResetMessage('');
              setShowForgotPassword(false); // Reset recovery state when switching modes
              setWhatsappNumber(''); // Clear phone number when switching modes
              setPassword(''); // Clear password when switching modes
              setEmail('');
            }}
            className="text-blue-600 hover:text-blue-800 font-medium"
          >
            {isRegister ? 'Se connecter' : 'S\'inscrire'}
          </button>
        </p>
      </div>
    </div>
  );
};