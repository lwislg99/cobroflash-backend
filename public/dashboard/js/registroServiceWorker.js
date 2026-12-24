// public/dashboard/js/registroServiceWorker.js — SCRUM-1637f
//
// Iba en línea al final de `dashboard/index.html`. La política CSP estricta (`script-src 'self'`) no ejecuta un
// script en línea: con ella aplicada, el panel se quedaría sin copia para trabajar sin cobertura. Va el ÚLTIMO.
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}
