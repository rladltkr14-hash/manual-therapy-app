/* 도수치료 차트 — 서비스 워커
 * 앱 껍데기(HTML·manifest·아이콘)를 기기에 캐시해 두고,
 * 다음부터는 네트워크를 기다리지 않고 바로(PIN 화면까지 0.1초) 띄운다.
 * · 같은 출처(GitHub Pages) 정적 파일만 캐시한다.
 * · GAS API(script.google.com) 요청은 건드리지 않는다 — 항상 네트워크로 최신 데이터.
 */
var CACHE = 'mt-shell-v13-4b';
var ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './apple-touch-icon.png',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      return Promise.all(ASSETS.map(function (u) {
        return c.add(new Request(u, { cache: 'reload' })).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;   // GAS API 등 다른 출처는 그대로 네트워크

  // 페이지 열기: 캐시 먼저 → 뒤에서 조용히 새 판으로 갱신 (stale-while-revalidate)
  if (req.mode === 'navigate') {
    var isAppShell = /\/(index\.html)?$/.test(url.pathname);   // 앱 진입점만 캐시로 응답
    if (!isAppShell) return;
    e.respondWith(
      caches.match('./index.html').then(function (hit) {
        var net = fetch(req).then(function (res) {
          if (res && res.ok) caches.open(CACHE).then(function (c) { c.put('./index.html', res.clone()); });
          return res;
        }).catch(function () { return hit; });
        return hit || net;
      })
    );
    return;
  }

  e.respondWith(
    caches.match(req).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.ok && res.type === 'basic') {
          caches.open(CACHE).then(function (c) { c.put(req, res.clone()); });
        }
        return res;
      });
    })
  );
});
