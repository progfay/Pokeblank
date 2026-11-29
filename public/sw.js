// 初回アクセス時に取得したものをキャッシュし、オフラインでも動かす
const CACHE = "pokeblank-v1";

const PAGES = ["./", "./endless/", "./timeattack/"];

// インストール時に全ページと、各ページが参照する JS/CSS/アイコン等をまとめて取得する
async function precache() {
  const cache = await caches.open(CACHE);
  const urls = new Set(["./manifest.webmanifest", "./favicon.svg", "./icon-192.png", "./icon-512.png"].map((u) => new URL(u, location).href));
  for (const page of PAGES) {
    const url = new URL(page, location).href;
    const res = await fetch(url);
    await cache.put(url, res.clone());
    urls.add(url);
    const html = await res.text();
    for (const m of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
      const u = new URL(m[1], url);
      if (u.origin === location.origin) urls.add(u.href);
    }
  }
  await cache.addAll([...urls]);
}

self.addEventListener("install", (e) => {
  e.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// ネットワーク優先、失敗時はキャッシュ (ハッシュ付きアセットも同様に扱って簡潔に)
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true })),
  );
});
