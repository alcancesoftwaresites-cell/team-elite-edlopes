/* Team Elite Edlopes — Firebase Cloud Messaging (Web Push)
   Service worker de mensagens em segundo plano: é ele que mostra a
   notificação no celular/computador quando o app está fechado ou em
   segundo plano, depois que o envio for ligado no Firebase (Cloud
   Messaging + chave VAPID + Cloud Functions agendada — passo a passo
   dentro do app em Mais > Notificações push).

   A configuração do Firebase chega pela URL de registro (o app passa
   apiKey/authDomain/projectId/messagingSenderId/appId como parâmetros),
   então nenhuma chave fica escrita neste arquivo. */
importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js");

(function () {
  var params = new URLSearchParams(self.location.search);
  var config = {
    apiKey: params.get("apiKey") || "",
    authDomain: params.get("authDomain") || "",
    projectId: params.get("projectId") || "",
    messagingSenderId: params.get("messagingSenderId") || "",
    appId: params.get("appId") || ""
  };
  if (!config.apiKey || !config.messagingSenderId) return;
  firebase.initializeApp(config);
  var messaging = firebase.messaging();

  messaging.onBackgroundMessage(function (payload) {
    var n = (payload && payload.notification) || {};
    var d = (payload && payload.data) || {};
    var title = n.title || d.title || "Team Elite Edlopes";
    var body = n.body || d.body || "Você tem um aviso novo no app.";
    self.registration.showNotification(title, {
      body: body,
      icon: "icon-192.png",
      badge: "icon-192.png",
      tag: d.tag || "team-elite",
      data: { url: d.url || "" }
    });
  });
})();

self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  /* volta para a raiz do app (o service worker fica em assets/) */
  var base = self.registration.scope.replace(/assets\/$/, "");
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
