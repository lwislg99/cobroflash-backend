// tests/scrum1858-censo-tactil-cinco-huecos.test.mjs — SCRUM-1858
//
// Los cinco huecos del censo táctil que midió SCRUM-1837b (docs/master/SCRUM-1837.md, «Lo que le falta
// al censo»). Un caso por hueco, y cada uno cayó sobre el censo de antes:
//   ① el Trabajo de muestra no llevaba `partes`: «Partes» se medía sin una sola fila;
//   ② re-pulsar la pestaña que la ficha abre SOLA daba el aviso falso «pulsarla no cambia nada»;
//   ③ la lista de oficina montaba 12 nodos, por debajo del suelo (20) del censo;
//   ④ el parte que abre cada fila de esa lista no lo veía nadie: ni gesto ni contrato;
//   ⑤ los candados iban como booleano y el bloque como 'material': el servidor no manda ninguno de los dos.
// Las formas se cotejan contra el SERVIDOR (dominio compilado y serializador), no contra otra copia.
// Necesita `dist/`. Sin BD ni red.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CONTRATOS, contratoDe, comprobarForma, datosDelCenso, ARGUMENTOS_DEL_CENSO, IDS } from '../scripts/_datos-del-censo.mjs';
import * as estados from '../scripts/_estados-del-censo.mjs';
import { serializar } from '../scripts/_pagina-panel.mjs';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { soloCodigo } from './_solo-codigo.mjs';
import { BLOQUES_PARTE, puedeEditarContenido, puedeEditarPrecios } from '../dist/modules/jobs/domain/parteTrabajo.js';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SUELO_DEL_CENSO = 20; // `if (nodos < 20)` en censo-objetivo-tactil-panel.mjs
const leer = (rel) => soloCodigo(fs.readFileSync(path.join(RAIZ, rel), 'utf8'), rel);
const etiquetas = (c, tag) => todos(c).filter((x) => x.tagName === tag);

async function montar(fn, datos = (dc) => dc.datos) {
  const dc = datosDelCenso();
  dc.enVista(fn);
  const r = await pintarVista(cargarDashboard(RAIZ, { datos: datos(dc) }), fn, ...(ARGUMENTOS_DEL_CENSO[fn] || []));
  assert.ok(!r.error, `🔴 CIEGO: ${fn} no monta: ${r.error && r.error.message}`);
  return { dc, c: r.contenedor, html: serializar(r.contenedor) };
}

/** Las claves del objeto literal que abre la última llave de `ancla`, leídas del código del servidor. */
function clavesDelLiteral(codigo, ancla) {
  const i = codigo.indexOf(ancla);
  assert.ok(i >= 0, `🔴 CIEGO: no está «${ancla}» en el servidor`);
  let hondo = 0;
  const claves = [];
  for (let k = i + ancla.lastIndexOf('{'); k < codigo.length; k++) {
    const ch = codigo[k];
    if ('{(['.includes(ch)) hondo += 1;
    if ('})]'.includes(ch)) { hondo -= 1; if (!hondo) break; }
    if (hondo === 1 && (ch === '{' || ch === ',')) {
      const m = /^\s*(\w+)\s*[:,}]/.exec(codigo.slice(k + 1));
      if (m) claves.push(m[1]);
    }
  }
  return claves.sort();
}

test('① la ficha del Trabajo se monta CON partes, y sus filas son las que manda el servidor', async () => {
  const partes = contratoDe(`/admin/jobs/${IDS.trabajo}`).dato().partes;
  assert.ok(Array.isArray(partes) && partes.length >= 2, `🔴 el Trabajo de muestra lleva ${partes ? partes.length : 'NINGÚN'} parte(s)`);
  const delServidor = clavesDelLiteral(leer('src/modules/jobs/app/routes/jobs.routes.ts'), '(await partesDelTrabajo(job)).map((p) => ({');
  assert.ok(delServidor.length >= 4, `🔴 CIEGO: sólo leo ${delServidor.length} claves del servidor`);
  for (const p of partes) assert.deepEqual(Object.keys(p).sort(), delServidor, `el parte ${p.numero} no tiene las claves del servidor`);
  assert.deepEqual([...new Set(partes.map((p) => p.estado))].sort(), ['borrador', 'firmado'], 'hacen falta los dos: cada estado pinta otra fila');

  const { c } = await montar('renderJobDetailView');
  const panel = todos(c).find((x) => x.dataset && x.dataset.seccion === 'partes');
  assert.ok(panel, '🔴 CIEGO: la ficha no tiene la sección «partes»');
  const texto = serializar(panel);
  for (const p of partes) assert.ok(texto.includes(p.numero), `🔴 «Partes» no pinta la fila de ${p.numero}`);
});

// Una vista de mentira con tres pestañas: la 2.ª sale abierta al montar y la 3.ª, si `muerta`, no hace nada.
function vistaConPestanas({ muerta }) {
  const pintada = { elegida: 1 };
  const contenedor = { tagName: 'DIV', hijos: [], getAttribute: () => null };
  contenedor.hijos = ['Uno', 'Dos', 'Tres'].map((rotulo, k) => ({
    tagName: 'BUTTON', textContent: rotulo, hijos: [],
    getAttribute: (a) => (a === 'role' ? 'tab' : a === 'aria-selected' ? String(pintada.elegida === k) : null),
    click: () => { if (!(muerta && k === 2)) pintada.elegida = k; },
  }));
  return { contenedor, serializa: () => `<p>${pintada.elegida}</p>` };
}

test('② la pestaña abierta al montar no se re-pulsa, y una pestaña MUERTA sigue dando su aviso', async () => {
  const viva = vistaConPestanas({ muerta: false });
  const r = await estados.abrirPestanas('renderDeMentiraView', viva.contenedor, viva.serializa(), viva.serializa);
  assert.deepEqual(r.avisos, [], '🔴 aviso falso: ha re-pulsado la que la vista abre sola');
  assert.deepEqual(r.estados.map((e) => e.estado), ['pestaña «Uno»', 'pestaña «Tres»']);
  assert.equal(r.pestanas, 3);
  // CONTROL POSITIVO: callar el aviso falso no puede callar el de verdad.
  const rota = vistaConPestanas({ muerta: true });
  const m = await estados.abrirPestanas('renderDeMentiraView', rota.contenedor, rota.serializa(), rota.serializa);
  assert.equal(m.avisos.length, 1, `🔴 la pestaña que no abre ya no se dice: ${JSON.stringify(m.avisos)}`);
  assert.match(m.avisos[0], /«Tres»: pulsarla no cambia nada/);
});

test('② en el producto: la ficha del Trabajo abre «Partes» sola y el censo no la da por muerta', async () => {
  const { c, html } = await montar('renderJobDetailView');
  const elegida = todos(c).filter((x) => x.getAttribute && x.getAttribute('role') === 'tab' && x.getAttribute('aria-selected') === 'true');
  assert.deepEqual(elegida.map((t) => String(t.textContent).trim()), ['Partes'], '🔴 CIEGO: la ficha ya no abre «Partes» sola, y este caso mira eso');
  const r = await estados.abrirPestanas('renderJobDetailView', c, html);
  assert.deepEqual(r.avisos, []);
  assert.equal(r.estados.length, r.pestanas - 1, 'todas menos la que ya se midió al montar');
});

test('③ la lista de partes de oficina llega al suelo del censo', async () => {
  const { c, dc } = await montar('renderPartesOficinaView');
  const nodos = todos(c).length;
  assert.ok(nodos >= SUELO_DEL_CENSO, `🔴 ${nodos} nodos: el censo la descarta como «no medida»`);
  assert.equal(dc.pedidasDe('renderPartesOficinaView'), 1);
  const fuente = leer('scripts/censo-objetivo-tactil-panel.mjs');
  assert.match(fuente, new RegExp(`nodos < ${SUELO_DEL_CENSO}\\b`), '🔴 el suelo del censo ya no es el que mira este caso');
});

test('④ el censo abre el parte de una fila de oficina, con su contrato, y ve sus casillas', async () => {
  const c0 = contratoDe(`/admin/partes/${IDS.parte}/oficina`);
  assert.ok(c0, '🔴 /admin/partes/:id/oficina no tiene contrato');
  const claves = clavesDelLiteral(leer('src/modules/jobs/app/routes/partes.routes.ts').split('function serializeParteParaLaOficina')[1], 'return {\n    id: parte.id');
  assert.ok(claves.length >= 15, `🔴 CIEGO: sólo leo ${claves.length} claves del serializador de oficina`);
  assert.deepEqual([...c0.claves].sort(), claves, 'las claves del contrato no son las del serializador');

  const { c, dc, html } = await montar('renderPartesOficinaView');
  assert.equal(etiquetas(c, 'INPUT').length, 0, '🔴 CIEGO: ya hay casillas antes de pulsar, y este caso mira que las abre el clic');
  const r = await estados.abrirFila('renderPartesOficinaView', c, html);
  assert.deepEqual(r.avisos, []);
  assert.equal(r.estados.length, 1);
  assert.match(r.estados[0].estado, /^fila 1 de 3$/);
  assert.notEqual(r.estados[0].html, html);
  const parte = c0.dato();
  assert.equal(etiquetas(c, 'INPUT').length, parte.lineas.length, 'una casilla de precio por línea');
  assert.deepEqual([...dc.sinContrato.keys()], [], 'abrir la fila pide algo sin contrato');
});

test('④ una fila que no abre se DICE, y una vista sin gesto declarado no se toca', async () => {
  const { c, html } = await montar('renderPartesOficinaView');
  for (const b of etiquetas(c, 'BUTTON')) b.click = () => 0;
  const muda = await estados.abrirFila('renderPartesOficinaView', c, html);
  assert.equal(muda.estados.length, 0);
  assert.match(muda.avisos.join(' '), /pulsarla no cambia nada/);
  const vacia = await estados.abrirFila('renderPartesOficinaView', { tagName: 'DIV', hijos: [] }, '');
  assert.match(vacia.avisos.join(' '), /no hay ninguna fila/, '🔴 sin filas que pulsar, el censo se calla');
  assert.deepEqual(await estados.abrirFila('renderCobrosView', c, html), { estados: [], avisos: [], filas: 0 });
});

test('④ el censo usa el gesto y cae si no abre ninguna fila', () => {
  const fuente = leer('scripts/censo-objetivo-tactil-panel.mjs');
  assert.match(fuente, /await abrirFila\(fn, r\.contenedor, html\)/, 'el censo ya no abre las filas');
  assert.match(fuente, /if \(!filasAbiertas\.length\) noSupe\(/, 'sin ninguna fila abierta el censo ya no sale con 2');
});

test('⑤ los candados y los bloques de TODOS los contratos tienen la forma y los valores del dominio', () => {
  const formaDelCandado = Object.keys(puedeEditarContenido('borrador')).sort();
  assert.deepEqual(formaDelCandado, ['motivo', 'ok'], '🔴 CIEGO: el dominio ya no da `{ ok, motivo }`');
  const vistos = { candados: 0, bloques: 0 };
  const fallos = [];
  const mirar = (v, donde) => {
    if (Array.isArray(v)) { v.forEach((e, i) => mirar(e, `${donde}[${i}]`)); return; }
    if (v === null || typeof v !== 'object') return;
    // El candado se compara con el que da el dominio para ESE estado: así un borrador es editable.
    for (const [clave, regla] of [['puedeEditarContenido', () => puedeEditarContenido(v.estado)], ['puedeEditarPrecios', () => puedeEditarPrecios(v.estado, v.invoiceId ?? null)]]) {
      if (!(clave in v)) continue;
      vistos.candados += 1;
      if (JSON.stringify(v[clave]) !== JSON.stringify(regla())) fallos.push(`${donde}.${clave} = ${JSON.stringify(v[clave])}`);
    }
    if ('bloque' in v) {
      vistos.bloques += 1;
      if (!BLOQUES_PARTE.includes(v.bloque)) fallos.push(`${donde}.bloque = ${JSON.stringify(v.bloque)}`);
    }
    for (const [k, e] of Object.entries(v)) mirar(e, `${donde}.${k}`);
  };
  for (const c of CONTRATOS) {
    const dato = c.dato();
    assert.deepEqual(comprobarForma(c, dato), []);
    mirar(dato, c.ejemplo);
  }
  assert.ok(vistos.candados >= 4 && vistos.bloques >= 2, `🔴 CIEGO: sólo he visto ${JSON.stringify(vistos)}`);
  assert.deepEqual(fallos, [], '🔴 formas que el servidor no manda');
});

test('⑤ el parte de muestra es un borrador y su ficha se mide EDITABLE', async () => {
  const botones = ({ c }) => etiquetas(c, 'BUTTON').map((b) => String(b.textContent).trim());
  assert.equal(contratoDe(`/admin/partes/${IDS.parte}`).dato().estado, 'borrador');
  const rotulos = botones(await montar('renderParteDetailView'));
  assert.ok(rotulos.length >= 3, `🔴 CIEGO: sólo ${rotulos.length} botones en la ficha del parte`);
  // «Volver al trabajo» sólo se pinta con el parte cerrado (`!editable`, parteDetailView.js).
  // El contraste: el MISMO parte con el candado echado, como lo manda el servidor, sí lo pinta.
  const cerrado = botones(await montar('renderParteDetailView', (dc) => (url) => {
    const v = dc.datos(url);
    return v && 'puedeEditarContenido' in v ? { ...v, puedeEditarContenido: puedeEditarContenido('firmado') } : v;
  }));
  assert.ok(cerrado.includes('Volver al trabajo'), `🔴 CIEGO: ni cerrado pinta el botón que distingue los dos casos: ${cerrado.join(' · ')}`);
  assert.ok(!rotulos.includes('Volver al trabajo'), `🔴 el borrador se mide como cerrado: ${rotulos.join(' · ')}`);
});

// Una por hueco, más el control que hace caer al censo si deja de abrir filas (meta-guard, SCRUM-1387).
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'scripts/_datos-del-censo.mjs',
    de: 'dato: () => ({ ...TRABAJO_DE_MUESTRA, partes: partesDelTrabajo }) },',
    a: 'dato: () => ({ ...TRABAJO_DE_MUESTRA, partes: [] }) },',
    cae: '① la ficha del Trabajo se monta CON partes, y sus filas son las que manda el servidor',
  },
  {
    fichero: 'scripts/_estados-del-censo.mjs',
    de: 'if (abiertasAlMontar.has(k)) continue;',
    a: "if (pestanasDe(contenedor)[k].getAttribute('aria-selected') === 'true') continue;",
    cae: '② la pestaña abierta al montar no se re-pulsa, y una pestaña MUERTA sigue dando su aviso',
  },
  {
    fichero: 'scripts/_datos-del-censo.mjs',
    de: 'pendientes: PENDIENTES_DE_OFICINA }) },',
    a: 'pendientes: PENDIENTES_DE_OFICINA.slice(0, 1) }) },',
    cae: '③ la lista de partes de oficina llega al suelo del censo',
  },
  {
    fichero: 'scripts/_estados-del-censo.mjs',
    de: "renderPartesOficinaView: 'po-lista'",
    a: "renderPartesOficinaView: 'po-detalle'",
    cae: '④ el censo abre el parte de una fila de oficina, con su contrato, y ve sus casillas',
  },
  {
    fichero: 'scripts/censo-objetivo-tactil-panel.mjs',
    de: 'if (!filasAbiertas.length) noSupe(',
    a: 'if (!filasAbiertas.length) decir(',
    cae: '④ el censo usa el gesto y cae si no abre ninguna fila',
  },
  {
    fichero: 'scripts/_datos-del-censo.mjs',
    de: 'contenidoVersion: 1, puedeEditarContenido: ABIERTO,',
    a: 'contenidoVersion: 1, puedeEditarContenido: true,',
    cae: '⑤ el parte de muestra es un borrador y su ficha se mide EDITABLE',
  },
  {
    fichero: 'scripts/_datos-del-censo.mjs',
    de: "lineas: [{ id: 1, bloque: 'materiales',",
    a: "lineas: [{ id: 1, bloque: 'material',",
    cae: '⑤ los candados y los bloques de TODOS los contratos tienen la forma y los valores del dominio',
  },
];
