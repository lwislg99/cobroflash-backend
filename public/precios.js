    // SCRUM-336: la captura first-touch en `localStorage` se retiró de esta página igual que de la
    // landing (ePrivacy art. 5.3). La atribución viaja ahora en la URL — ver `js/atribucion.js`.

    // Contador REAL de plazas founding (V0-4): si quedan, se muestra el banner de la oferta.
    // SCRUM-2048: como en la portada, la oferta es UNA línea encima de la tabla; la tabla enseña
    // siempre los precios de los planes, sin tachar.
    fetch('/public/founding-status').then(function (r) { return r.json(); }).then(function (f) {
      if (!f || typeof f.seatsLeft !== 'number' || f.seatsLeft <= 0) return;
      document.getElementById('founding-banner').classList.remove('precios-oculto');
      // SCRUM-330 · la ESCASEZ solo se pinta si alguien ha comprado DE VERDAD. La OFERTA se sigue
      // mostrando igual — es otra decisión y no es de este ticket.
      // «Quedan 20 de 20» no comunica escasez: comunica que no ha comprado nadie. Y con el dato
      // ilegible tampoco se inventa un número: la frase se queda fuera.
      var pintarPlazas = !!(f && typeof f.taken === 'number' && f.taken > 0
        && typeof f.seatsLeft === 'number' && f.seatsLeft > 0);
      // SCRUM-2061 · la línea nace vacía y OCULTA (antes llevaba un «…» de relleno): se enseña solo con el número escrito.
      var plazas = document.getElementById('founding-seats');
      plazas.textContent = pintarPlazas
        ? 'Quedan ' + f.seatsLeft + ' de ' + f.seatsTotal + ' plazas'
        : '';
      plazas.hidden = !pintarPlazas;
    }).catch(function () {});
