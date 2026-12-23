// tests/scrum1927-distintivo-ia.test.mjs — SCRUM-1927 · EL DISTINTIVO ✦ DE PROCEDENCIA, COMO PIEZA PROPIA
//
// Pieza P6 de «Tu IA» (versión 1.2, SCRUM-1936). El ✦ de PROCEDENCIA dice «esto lo propuso la IA,
// revísalo». Es UN componente (`public/dashboard/js/distintivoIA.js`) y nadie más escribe su marcado.
//
// Textos: lienzo D5 firmado (firma nº46, SCRUM-1656 c.23172) → T5 «✦ sugerido», T6 (aria-label),
// T7 (tooltip). Y la firma nº49 (SCRUM-1656 c.23190): el ✦ sale de los dos textos del importador
// (nº40) para que el glifo lo ponga EN EXCLUSIVA este componente.
//
// LOS CUATRO CANDADOS DEL TICKET, cada uno con su caso:
//   ① jamás en un documento que sale del negocio (PDF, presupuesto del cliente, factura, WhatsApp);
//   ② jamás junto a nada fiscal;
//   ③ un solo componente, con tokens de DESIGN.md, aria-label y tooltip firmados, no solo color;
//   ④ un ✦ sin `origen: 'ia'` detrás es mentira de pantalla: el componente NO lo pinta.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, todos } from './_banco-vistas.mjs';
import { vigilarRed } from './_red-en-calma.mjs';
import { aprobacionesDeMicrocopy } from './_microcopy-aprobada.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const leer = (rel) => fs.readFileSync(path.join(RAIZ, rel), 'utf8');
// SCRUM-2124b · hasta que la red esté en calma, no 30 ms fijos (`_red-en-calma.mjs`).
const vuelo = vigilarRed();
const espera = () => vuelo.enCalma();

const COMPONENTE = 'public/dashboard/js/distintivoIA.js';
const T5 = '✦ sugerido';
const T6 = 'Sugerido por la IA YaQu. Revísalo.';
const T7 = 'Es una sugerencia de la IA YaQu. Revísala.';

/** Los ÚNICOS consumidores del distintivo. Uno nuevo se añade AQUÍ, con su motivo (candados ① y ②). */
const CONSUMIDORES = Object.freeze({
  'public/dashboard/js/importadorVistaPrevia.js': 'SCRUM-1927 · sugerencias del cerebro en la vista previa del importador de clientes',
});

function banco(red) {
  const b = cargarDashboard(RAIZ, red ? { red, rol: 'admin' } : { rol: 'admin' });
  assert.deepEqual(b.fallos, [], 'un script del panel no cargó: nada de lo de abajo mediría');
  return b.ctx;
}
const distintivo = (ctx) => {
  assert.ok(ctx.distintivoIA && typeof ctx.distintivoIA.procedencia === 'function',
    `🔴 no existe window.distintivoIA.procedencia: el componente ${COMPONENTE} no está cargado en el panel`);
  return ctx.distintivoIA;
};
/** Monta el HTML que devuelve el componente en un nodo del banco y devuelve sus chips. */
function montar(ctx, html) {
  const caja = ctx.document.createElement('div');
  caja.innerHTML = html;
  return { caja, chips: todos(caja).filter((n) => n.classList && n.classList.contains('ia-procedencia')) };
}
const textoVisible = (n) => todos(n)
  .filter((x) => !(x.getAttribute && x.getAttribute('aria-hidden') === 'true' && x.classList.contains('ia-procedencia__ayuda'))
    && !todosLosAncestrosHasta(x, n).some((a) => a.classList && a.classList.contains('ia-procedencia__ayuda')))
  .map((x) => x._texto || '').filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
function todosLosAncestrosHasta(x, tope) {
  const out = [];
  for (let p = x._padre; p && p !== tope; p = p._padre) out.push(p);
  return out;
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// ④ SIN `origen: 'ia'` NO HAY ✦ — el candado vive DENTRO del componente, no en cada llamada
// ═════════════════════════════════════════════════════════════════════════════════════════════
test('SCRUM-1927 · ④ el componente NO pinta nada si el origen no es exactamente \'ia\'', () => {
  const d = distintivo(banco());
  for (const o of [undefined, null, '', 'codigo', 'ninguno', 'persona', 'modelo', 'diccionario', 'IA', ' ia', true, 1, { origen: 'ia' }]) {
    assert.equal(d.procedencia(o), '', `🔴 con origen ${JSON.stringify(o)} el componente pinta un ✦: mentira de pantalla`);
  }
  assert.notEqual(d.procedencia('ia'), '', 'CONTROL: con origen \'ia\' sí pinta');
});

// ═════════════════════════════════════════════════════════════════════════════════════════════
// ③ UN COMPONENTE: T5 visible, T6 aria-label, T7 tooltip con foco de teclado; el glifo, aria-hidden
// ═════════════════════════════════════════════════════════════════════════════════════════════
test('SCRUM-1927 · ③ con origen \'ia\': «✦ sugerido» a la vista, T6 de aria-label, T7 de tooltip, foco de teclado', () => {
  const ctx = banco();
  const { chips } = montar(ctx, distintivo(ctx).procedencia('ia'));
  assert.equal(chips.length, 1, `🔴 se esperaba UN chip .ia-procedencia, hay ${chips.length}`);
  const c = chips[0];
  assert.equal(textoVisible(c), T5, '🔴 el texto visible no es T5');
  assert.equal(c.getAttribute('aria-label'), T6, '🔴 el aria-label no es T6');
  assert.equal(c.getAttribute('role'), 'img', '🔴 sin role, el aria-label de un span no se anuncia');
  assert.equal(c.getAttribute('tabindex'), '0', '🔴 sin tabindex el tooltip no sale con el teclado');
  const glifo = todos(c).find((n) => n.classList && n.classList.contains('ia-procedencia__glifo'));
  assert.ok(glifo && glifo._texto === '✦' && glifo.getAttribute('aria-hidden') === 'true', '🔴 el ✦ no va en su span con aria-hidden');
  const ayuda = todos(c).find((n) => n.classList && n.classList.contains('ia-procedencia__ayuda'));
  assert.ok(ayuda, '🔴 no hay tooltip');
  assert.equal(ayuda._texto, T7, '🔴 el tooltip no es T7');
  assert.equal(ayuda.getAttribute('aria-hidden'), 'true', 'el tooltip lo dice ya T6: no se lee dos veces');
});

test('SCRUM-1927 · ③ el tooltip sale con el ratón Y con el foco, y no depende solo del color (CSS con tokens)', () => {
  const css = leer('public/dashboard/css/styles.css');
  const ini = css.indexOf('SCRUM-1927');
  assert.ok(ini >= 0, '🔴 no está el bloque SCRUM-1927 en styles.css');
  const bloque = css.slice(ini, css.indexOf('/* fin SCRUM-1927 */', ini));
  assert.match(bloque, /\.ia-procedencia:hover\s+\.ia-procedencia__ayuda/, '🔴 el tooltip no sale al pasar el ratón');
  assert.match(bloque, /\.ia-procedencia:focus(?:-visible)?\s+\.ia-procedencia__ayuda/, '🔴 el tooltip no sale con el foco del teclado');
  assert.match(bloque, /\.ia-procedencia:focus-visible\s*\{[^}]*var\(--ring\)/, '🔴 sin anillo de Foco');
  assert.match(bloque, /prefers-reduced-motion/, '🔴 sin prefers-reduced-motion');
  // Solo tokens: ningún color escrito a mano dentro del bloque (comentarios incluidos: tampoco los lleva).
  assert.doesNotMatch(bloque, /#[0-9a-f]{3,8}\b|rgba?\(/i, '🔴 un color a mano en el distintivo: DESIGN.md es la única fuente');
  assert.match(leer('DESIGN.md'), /### Distintivo ✦ de procedencia/, '🔴 el componente no consta en DESIGN.md (candado ③)');
});

test('SCRUM-1927 · ③ nadie más escribe el marcado ni los textos del distintivo: solo el componente', () => {
  const dir = path.join(RAIZ, 'public');
  const intrusos = [];
  (function recorrer(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { recorrer(p); continue; }
      if (!/\.(js|html)$/.test(e.name)) continue;
      const rel = path.relative(RAIZ, p).replace(/\\/g, '/');
      if (rel === COMPONENTE) continue;
      const f = fs.readFileSync(p, 'utf8');
      if (/ia-procedencia/.test(f) || f.includes(T6) || f.includes(T7)) intrusos.push(rel);
    }
  })(dir);
  assert.deepEqual(intrusos, [], '🔴 marcado o textos del ✦ escritos a mano fuera del componente');
  const comp = leer(COMPONENTE);
  assert.ok(comp.includes(T6) && comp.includes(T7), 'CONTROL: el componente sí los lleva');
});

test('SCRUM-1927 · ③ T5, T6 y T7 constan en su ficha aprobada (firma nº46, SCRUM-1656 c.23172)', () => {
  // Por su RUTA EXACTA (SCRUM-1306): «¿consta en alguna ficha?» seguiría diciendo que sí tras otra firma.
  const ficha = aprobacionesDeMicrocopy().find((a) => a.ruta === 'docs/microcopy/2026-12-04-SCRUM-1927-distintivo-ia.md');
  assert.ok(ficha, '🔴 no encuentro docs/microcopy/2026-12-04-SCRUM-1927-distintivo-ia.md');
  assert.equal(ficha.aprobada, true, `🔴 la ficha no cuenta como aprobada (estado ${ficha.estado})`);
  for (const t of [T5, T6, T7]) assert.ok(ficha.literales.includes(t), `🔴 «${t}» no consta en la ficha`);
});

test('SCRUM-1927 · las dos frases de la sugerencia, SIN ✦, constan en su ficha (firma nº49, SCRUM-1656 c.23190) y se pintan', () => {
  const ficha = aprobacionesDeMicrocopy().find((a) => a.ruta === 'docs/microcopy/2026-12-04-SCRUM-1927-sugerencia-sin-glifo.md');
  assert.ok(ficha, '🔴 no encuentro la ficha de la firma nº49');
  assert.equal(ficha.aprobada, true, `🔴 la ficha no cuenta como aprobada (estado ${ficha.estado})`);
  const fuente = leer('public/dashboard/js/importadorVistaPrevia.js');
  for (const t of ['Sugerencia: {campo}', 'Sugerencia automática: no cambia nada hasta que la eliges.']) {
    assert.ok(ficha.literales.includes(t), `🔴 «${t}» no consta en la ficha`);
    assert.ok(fuente.includes(t.replace('{campo}', '')), `🔴 «${t}» no se pinta en el importador`);
  }
});

// ═════════════════════════════════════════════════════════════════════════════════════════════
// ① y ② DÓNDE PUEDE IR: solo los consumidores declarados, ninguno fiscal ni de documento que sale
// ═════════════════════════════════════════════════════════════════════════════════════════════
test('SCRUM-1927 · ①② solo los consumidores declarados llaman al distintivo, y ninguno es fiscal ni sale del negocio', () => {
  const dir = path.join(RAIZ, 'public');
  const llaman = [];
  (function recorrer(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { recorrer(p); continue; }
      if (!/\.(js|html)$/.test(e.name)) continue;
      const rel = path.relative(RAIZ, p).replace(/\\/g, '/');
      if (rel === COMPONENTE) continue;
      if (/distintivoIA\b/.test(fs.readFileSync(p, 'utf8'))) llaman.push(rel);
    }
  })(dir);
  const scriptTag = llaman.filter((r) => r.endsWith('.html'));
  assert.deepEqual(scriptTag, ['public/dashboard/index.html'], '🔴 el componente se carga fuera del panel interno (candado ①)');
  const js = llaman.filter((r) => r.endsWith('.js') && r !== 'public/sw.js').sort();
  assert.deepEqual(js, Object.keys(CONSUMIDORES).sort(), '🔴 un consumidor del ✦ no declarado: añádelo a CONSUMIDORES con su motivo');
  for (const r of js) {
    assert.doesNotMatch(r, /invoice|factura|verifactu|fiscal|pdf|whatsapp|presupuestoPublico|public\/q\//i,
      `🔴 ${r} es una superficie fiscal o de documento que sale del negocio (candados ① y ②)`);
  }
});

test('SCRUM-1927 · ① el servidor (PDF, WhatsApp, correo, página del cliente) no lleva el ✦ ni sus textos', () => {
  const dir = path.join(RAIZ, 'src');
  const con = [];
  let vistos = 0;
  (function recorrer(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { recorrer(p); continue; }
      if (!/\.(ts|html|hbs|ejs)$/.test(e.name)) continue;
      vistos++;
      const f = fs.readFileSync(p, 'utf8');
      if (f.includes('✦') || f.includes(T6) || f.includes(T7) || /ia-procedencia/.test(f)) con.push(path.relative(RAIZ, p));
    }
  })(dir);
  assert.ok(vistos > 200, `🔴 CIEGO: solo he leído ${vistos} ficheros de src/`);
  assert.deepEqual(con, [], '🔴 el ✦ aparece en código de servidor: puede acabar en un documento que sale del negocio');
});

// ═════════════════════════════════════════════════════════════════════════════════════════════
// EL PRIMER USO: la vista previa del importador de clientes
// ═════════════════════════════════════════════════════════════════════════════════════════════
const COMUNIDADES = [
  'RELACIÓN DE COMUNIDADES;;;;;', ';;;;;', ';;;;;',
  'NOMBRE COMUNIDAD;DIRECCION;CP;POBLACION;TELEFONO;NOTAS',
  'CDAD. PROP. CALLE OLMO 12;C/ Olmo 12;28001;Madrid;611 22 33 44;portal A',
  'CDAD. PROP. AVDA. SOL 4;Avda. Sol 4;08001;Barcelona;622 33 44 55;',
].join('\n');

/** Un servidor mínimo: `analizar` devuelve el plan que se le da (con la forma del motor). */
function servidorCon(planInicial) {
  const peticiones = [];
  const fetch = async (url, opts) => {
    const cuerpo = opts && opts.body ? JSON.parse(opts.body) : {};
    peticiones.push({ url: String(url), cuerpo });
    let body = [];
    if (String(url).includes('/import/analizar')) {
      body = cuerpo.mapeo
        ? { ...planInicial, columnas: planInicial.columnas.map((c, j) => ({ ...c, rol: cuerpo.mapeo.columnas[j], origen: 'persona', sugerencia: undefined })),
          mapeo: cuerpo.mapeo, cerebro: { ...planInicial.cerebro, origen: 'codigo' } }
        : planInicial;
    }
    return { ok: true, status: 200, statusText: '200', headers: { get: () => 'application/json' },
      json: async () => body, text: async () => JSON.stringify(body), blob: async () => ({}) };
  };
  return { peticiones, red: { fetch: vuelo.vigilar(fetch) } };
}

function plan({ origen, conSugerencia }) {
  const roles = ['ignorar', 'direccion', 'cp', 'ciudad', 'telefono', 'notas'];
  return {
    ok: true, huella: 'h', codificacion: 'utf-8', origen: 'csv', ncol: 6,
    mapeo: { filaCabecera: 4, columnas: roles },
    columnas: roles.map((rol, j) => ({
      indice: j, cabecera: 'C' + j, rol, origen: j === 0 ? 'ninguno' : 'diccionario', muestras: ['m' + j],
      ...(j === 0 && conSugerencia ? { sugerencia: { rol: 'nombre', origen: 'modelo', modelo: 'falso-1', discrepa: false } } : {}),
    })),
    filas: [{ fila: 1, estado: 'ignorada', motivo: 'titulo', cliente: null, dudas: [], claves: [] }],
    recuento: { entrada: 1, importar: 0, rechazadas: 0, ignoradas: 1 },
    cerebro: { adaptador: origen === 'ia' ? 'falso' : 'ninguno', consultado: origen === 'ia', ok: origen === 'ia', motivo: null, modelo: null, origen, tareaVersion: null },
  };
}

async function abrir(p) {
  const srv = servidorCon(p);
  const ctx = banco(srv.red);
  ctx.abrirImportadorVistaPrevia();
  const body = ctx.document.body;
  body.querySelector('#imp-pegar').value = COMUNIDADES;
  await body.querySelector('#imp-seguir').onclick();
  await espera();
  return { ctx, body, chips: () => todos(body).filter((n) => n.classList && n.classList.contains('ia-procedencia')) };
}

test('SCRUM-1927 · importador: con origen \'ia\', el ✦ sugerido va en la leyenda de la propuesta y junto a cada sugerencia', async () => {
  const { body, chips } = await abrir(plan({ origen: 'ia', conSugerencia: true }));
  const leyenda = body.querySelector('.imp-leyenda-ia');
  assert.ok(leyenda, '🔴 falta la leyenda de la propuesta');
  assert.equal(todos(leyenda).filter((n) => n.classList && n.classList.contains('ia-procedencia')).length, 1, '🔴 la leyenda de la propuesta no lleva el distintivo');
  const nota = body.querySelectorAll('.imp-td-nota').find((n) => n.getAttribute('data-nota-col') === '0');
  assert.equal(todos(nota).filter((n) => n.classList && n.classList.contains('ia-procedencia')).length, 1, '🔴 la sugerencia de la columna A no lleva el distintivo');
  assert.equal(chips().length, 2, `🔴 se esperaban 2 distintivos (leyenda + 1 sugerencia), hay ${chips().length}`);
  // Firma nº49 (c.23190): el ✦ lo pone SOLO el componente; los textos del importador ya no lo llevan.
  const boton = body.querySelector('.imp-sugerencia');
  assert.equal(boton.textContent, 'Sugerencia: Nombre', '🔴 el botón sigue llevando su propio ✦');
  const fuente = leer('public/dashboard/js/importadorVistaPrevia.js');
  assert.ok(!/'[^'\n]*✦[^'\n]*'/.test(fuente), '🔴 queda un ✦ escrito a mano en un literal del importador');
});

test('SCRUM-1927 · importador: elegida la sugerencia, la persona decidió y el ✦ de esa columna se va', async () => {
  const { body, chips } = await abrir(plan({ origen: 'ia', conSugerencia: true }));
  await body.querySelector('.imp-sugerencia').onclick();
  await espera();
  const nota = body.querySelectorAll('.imp-td-nota').find((n) => n.getAttribute('data-nota-col') === '0');
  assert.equal(todos(nota).filter((n) => n.classList && n.classList.contains('ia-procedencia')).length, 0, '🔴 el ✦ sigue en una columna que ya eligió la persona');
  assert.ok(chips().length <= 1, 'solo puede quedar el de la leyenda');
});

test('SCRUM-1927 · ④ importador: con una sugerencia pero SIN origen \'ia\' detrás, no se pinta ningún ✦', async () => {
  const { chips } = await abrir(plan({ origen: 'codigo', conSugerencia: true }));
  assert.equal(chips().length, 0, '🔴 un ✦ sin origen \'ia\' detrás: mentira de pantalla');
});

test('SCRUM-1927 · ④ importador: producción («ninguno», sin sugerencias) no pinta ningún ✦', async () => {
  const { chips, body } = await abrir(plan({ origen: 'codigo', conSugerencia: false }));
  assert.equal(chips().length, 0);
  assert.equal(body.querySelector('.imp-leyenda-ia'), null);
});
