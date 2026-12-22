/* Team Elite Edlopes — service worker do app (atualização + push)
   Versão 2026.12.22.20 — manter igual ao APP_VERSION do index.html e ao
   version.json. A cada publicação nova, subir os três juntos.

   Este mesmo arquivo é publicado com dois nomes na raiz do site:
   sw.js (registrado ao abrir o app) e firebase-messaging-sw.js
   (registrado com a configuração do Firebase na URL quando o push é
   ativado). Como os dois têm o mesmo conteúdo e o mesmo escopo, um
   substituir o outro não perde nada: atualização forçada e push
   continuam funcionando.

   Regra de atualização: o index.html vem SEMPRE da rede primeiro
   (network-first, sem cache HTTP), então versão nova publicada aparece
   na próxima abertura com internet. O cache só entra se estiver sem
   internet. skipWaiting + clients.claim fazem a versão nova assumir
   na hora, e o app mostra "Nova versão — toque para atualizar". */
var APP_VERSION = "2026.12.22.20";
var CACHE_NAME = "team-elite-" + APP_VERSION;

function appBase() {
  var scope = self.registration.scope;
  return scope.replace(/assets\/$/, "");
}

self.addEventListener("install", function () {
  self.skipWaiting();
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (names) {
      return Promise.all(names.map(function (name) {
        if (name.indexOf("team-elite-") === 0 && name !== CACHE_NAME)
          return caches.delete(name);
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener("message", function (event) {
  var data = event.data || {};
  if (data.type === "SKIP_WAITING") self.skipWaiting();
  if (data.type === "GET_VERSION" && event.ports && event.ports[0])
    event.ports[0].postMessage({ version: APP_VERSION });
});

function isHtmlRequest(request, url) {
  return request.mode === "navigate" ||
    /\.html?$/i.test(url.pathname) ||
    /\/$/.test(url.pathname);
}

self.addEventListener("fetch", function (event) {
  var request = event.request;
  if (request.method !== "GET") return;
  var url;
  try { url = new URL(request.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return; /* Firebase/fontes: direto */
  if (request.headers.get("range")) return; /* vídeo: direto, sem cache */

  var path = url.pathname;
  /* arquivos que decidem a versão: sempre da rede, nunca do cache */
  if (/(^|\/)(version\.json|sw\.js|firebase-messaging-sw\.js)$/.test(path)) {
    event.respondWith(fetch(request, { cache: "no-store" }));
    return;
  }
  if (/\.mp4$/i.test(path)) return;

  if (isHtmlRequest(request, url)) {
    /* index sempre da rede primeiro; cache só sem internet */
    event.respondWith(
      fetch(request, { cache: "no-store" }).then(function (response) {
        if (response && response.ok) {
          var copy = response.clone();
          caches.open(CACHE_NAME).then(function (cache) {
            cache.put(appBase() + "index.html", copy);
          }).catch(function () {});
        }
        return response;
      }).catch(function () {
        return caches.match(appBase() + "index.html").then(function (hit) {
          if (hit) return hit;
          return caches.match(request);
        });
      })
    );
    return;
  }

  /* imagens/ícones/manifesto: mostra o guardado e atualiza por trás;
     o nome do cache muda a cada versão, então nada velho sobrevive */
  event.respondWith(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.match(request).then(function (hit) {
        var network = fetch(request).then(function (response) {
          if (response && response.ok &&
              (response.type === "basic" || response.type === "default"))
            cache.put(request, response.clone()).catch(function () {});
          return response;
        }).catch(function () { return hit; });
        return hit || network;
      });
    })
  );
});

/* ---- push em segundo plano (FCM), quando ativado pelo professor ----
   A configuração do Firebase chega pela URL de registro do
   firebase-messaging-sw.js; sem ela (registro como sw.js), esta parte
   simplesmente não liga e o resto do service worker funciona igual. */
try {
  var params = new URLSearchParams(self.location.search);
  var config = {
    apiKey: params.get("apiKey") || "",
    authDomain: params.get("authDomain") || "",
    projectId: params.get("projectId") || "",
    messagingSenderId: params.get("messagingSenderId") || "",
    appId: params.get("appId") || ""
  };
  if (config.apiKey && config.messagingSenderId) {
    importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js");
    importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js");
    firebase.initializeApp(config);
    firebase.messaging().onBackgroundMessage(function (payload) {
      var n = (payload && payload.notification) || {};
      var d = (payload && payload.data) || {};
      var title = n.title || d.title || "Team Elite Edlopes";
      var body = n.body || d.body || "Você tem um aviso novo no app.";
      self.registration.showNotification(title, {
        body: body,
        icon: appBase() + "assets/icon-192.png",
        badge: appBase() + "assets/icon-192.png",
        tag: d.tag || "team-elite",
        data: { url: d.url || "" }
      });
    });
  }
} catch (e) { /* sem push, o app e a atualização seguem normais */ }

self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  var base = appBase();
  var target = (event.notification.data && event.notification.data.url) || base;
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (list) {
      for (var i = 0; i < list.length; i++) {
        if (list[i].url.indexOf(base) === 0 && "focus" in list[i]) return list[i].focus();
      }
      if (clients.openWindow) return clients.openWindow(target);
    })
  );
});
