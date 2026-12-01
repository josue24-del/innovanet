// Service worker minimal : ne met RIEN en cache, volontairement.
// Present uniquement pour satisfaire les criteres d'installation PWA
// (necessaires pour generer l'APK via PWABuilder). Comme InnovaNet gere
// des donnees sensibles (comptes, tickets, argent), on ne met jamais de
// page en cache : chaque ouverture recharge toujours une version fraiche
// depuis le serveur, jamais une copie locale perimee.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {
  // Volontairement vide : laisse toutes les requetes aller au reseau.
});
