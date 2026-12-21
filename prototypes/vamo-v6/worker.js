self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()))
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()))
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url)
 if(url.origin!==self.location.origin||event.request.method!=='GET')return
 const key=url.pathname==='/'?'/index.html':url.pathname
 event.respondWith(fetch(event.request).catch(async()=>await caches.match(key,{cacheName:'vamo-local-6-1'})||Response.error()))
})
