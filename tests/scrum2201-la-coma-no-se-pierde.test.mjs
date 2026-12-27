// tests/scrum2201-la-coma-no-se-pierde.test.mjs — SCRUM-2201
//
// «12,50» ES 12,50 TAMBIÉN CON EL NAVEGADOR EN INGLÉS. Ahí una casilla `type="number"` se come la coma
// sin avisar: entraba 1250 y se guardaba. La pieza de `api.js` la mete como punto.
//
// Se ejecuta el `api.js` de verdad contra una casilla de mentira que filtra como se midió que filtra
// Chrome: en inglés tira las comas, en español las entiende.
//
// 🔴 LO QUE NO PRUEBA: un navegador. El cursor, deshacer y el guardado en base se midieron aparte:
// `docs/master/SCRUM-2201.md`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const API = fs.readFileSync(path.join(RAIZ, 'public/dashboard/js/api.js'), 'utf8');

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // La coma deja de entrar como punto.
    fichero: 'public/dashboard/js/api.js',
    de: "return /^-?[1-9]\\d{0,2},\\d{3}$/.test(s) ? null : s.replace(',', '.');",
    a: 'return undefined;',
    cae: 'SCRUM-2201 · en inglés, la coma tecleada o pegada entra como decimal',
  },
  {
    // En español se empieza a tocar lo que se teclea.
    fichero: 'public/dashboard/js/api.js',
    de: 'if (comaPropia) return undefined;',
    a: '',
    cae: 'SCRUM-2201 · en español no se toca lo que se teclea',
  },
  {
    // «1,234» pegado en inglés vuelve a elegir una de sus dos lecturas.
    fichero: 'public/dashboard/js/api.js',
    de: "return /^-?[1-9]\\d{0,2},\\d{3}$/.test(s) ? null : s.replace(',', '.');",
    a: "return s.replace(',', '.');",
    cae: 'SCRUM-2201 · lo que no se entiende, o tiene dos lecturas, no entra',
  },
  {
    // Los miles se quedan como si fueran el decimal: 1.234,56 → 1,23456.
    fichero: 'public/dashboard/js/api.js',
    de: "if (conMiles) return conMiles[1].replace(/[.,]/g, '') + SEPARADOR + conMiles[2];",
    a: '',
    cae: 'SCRUM-2201 · pegado con miles, en los dos estilos y en los dos idiomas, es el mismo número',
  },
  {
    // La cantidad a facturar vuelve a quedarse fuera: «2,5» se factura como 25.
    fichero: 'public/dashboard/js/api.js',
    de: "if (!el || el.tagName !== 'INPUT' || el.type !== 'number') return false;",
    a: "if (!el || el.tagName !== 'INPUT' || el.type !== 'number' || el.matches('[aria-label^=\"Cantidad a facturar de \"]')) return false;",
    cae: 'SCRUM-2201 · la cantidad a facturar de un albarán tampoco pierde la coma, en su hoja de verdad',
  },
  {
    // Los enteros empiezan a admitir decimales.
    fichero: 'public/dashboard/js/api.js',
    de: 'return !el.matches(ENTERAS) || el.matches(DESCUENTO_DE_LINEA);',
    a: 'return true;',
    cae: 'SCRUM-2201 · años, minutos y demás enteros, como estaban; el descuento de línea sí admite decimales',
  },
  {
    // Un teclado que compone vuelve a perder la coma.
    fichero: 'public/dashboard/js/api.js',
    de: 'if (!e.cancelable) { compuesto = e.data; return; }',
    a: 'if (!e.cancelable) return;',
    cae: 'SCRUM-2201 · con un teclado que compone, la coma tampoco se pierde',
  },
];

/** `api.js` cargado en un navegador de mentira con ese idioma. */
function navegador(idioma) {
  const oyentes = {};
  let casilla = null;
  const filtra = (t) => (idioma === 'es-ES' ? t : t.replace(/,/g, ''));
  const document = {
    addEventListener(tipo, fn) { (oyentes[tipo] = oyentes[tipo] || []).push(fn); },
    execCommand(orden, _ui, texto) {
      if (orden === 'delete') { casilla.escrito = casilla.escrito.slice(0, -1); return true; }
      assert.equal(orden, 'insertText', 'SUELO: orden de edición que este banco no conoce');
      return entra(texto, true);
    },
  };
  const lanzar = (tipo, e) => { for (const fn of oyentes[tipo] || []) fn(e); };
  function entra(texto, cancelable) {
    let cancelado = false;
    lanzar('beforeinput', { data: texto, cancelable, target: casilla, preventDefault() { cancelado = true; } });
    if (!cancelado) casilla.escrito += filtra(texto);
    return !cancelado;
  }
  const window = {};
  vm.runInNewContext(API, {
    window, document, console, setTimeout, clearTimeout, URLSearchParams,
    Intl: { NumberFormat: (...a) => new Intl.NumberFormat(...(a.length ? a : [idioma])) },
  });
  assert.ok(oyentes.beforeinput, 'SUELO: `api.js` no escucha lo que se escribe');

  const nueva = (o = {}) => {
    const a = { tipo: 'number', attrs: {}, dentroDe: '', ...o };
    casilla = {
      tagName: 'INPUT', type: a.tipo, escrito: '',
      // Los únicos selectores que usa la pieza. Uno de otra forma se grita: no puede dar «no» en silencio.
      matches: (lista) => lista.split(',').some((s) => {
        const x = s.trim();
        let m = /^\[([a-z-]+)(\^?)="([^"]*)"\]$/.exec(x);
        if (m) { const v = a.attrs[m[1]]; return v !== undefined && (m[2] ? v.startsWith(m[3]) : v === m[3]); }
        m = /^#([\w-]+)$/.exec(x);
        if (m) return a.attrs.id === m[1];
        m = /^\.([\w-]+) input$/.exec(x);
        if (m) return a.dentroDe === m[1];
        throw new Error(`SUELO: selector que este banco no entiende: ${x}`);
      }),
    };
    return casilla;
  };
  const enPuntos = (t) => t.replace(',', '.');
  return {
    teclear(t, o) { const c = nueva(o); for (const x of t) entra(x, true); return enPuntos(c.escrito); },
    pegar(t, o) { const c = nueva(o); entra(t, true); return enPuntos(c.escrito); },
    componer(antes, t, o) {
      const c = nueva(o);
      for (const x of antes) entra(x, true);
      lanzar('compositionstart', { target: c });
      entra(t, false);
      lanzar('compositionend', { target: c, data: t });
      return enPuntos(c.escrito);
    },
  };
}

const EN = navegador('en-US');
const ES = navegador('es-ES');

test('SUELO · el navegador de mentira en inglés se come la coma en una casilla que la pieza no cuida', () => {
  assert.equal(EN.teclear('12,50', { attrs: { inputmode: 'numeric' } }), '1250');
  assert.equal(ES.teclear('12,50', { attrs: { inputmode: 'numeric' } }), '12.50');
});

test('SCRUM-2201 · en inglés, la coma tecleada o pegada entra como decimal', () => {
  for (const [t, sale] of [['12,50', '12.50'], ['12.50', '12.50'], ['5,5', '5.5'], [',5', '.5'], ['-3,2', '-3.2']]) {
    assert.equal(EN.teclear(t), sale, `🔴 teclear «${t}»`);
    assert.equal(EN.pegar(t), sale, `🔴 pegar «${t}»`);
  }
  assert.equal(EN.pegar('12,50 €'), '12.50');
});

test('SCRUM-2201 · en español no se toca lo que se teclea', () => {
  const visto = [];
  const b = navegador('es-ES');
  for (const t of ['12,50', '12.50', '5,5', ',5', '1,234']) visto.push(b.teclear(t), b.pegar(t));
  assert.deepEqual(visto, ['12.50', '12.50', '12.50', '12.50', '5.5', '5.5', '.5', '.5', '1.234', '1.234']);
  // Y no por haber metido un punto: la coma la pone el propio navegador.
  let cancelo = false;
  const oyentes = [];
  vm.runInNewContext(API, {
    window: {}, console, setTimeout, clearTimeout, URLSearchParams,
    document: { addEventListener: (tipo, fn) => { if (tipo === 'beforeinput') oyentes.push(fn); }, execCommand: () => { cancelo = true; } },
    Intl: { NumberFormat: (...a) => new Intl.NumberFormat(...(a.length ? a : ['es-ES'])) },
  });
  for (const fn of oyentes) fn({ data: ',', cancelable: true, target: { tagName: 'INPUT', type: 'number', matches: () => false }, preventDefault() { cancelo = true; } });
  assert.equal(cancelo, false, '🔴 se mete en medio de una coma que el navegador ya entiende');
});

test('SCRUM-2201 · pegado con miles, en los dos estilos y en los dos idiomas, es el mismo número', () => {
  for (const b of [EN, ES]) {
    for (const t of ['1.234,56', '1,234.56', '1.234,56 €']) assert.equal(b.pegar(t), '1234.56', `🔴 «${t}»`);
    assert.equal(b.pegar('1.234.567,8'), '1234567.8');
    assert.equal(b.pegar('1.234.567'), '1234567');
  }
});

test('SCRUM-2201 · lo que no se entiende, o tiene dos lecturas, no entra', () => {
  assert.equal(EN.pegar('1,234'), '', '🔴 en inglés «1,234» puede ser 1234 o 1,234');
  for (const b of [EN, ES]) for (const t of ['12,5,3', '27.12.2026', '12,34.5', '1.23,4', 'unos 12,50']) assert.equal(b.pegar(t), '', `🔴 «${t}» entra como otro número`);
});

test('SCRUM-2201 · con un teclado que compone, la coma tampoco se pierde', () => {
  for (const b of [EN, ES]) {
    assert.equal(b.componer('', '12,50'), '12.50');
    assert.equal(b.componer('12', ','), '12.');
  }
});

test('SCRUM-2201 · años, minutos y demás enteros, como estaban; el descuento de línea sí admite decimales', () => {
  for (const attrs of [{ inputmode: 'numeric' }, { id: 'libro-anio' }, { id: 'facturas-recibidas-anio' }, { id: 'pp-years' }]) {
    assert.equal(EN.teclear('2,5', { attrs }), '25', `🔴 ${JSON.stringify(attrs)} ha cambiado`);
  }
  assert.equal(EN.teclear('2,5', { attrs: { inputmode: 'numeric' }, dentroDe: 'quote-line__dto' }), '2.5');
  assert.equal(EN.teclear('2,5', { tipo: 'text' }), '25', 'una casilla de texto no es cosa de esta pieza');
});

test('SCRUM-2201 · la cantidad a facturar de un albarán tampoco pierde la coma, en su hoja de verdad', () => {
  const banco = cargarDashboard(RAIZ, {});
  banco.ctx.__alb2201 = {
    id: 11, numero: 'AB260011', estado: 'firmado', modoValoracion: 'VALORADO', estadoFacturacion: 'parcial',
    pendientes: [{ index: 0, concepto: 'Tubería', servida: 30, facturada: 0, pendiente: 30, unidad: 'm' }],
  };
  vm.runInContext('openFacturarParcialSheet(__alb2201, { refresh() {}, setStatus() {}, customer: null })', banco.ctx);
  const cantidades = todos(banco.ctx.document.body).filter((n) => n.tagName === 'INPUT' && n.type === 'number');
  assert.equal(cantidades.length, 1, 'SUELO: la hoja no enseña su cantidad');
  // Con el rótulo que la hoja pone HOY, que es por el que estuvo excluida hasta SCRUM-2201c.
  const attrs = { 'aria-label': cantidades[0].getAttribute('aria-label') };
  for (const b of [EN, ES]) {
    assert.equal(b.teclear('2,5', { attrs }), '2.5', '🔴 «2,5» se facturaría como 25');
    assert.equal(b.pegar('2,5', { attrs }), '2.5');
  }
});
