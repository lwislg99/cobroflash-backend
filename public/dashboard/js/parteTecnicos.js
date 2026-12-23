// public/dashboard/js/parteTecnicos.js — SCRUM-2146 · «Técnicos» del parte: SE ELIGE DEL EQUIPO, y se puede
// escribir a alguien que no está (un ayudante, una subcontrata).
//
// Decisión del fundador del 23-dic-2026 (tarjeta `tecnicos-parte-23dic`). SIN CAMBIO DE ESQUEMA: el parte sigue
// guardando NOMBRES (`ParteTrabajo.tecnicos`, lista de textos), no el id del miembro. Lo que se gana es que el
// nombre sale escrito siempre igual.
//
// La casilla de texto de siempre la pinta `parteDetailView.js` y sigue siendo la que manda si el equipo no se
// puede leer: esto se monta ENCIMA cuando la lista llega, y si no llega no cambia nada. Así una lectura que falla
// nunca parece «no tienes equipo» ni deja al técnico sin poder apuntar quién fue.
//
// DE DÓNDE SALE EL EQUIPO, según quién mira (las dos rutas filtran por la cuenta de la sesión en el servidor):
//   · el jefe, `GET /admin/team`, pasado por `tecnicosAsignables` (SCRUM-650): fuera los de baja y fuera el
//     propietario, cuyo «nombre» en esa lista es el del NEGOCIO; si fue a la obra, se escribe a mano;
//   · el técnico, `GET /admin/jobs/companeros` (SCRUM-2008; `/admin/team` es del dueño), que no le trae a él:
//     su nombre se añade del de la sesión.
(function () {
  // Ficha: docs/microcopy/2026-12-23-SCRUM-2146-tecnicos-del-parte.md
  var TEXTOS = Object.freeze({
    otro: 'Otro que no está en la lista', // APROBADO por el orquestador por delegación del fundador el 23-dic-2026 (SCRUM-1656 c.21978)
    pistaOtro: 'Nombre (varios, con comas)', // APROBADO por el orquestador por delegación del fundador el 23-dic-2026 (SCRUM-1656 c.21978)
  });

  var limpio = function (n) { return String(n === null || n === undefined ? '' : n).trim(); };
  /** «José  Pérez» y «jose perez» son la misma persona: sin acentos, sin mayúsculas y sin huecos dobles. */
  var clave = function (n) {
    return limpio(n).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').toLowerCase();
  };
  /** Sin huecos y sin repetidos, en su orden. Se queda la PRIMERA forma en que aparece cada nombre. */
  function sinRepetir(nombres) {
    var vistos = {};
    return (Array.isArray(nombres) ? nombres : []).map(limpio).filter(function (n) {
      var k = clave(n);
      if (!k || Object.prototype.hasOwnProperty.call(vistos, k)) return false;
      vistos[k] = true;
      return true;
    });
  }

  /**
   * Los que se pueden elegir. DOS PERSONAS CON EL MISMO NOMBRE NO SE OFRECEN: el parte guarda el nombre y no
   * quién es, así que marcar a una sería no saber a cuál. Ese nombre se queda en el hueco, donde se puede
   * escribir con su apellido (condición del orquestador, 23-dic-2026).
   */
  function elegibles(nombres) {
    var veces = {};
    nombres = nombres.map(limpio).filter(Boolean);
    nombres.forEach(function (n) { veces[clave(n)] = (veces[clave(n)] || 0) + 1; });
    return nombres.filter(function (n) { return veces[clave(n)] === 1; });
  }

  /** Los nombres que se ofrecen a quien mira, o LANZA. Nunca `[]` por no haber podido leer. */
  async function nombresDelEquipo(pedir) {
    if (window.appUserRole === 'tecnico') {
      var r = await pedir('/admin/jobs/companeros');
      if (!r || !Array.isArray(r.companeros)) throw new Error('EQUIPO CIEGO: /admin/jobs/companeros sin lista');
      return elegibles([window.appUserName].concat(r.companeros.map(function (c) { return c && c.nombre; })));
    }
    return elegibles(window.tecnicosAsignables(await pedir('/admin/team')).map(function (m) { return m.name; }));
  }

  /** Los nombres del parte, repartidos: los del equipo (con la grafía del equipo) y los demás. */
  function repartir(nombres, equipo) {
    var delEquipo = {};
    equipo.forEach(function (n) { delEquipo[clave(n)] = n; });
    var marcados = [];
    var otros = [];
    sinRepetir(nombres).forEach(function (n) {
      var suyo = delEquipo[clave(n)];
      if (suyo) marcados.push(suyo); else otros.push(n);
    });
    return { marcados: marcados, otros: otros };
  }

  /**
   * Monta la lista encima de la casilla de texto. Devuelve `{ nombres, reconciliar }`.
   *
   * @param casilla  el `<input data-parte-campo="tecnicos">` ya pintado
   * @param equipo   los nombres que se ofrecen (`nombresDelEquipo`)
   * @param nombres  los que tiene el parte AHORA en pantalla
   * @param o        opciones: el rótulo firmado del campo y la función que guarda al cambiar
   */
  function montar(casilla, equipo, nombres, o) {
    var campo = casilla.closest('.parte-campo');
    var grupo = document.createElement('fieldset');
    grupo.className = 'parte-tecnicos';
    grupo.setAttribute('data-parte-tecnicos', '1');
    var leyenda = document.createElement('legend');
    leyenda.className = 'parte-campo-rotulo';
    leyenda.textContent = o.titulo;
    grupo.appendChild(leyenda);
    var lista = document.createElement('div');
    lista.className = 'job-asignados-lista';
    grupo.appendChild(lista);

    var reparto = repartir(nombres, equipo);
    var filas = equipo.map(function (nombre) {
      var fila = document.createElement('label');
      fila.className = 'job-asignados-fila';
      var marca = document.createElement('input');
      marca.type = 'checkbox';
      marca.className = 'job-asignados-casilla';
      marca.setAttribute('data-parte-tecnico', nombre);
      marca.checked = reparto.marcados.indexOf(nombre) !== -1;
      marca.addEventListener('change', o.alCambiar);
      var texto = document.createElement('span');
      texto.className = 'job-asignados-nombre';
      texto.textContent = nombre;
      fila.appendChild(marca);
      fila.appendChild(texto);
      lista.appendChild(fila);
      return { nombre: nombre, marca: marca };
    });

    casilla.value = reparto.otros.join(', ');
    casilla.setAttribute('placeholder', TEXTOS.pistaOtro);
    var rotulo = campo.querySelector('.parte-campo-rotulo');
    if (rotulo) rotulo.textContent = TEXTOS.otro;
    campo.parentNode.insertBefore(grupo, campo);

    return {
      nombres: function () {
        return sinRepetir(filas.filter(function (f) { return f.marca.checked; }).map(function (f) { return f.nombre; })
          .concat(casilla.value.split(',')));
      },
      /** Si a mano se ha escrito a alguien del equipo, se marca su casilla y se quita del hueco. */
      reconciliar: function () {
        var r = repartir(casilla.value.split(','), equipo);
        if (!r.marcados.length) return;
        filas.forEach(function (f) { if (r.marcados.indexOf(f.nombre) !== -1) f.marca.checked = true; });
        casilla.value = r.otros.join(', ');
      },
    };
  }

  window.parteTecnicos = { nombresDelEquipo: nombresDelEquipo, montar: montar, TEXTOS: TEXTOS };
}());
