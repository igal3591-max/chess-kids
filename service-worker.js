// Chess Kids - Service Worker

const CACHE_NAME = "chess-kids-v13";


const FILES_TO_CACHE = [
    "./",
    "./index.html",
    "./style.css",
    "./app.js",
    "./chess.min.js",
    "./chess_app_database.json",
    "./mate1_exam_20_preliminary.json",
    "./manifest.webmanifest",
    "./icons/chess-icon-192.png",
    "./icons/chess-icon-512.png",
    "./pieces/wK.svg",
    "./pieces/wQ.svg",
    "./pieces/wR.svg",
    "./pieces/wB.svg",
    "./pieces/wN.svg",
    "./pieces/wP.svg",
    "./pieces/bK.svg",
    "./pieces/bQ.svg",
    "./pieces/bR.svg",
    "./pieces/bB.svg",
    "./pieces/bN.svg",
    "./pieces/bP.svg",
    "./mate2/",
    "./mate2/index.html",
    "./mate2/mate2_puzzles_99.json",
    "./mate2/mate2_exam_20.json",
    "./mate2/stockfish/stockfish-19-lite-single.js",
   "./mate2/stockfish/stockfish-19-lite-single.wasm",

"./mate2/images/sacrifice-example-1.png",
"./mate2/images/sacrifice-example-2.png",

"./licenses/index.html",
"./licenses/GPL-2.0.txt",
"./licenses/GPL-3.0.txt",
"./licenses/chess-js-LICENSE.txt",
"./licenses/STOCKFISH-SOURCE.txt",
"./licenses/THIRD-PARTY-NOTICES.txt",
"./licenses/source/stockfish.js-19.0.1.zip",
"./licenses/source/nn-61e7af4bb97d.nnue"
];


// Install: cache application files
self.addEventListener("install", event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(FILES_TO_CACHE))
            .then(() => self.skipWaiting())
    );
});

// Activate: remove old caches
self.addEventListener("activate", event => {
    event.waitUntil(
        caches.keys().then(keys => {
            return Promise.all(
                keys
                  .filter(key =>
    key.startsWith("chess-kids-") &&
    key !== CACHE_NAME
)
                    .map(key => caches.delete(key))
            );
        })
    );
});

// Fetch: use cache when available
self.addEventListener("fetch", event => {
    if (event.request.method !== "GET") {
        return;
    }

    // Only handle files from this application
    if (new URL(event.request.url).origin !== self.location.origin) {
        return;
    }

   event.respondWith(
    fetch(event.request)
        .then(response => {
            if (response.ok && event.request.method === "GET") {
                const copy = response.clone();

                caches.open(CACHE_NAME).then(cache => {
                    cache.put(event.request, copy);
                });
            }

            return response;
        })
       .catch(async () => {
    const cache = await caches.open(CACHE_NAME);

    const cached = await cache.match(event.request);
    if (cached) {
        return cached;
    }

    const url = new URL(event.request.url);

    const trackingParams = [
        "utm_source",
        "utm_medium",
        "utm_campaign",
        "utm_term",
        "utm_content",
        "utm_id",
        "fbclid",
        "gclid"
    ];

    trackingParams.forEach(param => {
        url.searchParams.delete(param);
    });

    const fallback = await cache.match(url.href);

    return fallback || Response.error();
})
);
});