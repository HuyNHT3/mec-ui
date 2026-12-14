const CACHE_NAME = 'mec-ui-v2';

const APP_SHELL_ASSETS = [
    './',
    './index.html',
    './css/styles.css',
    './js/app.js',
    './js/schedule-utils.js',
    './manifest.webmanifest',
    './assets/icons/icon-192.png',
    './assets/icons/icon-512.png',
    './assets/icons/apple-touch-icon.png',
    './assets/icons/icon.svg'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => cache.addAll(APP_SHELL_ASSETS))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(
                keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
            ))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    if (event.request.method !== 'GET') return;

    const url = new URL(event.request.url);

    // 1. Dữ liệu lịch học: luôn ưu tiên mạng (Network-First), lưu theo key cố định để không kẹt cache cũ
    if (url.origin === self.location.origin && url.pathname.endsWith('/analyzed_result.json')) {
        event.respondWith(handleScheduleJson(event.request));
        return;
    }

    // 2. Tài nguyên tĩnh icon / manifest: Cache-First
    if (url.origin === self.location.origin && (url.pathname.includes('/assets/') || url.pathname.endsWith('/manifest.webmanifest'))) {
        event.respondWith(cacheFirst(event.request));
        return;
    }

    // 3. App shell (HTML, JS, CSS) & CDN ngoài: Network-First kèm fallback cache khi offline
    event.respondWith(networkFirst(event.request));
});

async function handleScheduleJson(request) {
    const cache = await caches.open(CACHE_NAME);
    const canonicalKey = './analyzed_result.json';

    try {
        const networkResponse = await fetch(request, { cache: 'no-store' });
        if (networkResponse && networkResponse.ok) {
            cache.put(canonicalKey, networkResponse.clone());
        }
        return networkResponse;
    } catch {
        const cached = await cache.match(canonicalKey);
        if (cached) return cached;

        return new Response(
            JSON.stringify({ error: 'Offline: không thể tải dữ liệu lịch học.' }),
            {
                status: 503,
                statusText: 'Service Unavailable',
                headers: { 'Content-Type': 'application/json; charset=utf-8' }
            }
        );
    }
}

async function cacheFirst(request) {
    const cached = await caches.match(request);
    if (cached) return cached;

    const response = await fetch(request);
    if (response && response.ok) {
        const cache = await caches.open(CACHE_NAME);
        cache.put(request, response.clone());
    }
    return response;
}

async function networkFirst(request) {
    const cache = await caches.open(CACHE_NAME);

    try {
        const response = await fetch(request);
        if (response && (response.ok || response.type === 'opaque')) {
            cache.put(request, response.clone());
        }
        return response;
    } catch {
        const cached = await cache.match(request);
        if (cached) return cached;

        if (request.mode === 'navigate') {
            const fallbackPage = await cache.match('./index.html');
            if (fallbackPage) return fallbackPage;
        }

        return new Response('Offline', { status: 503, statusText: 'Service Unavailable' });
    }
}
