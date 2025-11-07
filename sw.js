const CACHE_NAME = 'suivis-pro-cache-v1';
const urlsToCache = [
  '/',
  '/index.html',
  // The main application entry point (will likely be transpiled to a JS bundle in a real build)
  '/index.tsx', // As per script src in index.html
  '/manifest.json',
  '/vite.svg', // App icon
  'https://cdn.tailwindcss.com', // External CSS framework

  // Essential JavaScript libraries from aistudiocdn.com (from importmap)
  // Using concrete versions based on the provided importmap
  'https://aistudiocdn.com/react@19.2.0', 
  'https://aistudiocdn.com/react@19.2.0/index.js', // Common entry point for module import
  'https://aistudiocdn.com/react-dom@19.2.0',
  'https://aistudiocdn.com/react-dom@19.2.0/index.js', // Common entry point for module import
  'https://aistudiocdn.com/@google/genai@1.29.0', // Main entry point for the genai SDK
  'https://aistudiocdn.com/@supabase/supabase-js@2.80.0/dist/module/index.js', // Explicit path for Supabase module

  // Firebase libraries from gstatic.com (from importmap)
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js',
  // Note: For the 'firebase/' prefix, if other specific sub-modules are imported (e.g., 'firebase/analytics'),
  // they would need their own explicit entries here.
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('Cache ouvert');
        return cache.addAll(urlsToCache).catch(error => {
          console.error('Échec de la mise en cache de certaines URLs:', error);
          // Permettre au SW de s'installer même si certaines ressources échouent
          return Promise.resolve();
        });
      })
  );
});

self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request)
      .then((response) => {
        // Cache hit - renvoyer la réponse du cache
        if (response) {
          return response;
        }

        // Aucune correspondance dans le cache - récupérer depuis le réseau
        // Et mettre en cache la nouvelle ressource pour les requêtes futures
        return fetch(event.request)
          .then((response) => {
            // Vérifier si nous avons reçu une réponse valide
            if (!response || response.status !== 200 || response.type !== 'basic') {
              return response;
            }

            // Cloner la réponse. Une réponse est un flux et ne peut être consommée qu'une seule fois.
            // Nous devons la consommer ici pour le cache et retourner la version clonée au navigateur.
            const responseToCache = response.clone();

            caches.open(CACHE_NAME)
              .then((cache) => {
                cache.put(event.request, responseToCache);
              });

            return response;
          })
          .catch(error => {
            console.error('Erreur de récupération:', error);
            // Ici, vous pouvez servir une page hors ligne générique si nécessaire
            // Par exemple: return caches.match('/offline.html');
            return new Response('Connexion hors ligne', {
              status: 503,
              statusText: 'Service Unavailable',
              headers: new Headers({'Content-Type': 'text/plain'})
            });
          });
      })
  );
});

self.addEventListener('activate', (event) => {
  const cacheWhitelist = [CACHE_NAME];
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheWhitelist.indexOf(cacheName) === -1) {
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
});