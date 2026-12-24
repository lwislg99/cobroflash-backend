// public/dashboard/js/clienteContado.js — SCRUM-1769c
//
// ENCONTRAR AL CLIENTE COMO SE CUENTA, no como está escrito: «perez jose» por José Pérez, «Peres» por Pérez.
// Solo la DECISIÓN, sin DOM. La comparación (sin acentos ni mayúsculas) y los campos son los de `buscadorDeClientes.js`,
// que comparte el presupuesto y NO se cambia: aquí se añade lo que aquel no hace.
//
//   · `coinciden` · lo tecleado está en el cliente, entero o palabra a palabra y en cualquier orden.
//   · `parecidos` · solo si no coincide NADIE: cada palabra se parece a una del nombre, con una letra de diferencia.
//
// 🔴 Un parecido es una PREGUNTA, nunca una elección: aquí no se elige a nadie. Un trabajo abierto al cliente que no es
// acaba en un presupuesto que no es suyo.
(function () {
  'use strict';

  // Con tres letras o menos, una de diferencia lo cambia todo («Ana» y «Ada»): esas tienen que estar tal cual.
  var MINIMO_PARA_PARECERSE = 4;

  function palabras(texto) {
    return window.buscadorDeClientes.normalizar(texto).split(/[^a-z0-9]+/).filter(Boolean);
  }

  /** ¿Se pasa de `a` a `b` cambiando, quitando o poniendo UNA letra, o cruzando dos seguidas? */
  function aUnaLetra(a, b) {
    if (a === b) return true;
    if (Math.abs(a.length - b.length) > 1) return false;
    var i = 0;
    while (i < a.length && i < b.length && a[i] === b[i]) i++;
    var restoA = a.slice(i);
    var restoB = b.slice(i);
    if (restoA.slice(1) === restoB.slice(1)) return true; // cambiada (o la última de más)
    if (restoA.slice(1) === restoB || restoA === restoB.slice(1)) return true; // de más o de menos
    return restoA.length > 1 && restoA[0] === restoB[1] && restoA[1] === restoB[0] && restoA.slice(2) === restoB.slice(2);
  }

  /** La palabra tecleada contra una del nombre: entera, o contra su principio si aún se está escribiendo. */
  function seParece(tecleada, delNombre) {
    if (delNombre.indexOf(tecleada) >= 0) return true;
    if (tecleada.length < MINIMO_PARA_PARECERSE) return false;
    return aUnaLetra(tecleada, delNombre) || aUnaLetra(tecleada, delNombre.slice(0, tecleada.length));
  }

  /**
   * `{ tipo: 'coinciden' | 'parecidos' | 'nadie', clientes }`, en el orden de la lista y sin tocarla.
   * Sin nada tecleado (o solo signos) no hay pregunta: `nadie` y lista vacía no se pintan; lo decide quien llama.
   */
  function buscar(clientes, consulta) {
    var B = window.buscadorDeClientes;
    var lista = (Array.isArray(clientes) ? clientes : []).filter(Boolean);
    var tecleadas = palabras(consulta);

    var coinciden = lista.filter(function (c) {
      if (B.coincide(c, consulta)) return true;
      if (!tecleadas.length) return false;
      var todo = B.CAMPOS.map(function (k) { return B.normalizar(c[k]); }).join(' ');
      return tecleadas.every(function (p) { return todo.indexOf(p) >= 0; });
    });
    if (coinciden.length) return { tipo: 'coinciden', clientes: coinciden };

    var parecidos = !tecleadas.length ? [] : lista.filter(function (c) {
      var delNombre = palabras(c.name);
      return tecleadas.every(function (p) { return delNombre.some(function (n) { return seParece(p, n); }); });
    });
    return parecidos.length ? { tipo: 'parecidos', clientes: parecidos } : { tipo: 'nadie', clientes: [] };
  }

  window.clienteContado = { buscar: buscar };
})();
