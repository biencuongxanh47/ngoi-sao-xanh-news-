/* NGÔI SAO XANH NEWS - PWA Service Worker */

const CACHE_NAME = 'ngoi-sao-xanh-news-pwa-v2';
const CACHE_PREFIX = 'ngoi-sao-xanh-news-pwa-';

const APP_SHELL = [
  './',
  './index.html',
  './manifest.json',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/apple-touch-icon.png'
];

// Cài phiên bản mới nhưng chưa tự động kích hoạt.
// Chờ người dùng đồng ý cập nhật.
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_SHELL))
  );
});

// Chỉ kích hoạt phiên bản mới khi trang web gửi thông điệp.
self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// Xóa cache phiên bản cũ và nhận quyền điều khiển.
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys
          .filter(key =>
            key.startsWith(CACHE_PREFIX) &&
            key !== CACHE_NAME
          )
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

// Xử lý yêu cầu tải tài nguyên.
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);

  // Không can thiệp API, POST hoặc tài nguyên ngoài tên miền.
  if (
    request.method !== 'GET' ||
    url.origin !== self.location.origin
  ) {
    return;
  }

  // Trang chính: ưu tiên tải bản mới từ máy chủ.
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request, {
          cache: 'no-cache'
        });

        if (response && response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put('./index.html', response.clone());
        }

        return response;

      } catch (error) {
        const cached = await caches.match('./index.html');

        if (cached) {
          return cached;
        }

        throw error;
      }
    })());

    return;
  }

  // Tài nguyên nội bộ: ưu tiên cache, cập nhật nền khi có mạng.
  event.respondWith((async () => {
    const cached = await caches.match(request);

    const networkPromise = fetch(request)
      .then(async response => {
        if (response && response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());
        }

        return response;
      })
      .catch(() => cached);

    return cached || networkPromise;
  })());
});
