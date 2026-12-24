// public/dashboard/js/borradorRetenciones.js — SCRUM-1721, pieza ⑧
//
// La tarjeta «Retenciones que has hecho · modelos 111 y 115» de Informes: enseña el borrador de
// `GET /admin/retenciones` (contrato en SCRUM-1721 c.21660) y nada más. Aquí NO se suma, ni se resta,
// ni se decide a qué modelo va un gasto: cada importe es el `valor` que manda la ruta.
//
// Se esconde si en el año no hay ninguna retención anotada (`hayRetencionAnotadaEnElAño: false`). Si la
// petición falla SÍ se enseña, con su aviso: no haber podido mirar no es «no hay retenciones».
//
// De dónde sale la firma de cada texto: docs/master/SCRUM-1721.md, tramo 1721d.
(function () {
  function el(etiqueta, clase, texto) {
    const n = document.createElement(etiqueta);
    if (clase) n.className = clase;
    if (texto != null) n.textContent = texto;
    return n;
  }

  /** Un modelo: su nombre y sus casillas, o la frase si `vacio`. `filas`: [casilla de la ruta, rótulo del impreso, ¿es dinero?]. */
  function tablaDelModelo(nombre, filas, moneda, vacio) {
    const bloque = el('div', 'borrador-ret-modelo');
    bloque.appendChild(el('h4', 'borrador-ret-nombre', nombre));
    if (vacio) {
      bloque.appendChild(el('p', 'borrador-ret-vacio', 'Ningún gasto de este trimestre tiene una retención anotada para este modelo.'));
      return bloque;
    }
    const tabla = el('table', 'table borrador-ret-tabla');
    const cab = el('tr');
    cab.appendChild(el('th', null, 'Casilla'));
    cab.appendChild(el('th', null, 'Concepto'));
    cab.appendChild(el('th', 'borrador-ret-num', 'Importe'));
    const thead = el('thead');
    thead.appendChild(cab);
    tabla.appendChild(thead);
    const tbody = el('tbody');
    filas.forEach(([c, rotulo, esDinero]) => {
      const tr = el('tr');
      tr.appendChild(el('td', null, c.casilla));
      tr.appendChild(el('td', 'borrador-ret-concepto', rotulo));
      tr.appendChild(el('td', 'borrador-ret-num', esDinero ? fmtMoneyEs(c.valor, moneda) : String(c.valor)));
      tbody.appendChild(tr);
    });
    tabla.appendChild(tbody);
    bloque.appendChild(tabla);
    return bloque;
  }

  /**
   * Monta la tarjeta en `card` (nace oculta) y devuelve la función que la carga para un año.
   * @param {HTMLElement} card
   * @returns {(year: string|number) => Promise<void>}
   */
  function montarBorradorRetenciones(card) {
    let trimestre = Math.floor(new Date().getMonth() / 3) + 1;
    let ultima = 0; // la última petición manda: una respuesta tardía de otro trimestre no la pisa
    card.hidden = true;

    async function cargar(year) {
      const mia = ++ultima;
      let d = null;
      try {
        d = await apiRequest(`/admin/retenciones?${encodeURIComponent('año')}=${year}&trimestre=${trimestre}`);
      } catch { /* `d` se queda en null: se dice abajo */ }
      if (mia !== ultima) return;
      if (d && d.hayRetencionAnotadaEnElAño === false) { card.hidden = true; return; }

      card.innerHTML = '';
      card.hidden = false;
      const cabecera = el('div', 'borrador-ret-cabecera');
      const titulos = el('div');
      titulos.appendChild(el('h3', 'borrador-ret-titulo', 'Retenciones que has hecho · modelos 111 y 115'));
      titulos.appendChild(el('p', 'borrador-ret-marca', 'Borrador para tu asesor'));
      cabecera.appendChild(titulos);
      card.appendChild(cabecera);

      // Sin borrador no hay trimestre que elegir: solo el aviso. Se reintenta al volver a Informes o al cambiar el año.
      if (!d || !d.modelo111 || !d.modelo115) {
        const fallo = el('p', 'borrador-ret-fallo', 'No se ha podido cargar el borrador. Vuelve a intentarlo.');
        fallo.setAttribute('role', 'alert');
        card.appendChild(fallo);
        return;
      }

      const selector = el('div', 'borrador-ret-trimestres');
      for (let q = 1; q <= 4; q++) {
        const b = document.createElement('button');
        b.className = q === trimestre ? 'btn-primary btn-sm' : 'btn-ghost btn-sm';
        b.textContent = `${q}T`;
        b.type = 'button';
        b.setAttribute('aria-pressed', String(q === trimestre));
        b.addEventListener('click', () => { trimestre = q; return cargar(year); });
        selector.appendChild(b);
      }
      cabecera.appendChild(selector);

      // Los avisos, ANTES de las cifras: dicen que a las cifras les falta algo.
      const fuera = d.sinClasificar || [];
      const n = fuera.length;
      if (n) {
        card.appendChild(el('p', 'borrador-ret-aviso', n === 1
          ? 'Hay 1 gasto con retención que no podemos colocar en ningún modelo. Revísalo.'
          : `Hay ${n} gastos con retención que no podemos colocar en ningún modelo. Revísalos.`));
      }
      if (fuera.some((g) => g.tipo === 19 && g.motivo === 'tipo_sin_modelo')) {
        card.appendChild(el('p', 'borrador-ret-aviso', 'Tienes gastos al 19 % que no están marcados como «Alquiler de local».'));
      }

      // Un modelo sin nadie dentro dice por qué, en vez de una tabla de ceros. Pero si alguno de los
      // gastos sin colocar podría ser suyo, «Ningún gasto…» sería falso: se quedan los ceros y el aviso
      // de arriba. Un 19 % nunca es del 111; y sin alquileres en el trimestre (`vacioPorque`), solo
      // un 19 % o un gasto sin tipo podrían ser del 115.
      const a = d.modelo111.actividadesEconomicasDinerarias;
      const vacio111 = a.perceptores.valor === 0 && !fuera.some((g) => g.tipo !== 19);
      const vacio115 = d.modelo115.perceptores.valor === 0
        && !fuera.some((g) => g.tipo === 19 || g.tipo === null || !d.modelo115.vacioPorque);
      const modelos = el('div', 'borrador-ret-modelos');
      modelos.appendChild(tablaDelModelo('Modelo 111', [
        [a.perceptores, 'N.º de perceptores', false],
        [a.importe, 'Importe de las percepciones', true],
        [a.retenciones, 'Importe de las retenciones', true],
        [d.modelo111.sumaRetenciones, 'Suma de retenciones e ingresos a cuenta', true],
        [d.modelo111.resultado, 'Resultado a ingresar', true],
      ], d.moneda, vacio111));
      modelos.appendChild(tablaDelModelo('Modelo 115', [
        [d.modelo115.perceptores, 'N.º de perceptores', false],
        [d.modelo115.base, 'Base de las retenciones e ingresos a cuenta', true],
        [d.modelo115.retenciones, 'Retenciones e ingresos a cuenta', true],
        [d.modelo115.resultado, 'Resultado a ingresar', true],
      ], d.moneda, vacio115));
      card.appendChild(modelos);
    }
    return cargar;
  }

  window.montarBorradorRetenciones = montarBorradorRetenciones;
})();
