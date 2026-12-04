/*
 * Banner de cookies de Discurre (propio, sin dependencias, compatible con GitHub Pages).
 *
 * Modo básico de Consent Mode: Google Tag Manager no se carga hasta que el
 * visitante pulsa «Aceptar». Antes de elegir y después de rechazar no hay
 * ninguna petición a Google.
 *
 * Sin GTM_ID no hay analítica: no se muestra el banner ni «Cambiar cookies».
 * No añadir el <noscript> del fragmento estándar de GTM: cargaría GTM sin
 * consentimiento a quien navega sin JavaScript.
 *
 * Los ajustes de GA4 (caducidad de 12 meses sin renovar, retención de 2 meses,
 * Signals y compartir datos desactivados, sin Google Ads) se hacen en GTM y GA4,
 * no aquí.
 */
(function () {
  var GTM_ID = 'GTM-PX3GWVDR'; // p. ej. 'GTM-XXXXXXX'; vacío = web sin analítica
  if (!GTM_ID) return;

  var CLAVE = 'discurre_cookies'; // nombre publicado en la tabla de /privacidad/
  var VERSION = 1;                // subir si cambia el uso de las cookies: vuelve a preguntar
  var VIGENCIA_MS = 365 * 24 * 60 * 60 * 1000; // 12 meses

  function leer() {
    try {
      var e = JSON.parse(localStorage.getItem(CLAVE));
      if (!e || e.version !== VERSION || Date.now() - e.fecha > VIGENCIA_MS) return null;
      return e.estado;
    } catch (err) { return null; }
  }

  function guardar(estado) {
    try {
      localStorage.setItem(CLAVE, JSON.stringify({ estado: estado, fecha: Date.now(), version: VERSION }));
    } catch (err) { /* sin almacenamiento: se vuelve a preguntar en la próxima visita */ }
  }

  var gtmCargado = false;
  function cargarAnalitica() {
    if (gtmCargado) return;
    gtmCargado = true;
    window.dataLayer = window.dataLayer || [];
    function gtag() { window.dataLayer.push(arguments); }
    gtag('consent', 'default', {
      analytics_storage: 'denied', ad_storage: 'denied',
      ad_user_data: 'denied', ad_personalization: 'denied'
    });
    gtag('consent', 'update', { analytics_storage: 'granted' });
    window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(GTM_ID);
    document.head.appendChild(s);
  }

  function borrarCookiesAnalitica() {
    var host = location.hostname;
    var dominios = ['', host, '.' + host, '.' + host.replace(/^www\./, '')];
    document.cookie.split(';').forEach(function (c) {
      var nombre = c.split('=')[0].trim();
      if (nombre !== '_ga' && nombre.indexOf('_ga_') !== 0) return;
      dominios.forEach(function (d) {
        document.cookie = nombre + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/' + (d ? '; domain=' + d : '');
      });
    });
  }

  var banner = null;
  function mostrarBanner() {
    if (banner) { banner.hidden = false; return; }
    banner = document.createElement('section');
    banner.className = 'cookies';
    banner.setAttribute('aria-label', 'Aviso de cookies');
    banner.innerHTML =
      '<p class="cookies-titulo">Cookies</p>' +
      '<p>En Discurre guardo tu elección en tu navegador y, solo si aceptas, uso cookies de Google Analytics para saber qué páginas se visitan. Si rechazas, la web funciona igual. Puedes cambiar de opinión en «Cambiar cookies», al pie de cada página. <a href="/privacidad/#cookies">Más información</a></p>' +
      '<div class="cookies-botones">' +
      '<button type="button" class="boton boton-claro" data-cookies="rechazada">Rechazar</button>' +
      '<button type="button" class="boton boton-claro" data-cookies="aceptada">Aceptar</button>' +
      '</div>';
    banner.addEventListener('click', function (ev) {
      var estado = ev.target.getAttribute && ev.target.getAttribute('data-cookies');
      if (!estado) return;
      var antes = leer();
      guardar(estado);
      banner.hidden = true;
      if (estado === 'aceptada') {
        cargarAnalitica();
      } else {
        borrarCookiesAnalitica();
        // Si GTM ya estaba cargado, solo recargando dejan de enviar sus etiquetas.
        if (gtmCargado || antes === 'aceptada') location.reload();
      }
    });
    document.body.appendChild(banner);
  }

  function anadirEnlaceAlPie() {
    var lineas = document.querySelectorAll('footer .pie-datos > div');
    if (!lineas.length) return;
    var boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'pie-boton';
    boton.textContent = 'Cambiar cookies';
    boton.addEventListener('click', mostrarBanner);
    var ultima = lineas[lineas.length - 1];
    ultima.appendChild(document.createTextNode(' · '));
    ultima.appendChild(boton);
  }

  function iniciar() {
    anadirEnlaceAlPie();
    var estado = leer();
    if (estado === 'aceptada') cargarAnalitica();
    else if (estado !== 'rechazada') mostrarBanner();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
