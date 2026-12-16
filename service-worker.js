'use strict';

/*
 * Service worker NutriCore — PWA installable, 100 % statique (GitHub Pages).
 *
 * Stratégie :
 * - App shell mis en cache à l'installation (page, CSS, JS, manifest, icônes).
 * - Assets de même origine : cache-first avec mise à jour en arrière-plan
 *   (stale-while-revalidate). Les assets versionnés (?v=...) changent d'URL
 *   à chaque version, donc une nouvelle version est récupérée dès que la
 *   page mise à jour la demande.
 * - Navigations : réseau d'abord (pour recevoir les mises à jour), repli sur
 *   index.html en cache hors ligne.
 * - Liens et images externes (boutiques Gymshark, Prozis, etc.) : jamais interceptés,
 *   jamais mis en cache.
 *
 * Tous les chemins sont relatifs : le site vit sous le sous-chemin
 * /nutricore/ sur GitHub Pages, le scope du service worker suit
 * automatiquement l'emplacement de ce fichier.
 */

// À incrémenter quand l'app shell change, pour purger les anciens caches.
const CACHE_NAME = 'nutricore-cache-v10';

// Version des assets, à garder alignée avec les ?v= de index.html.
const ASSET_VERSION = '20261216-2';

const APP_SHELL = [
  './',
  './index.html',
  `./style.css?v=${ASSET_VERSION}`,
  `./app.js?v=${ASSET_VERSION}`,
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Uniquement les GET de même origine : les liens externes (boutiques)
  // et tout le reste passent directement au réseau, sans cache.
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Navigations : réseau d'abord, repli hors ligne sur index.html en cache.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy));
          return response;
        })
        .catch(() => caches.match('./index.html', { ignoreSearch: true })
          .then((cached) => cached || caches.match('./', { ignoreSearch: true })))
    );
    return;
  }

  // Assets (CSS, JS, manifest, icônes...) : cache-first, avec
  // rafraîchissement en arrière-plan pour la visite suivante.
  event.respondWith(
    caches.open(CACHE_NAME).then((cache) => cache.match(request).then((cached) => {
      const network = fetch(request)
        .then((response) => {
          if (response && response.ok) {
            cache.put(request, response.clone());
          }
          return response;
        })
        .catch(() => cached);
      return cached || network;
    }))
  );
});
