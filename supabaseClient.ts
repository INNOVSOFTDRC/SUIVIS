import { createClient } from '@supabase/supabase-js';
// Fix: Import Decision and SoulStatus enums to resolve type errors.
import { Soul, Report, Decision, SoulStatus } from '../types';

// IMPORTANT: Replace with your actual Supabase project URL and anon key.
// You can find these in your Supabase project settings -> API.
// It's recommended to use environment variables for this in a real application.
const supabaseUrl = process.env.SUPABASE_URL || 'YOUR_SUPABASE_URL';
const supabaseKey = process.env.SUPABASE_KEY || 'YOUR_SUPABASE_ANON_KEY';

if (supabaseUrl === 'YOUR_SUPABASE_URL' || supabaseKey === 'YOUR_SUPABASE_ANON_KEY') {
    const container = document.getElementById('root');
    if (container) {
        container.innerHTML = `
<div style="padding: 2rem; text-align: center; font-family: sans-serif;">
    <h1 style="color: #EF4444; font-size: 1.5rem;">Configuration de Supabase requise</h1>
    <p style="margin-top: 1rem;">Veuillez mettre à jour le fichier <strong>services/supabaseClient.ts</strong> avec l'URL de votre projet Supabase et votre clé anonyme (anon key).</p>
    <p style="margin-top: 0.5rem;">Vous trouverez ces informations dans les paramètres de votre projet Supabase sous "API".</p>
</div>
`;
    }
    throw new Error("Supabase URL or Key is not configured. Please update services/supabaseClient.ts with your project credentials.");
}

// Define TypeScript interfaces for your database tables.
// This provides type safety and autocompletion when working with Supabase.
interface Database {
  public: {
    Tables: {
      souls: {
        Row: Soul;
        Insert: Partial<Soul>;
        Update: Partial<Soul>;
      };
      reports: {
        Row: Report;
        Insert: Partial<Report>;
        Update: Partial<Report>;
      };
    };
    Enums: {
        decision: Decision;
        soul_status: SoulStatus
    }
  };
}


export const supabase = createClient<Database>(supabaseUrl, supabaseKey);
