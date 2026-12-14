// network only, so updates show at once; a short message when offline
self.addEventListener('fetch', e => { if (e.request.mode === 'navigate') e.respondWith(fetch(e.request).catch(() => new Response('<h2>AgriPredict needs internet. Please reconnect.</h2>', { headers: { 'content-type': 'text/html' } }))); });
