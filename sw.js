// ===== Service Worker for Fishing Platform PWA =====
// Version: 2.0 - Offline-First Architecture
// Last Updated: 2026-07-09

const APP_NAME = 'fishing-platform';
const CACHE_NAME = `${APP_NAME}-cache-v2`;
const STATIC_CACHE = `${APP_NAME}-static-v2`;
const DYNAMIC_CACHE = `${APP_NAME}-dynamic-v2`;
const IMAGE_CACHE = `${APP_NAME}-images-v1`;

// Files to cache immediately on install
const STATIC_FILES = [
    '/',
    '/index.html',
    '/css/style.css',
    '/js/app.js',
    '/js/database.js',
    '/manifest.json',
    'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
    'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
    'https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.min.js',
    'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js',
    'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css',
    'https://fonts.googleapis.com/css2?family=Tajawal:wght@300;400;500;700;800&display=swap'
];

// ===== INSTALL EVENT =====
self.addEventListener('install', (event) => {
    console.log('[SW] 📦 Installing Service Worker v2.0...');

    // Skip waiting to activate immediately
    self.skipWaiting();

    event.waitUntil(
        caches.open(STATIC_CACHE)
            .then((cache) => {
                console.log('[SW] ✅ Caching static assets...');
                return cache.addAll(STATIC_FILES);
            })
            .catch((error) => {
                console.error('[SW] ❌ Failed to cache static assets:', error);
            })
    );
});

// ===== ACTIVATE EVENT =====
self.addEventListener('activate', (event) => {
    console.log('[SW] 🚀 Activating Service Worker...');

    event.waitUntil(
        Promise.all([
            // Take control of all clients immediately
            clients.claim(),
            // Clean up old caches
            caches.keys().then((cacheNames) => {
                return Promise.all(
                    cacheNames
                        .filter((name) => {
                            return name.startsWith(APP_NAME) && 
                                   name !== STATIC_CACHE && 
                                   name !== DYNAMIC_CACHE &&
                                   name !== IMAGE_CACHE;
                        })
                        .map((name) => {
                            console.log(`[SW] 🗑️ Deleting old cache: ${name}`);
                            return caches.delete(name);
                        })
                );
            })
        ])
    );
});

// ===== FETCH EVENT - Intelligent Caching =====
self.addEventListener('fetch', (event) => {
    const { request } = event;
    const url = new URL(request.url);

    // Skip non-GET requests and chrome-extension requests
    if (request.method !== 'GET' || url.protocol === 'chrome-extension:') {
        return;
    }

    // Strategy 1: Cache First for static assets (CSS, JS, Fonts)
    if (request.destination === 'script' || 
        request.destination === 'style' || 
        request.destination === 'font' ||
        url.pathname.endsWith('.css') ||
        url.pathname.endsWith('.js')) {

        event.respondWith(cacheFirst(request, STATIC_CACHE));
        return;
    }

    // Strategy 2: Stale While Revalidate for images
    if (request.destination === 'image') {
        event.respondWith(staleWhileRevalidate(request, IMAGE_CACHE));
        return;
    }

    // Strategy 3: Network First for API calls (if any)
    if (url.pathname.startsWith('/api/')) {
        event.respondWith(networkFirst(request, DYNAMIC_CACHE));
        return;
    }

    // Strategy 4: Cache First for HTML pages (offline support)
    if (request.destination === 'document' || request.mode === 'navigate') {
        event.respondWith(
            cacheFirst(request, STATIC_CACHE)
                .catch(() => {
                    // Fallback to offline page if available
                    return caches.match('/index.html');
                })
        );
        return;
    }

    // Default: Network with cache fallback
    event.respondWith(networkFirst(request, DYNAMIC_CACHE));
});

// ===== CACHING STRATEGIES =====

// Cache First: Return from cache, fetch from network if not cached
async function cacheFirst(request, cacheName) {
    const cache = await caches.open(cacheName);
    const cached = await cache.match(request);

    if (cached) {
        return cached;
    }

    try {
        const networkResponse = await fetch(request);
        if (networkResponse && networkResponse.status === 200) {
            cache.put(request, networkResponse.clone());
        }
        return networkResponse;
    } catch (error) {
        console.error('[SW] ❌ CacheFirst failed:', error);
        throw error;
    }
}

// Network First: Try network first, fallback to cache
async function networkFirst(request, cacheName) {
    const cache = await caches.open(cacheName);

    try {
        const networkResponse = await fetch(request);
        if (networkResponse && networkResponse.status === 200) {
            cache.put(request, networkResponse.clone());
        }
        return networkResponse;
    } catch (error) {
        const cached = await cache.match(request);
        if (cached) {
            return cached;
        }
        throw error;
    }
}

// Stale While Revalidate: Return cached immediately, update in background
async function staleWhileRevalidate(request, cacheName) {
    const cache = await caches.open(cacheName);
    const cached = await cache.match(request);

    const networkFetch = fetch(request)
        .then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200) {
                cache.put(request, networkResponse.clone());
            }
            return networkResponse;
        })
        .catch((error) => {
            console.log('[SW] ⚠️ Network fetch failed, using cache:', error.message);
        });

    return cached || networkFetch;
}

// ===== BACKGROUND SYNC =====
self.addEventListener('sync', (event) => {
    if (event.tag === 'sync-data') {
        console.log('[SW] 🔄 Background sync triggered');
        event.waitUntil(syncPendingData());
    }
});

async function syncPendingData() {
    // This would sync pending data when back online
    // Implementation depends on your IndexedDB structure
    console.log('[SW] ✅ Background sync completed');
}

// ===== PUSH NOTIFICATIONS (Optional) =====
self.addEventListener('push', (event) => {
    if (event.data) {
        const data = event.data.json();
        const options = {
            body: data.body || 'إشعار جديد',
            icon: '/icons/icon-192x192.png',
            badge: '/icons/icon-72x72.png',
            dir: 'rtl',
            lang: 'ar',
            vibrate: [200, 100, 200],
            data: data.data || {},
            actions: [
                { action: 'open', title: 'فتح' },
                { action: 'close', title: 'إغلاق' }
            ]
        };

        event.waitUntil(
            self.registration.showNotification(data.title || 'منصة الصيد', options)
        );
    }
});

self.addEventListener('notificationclick', (event) => {
    event.notification.close();

    if (event.action === 'open' || !event.action) {
        event.waitUntil(
            clients.openWindow('/')
        );
    }
});

// ===== MESSAGE HANDLING (from main thread) =====
self.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'SKIP_WAITING') {
        self.skipWaiting();
    }

    if (event.data && event.data.type === 'CLEAR_CACHES') {
        event.waitUntil(
            caches.keys().then((cacheNames) => {
                return Promise.all(
                    cacheNames.map((name) => caches.delete(name))
                );
            })
        );
    }
});

// ===== PERIODIC SYNC (if supported) =====
self.addEventListener('periodicsync', (event) => {
    if (event.tag === 'check-updates') {
        event.waitUntil(checkForUpdates());
    }
});

async function checkForUpdates() {
    console.log('[SW] 🔍 Checking for updates...');
    // Implement update checking logic here
}

console.log('[SW] 🎣 Fishing Platform Service Worker loaded');
