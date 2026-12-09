// tests/scrum1994-rastro-gasto-parte.test.mjs — SCRUM-1994 · Versión 1.10 (SCRUM-1973) · S2.
//
// Literal del fundador (9-dic): «los gastos cuando los añades en un parte de trabajo como que se añaden y
// no queda muestra de que se han añadido». Medido: el toast «✓ Gasto añadido a este trabajo.» ya salía; lo
// que faltaba es lo que QUEDA. Junto a «+ Gasto» del parte, «N gastos en este trabajo» (al jefe, con su
// importe), que lleva a la pestaña «Gastos» del trabajo. Firmado por delegación (SCRUM-1656 c.23294).
// Banco de vistas: el parte y la ficha REALES de `public/`, con la API doblada en la frontera.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const leer = (r) => fs.readFileSync(path.join(RAIZ, r), 'utf8');

// Mutaciones del catálogo (meta-guard, A3): cada una tumba al menos un test de este fichero.
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'public/dashboard/js/parteDetailView.js',
    // Tras guardar ya no se vuelve a pedir el resumen: el gasto entra y el parte sigue mudo.
    de: "      window.abrirAltaDeGasto({ id: parte.jobId, titulo: '' }, cargarResumen);",
    a: "      window.abrirAltaDeGasto({ id: parte.jobId, titulo: '' }, null);",
    cae: 'PARTE · 🔴 al guardar un gasto desde el parte, el toast de siempre Y el resumen aparece (operario: sin importe)',
  },
  {
    fichero: 'public/dashboard/js/gastosDelTrabajo.js',
    // El operario vería el total del coste (la maqueta §② dice que no).
    de: '  if (!veEconomia || typeof fmtMoneyEs !== \'function\') return texto;',
    a: '  if (typeof fmtMoneyEs !== \'function\') return texto;',
    cae: 'PARTE · 🔴 al guardar un gasto desde el parte, el toast de siempre Y el resumen aparece (operario: sin importe)',
  },
  {
    fichero: 'public/dashboard/js/jobDetailView.js',
    // La pestaña pedida no se usa: el enlace lleva a la ficha, pero no a «Gastos».
    de: '  montarPestanasDeLaFicha(body, job.id, h2, pedida || recordada);',
    a: '  montarPestanasDeLaFicha(body, job.id, h2, recordada);',
    cae: 'FICHA · `abrirTrabajoEnPestana(id, \'gastos\')` abre la pestaña «Gastos», y sólo UNA vez',
  },
];

const texto = (n) => String((n && n.textContent) || '').trim();
const esperar = async (veces = 14) => { for (let i = 0; i < veces; i++) await new Promise((r) => setTimeout(r, 0)); };
const attr = (n, a) => (n && typeof n.getAttribute === 'function' ? n.getAttribute(a) : null);
const conAttr = (raiz, a, v) => todos(raiz).filter((n) => attr(n, a) != null && (v === undefined || attr(n, a) === v));
const botonPorTexto = (raiz, t) => todos(raiz).filter((n) => n.tagName && /^button$/i.test(n.tagName) && texto(n) === t);
const G = (id, amount) => ({ id, concept: 'g' + id, amount, currency: 'EUR', date: '2026-12-02T10:00:00Z', tieneFoto: false, jobId: 77, teamMemberId: null, valoradoEn: null });

const PARTE = Object.freeze({
  id: 17, numero: 'PT-2026-009', clienteNombre: 'Cliente de pruebas', jobId: 77,
  fecha: '2026-12-03T08:00:00.000Z', obra: null, referencia: null,
  entrada: '09:10', salida: '11:40', desplazamientos: 1, kilometros: 8,
  tecnicos: [], tipo: null,
  lineas: [{ bloque: 'mano_obra', unds: 1, descripcion: 'Revisión' }],
  notas: null, estado: 'borrador', firmoElCliente: false, firmoElTecnico: false,
  puedeEditarContenido: { ok: true, motivo: null }, puedeEditarPrecios: { ok: true, motivo: null },
  visitaN: null, visitaM: null, fotos: [],
});

/** El parte montado; `gastos()` responde a `GET /admin/jobs/77/gastos` (una función que lanza = carga fallida). */
async function montarParte({ rol = 'tecnico', gastos, irA } = {}) {
  const b = cargarDashboard(RAIZ);
  b.ctx.appUserRole = rol;
  const toasts = [];
  b.ctx.showToast = (m) => { toasts.push(m); };
  const c = b.mk('div');
  const estado = { gastos: gastos || [] };
  const pedidas = [];
  const apiRequest = async (u, o = {}) => {
    if (u === '/admin/partes/17' && !o.method) return { ...PARTE };
    pedidas.push(`${(o.method || 'GET').toUpperCase()} ${u}`);
    if (u === '/admin/jobs/77/gastos') {
      if (typeof estado.gastos === 'function') return estado.gastos();
      return { gastos: estado.gastos.slice() };
    }
    if (u === '/admin/expenses' && o.method === 'POST') {
      const body = JSON.parse(o.body);
      estado.gastos.push(G(900 + estado.gastos.length, body.amount));
      return { id: 901 };
    }
    if (/\/admin\/providers/.test(u)) return [];
    return {};
  };
  b.ctx.apiRequest = apiRequest;
  assert.equal(await b.ctx.renderParteDetailView(c, 17, { apiRequest, irATrabajoEnPestana: irA }), true, '🔴 SUELO: el parte no se pintó');
  await esperar();
  return { b, c, toasts, pedidas };
}
const resumenDe = (c) => conAttr(c, 'data-parte-gasto-resumen', '1')[0];

test('los textos son los firmados (c.23294), con su firma en la línea y su ficha', () => {
  const b = cargarDashboard(RAIZ);
  const T = b.ctx.TEXTOS_GASTOS_EN_EL_PARTE;
  assert.equal(T.enEsteTrabajo('3 gastos'), '3 gastos en este trabajo');
  assert.equal(T.conImporte('3 gastos en este trabajo', '142,10 €'), '3 gastos en este trabajo · 142,10 €');
  const lineas = leer('public/dashboard/js/gastosDelTrabajo.js').split('\n').filter((l) => /^\s+(enEsteTrabajo|conImporte):/.test(l));
  assert.equal(lineas.length, 2, 'SUELO: las dos claves');
  for (const l of lineas) assert.ok(/APROBADO .*SCRUM-1656 comentario 23294/.test(l), `🔴 sin su firma en la línea: ${l.trim()}`);
  assert.ok(fs.existsSync(path.join(RAIZ, 'docs/microcopy/2026-12-09-SCRUM-1994-rastro-del-gasto.md')), '🔴 sin ficha de microcopy');
});

/** El alta corta del operario, desde el «+ Gasto» del parte. */
async function guardarGasto(b, c) {
  conAttr(c, 'data-parte-gasto', '1')[0].click();
  await esperar();
  const doc = b.ctx.document;
  doc.getElementById('gasto-corto-concepto').value = 'cinta teflón';
  doc.getElementById('gasto-corto-importe').value = '2';
  botonPorTexto(doc.getElementById('gasto-corto'), 'Guardar gasto')[0].click();
  await esperar(20);
}

test('PARTE · al ABRIR no pide nada más (contrato de SCRUM-1697) y no hay resumen; si tras guardar la carga FALLA, tampoco', async () => {
  const { c, pedidas } = await montarParte({ gastos: [G(1, 12.1)] });
  // (El dictado pregunta aparte por la IA —`/admin/ia/disponible`—: no es de este ticket.)
  assert.deepEqual(pedidas.filter((p) => /gastos/.test(p)), [], '🔴 el parte pide los gastos al abrir (rompe «una sola petición»)');
  const r = resumenDe(c);
  assert.ok(r, 'SUELO: la ranura del resumen existe junto a «+ Gasto»');
  assert.equal(r.hidden, true);
  const fallo = await montarParte({ gastos: () => { throw new Error('500'); } });
  await guardarGasto(fallo.b, fallo.c);
  assert.equal(resumenDe(fallo.c).hidden, true, '🔴 una carga fallida se pinta como si supiera');
  assert.equal(texto(resumenDe(fallo.c)), '');
});

test('PARTE · 🔴 al guardar un gasto desde el parte, el toast de siempre Y el resumen aparece (operario: sin importe)', async () => {
  const { b, c, toasts } = await montarParte({ gastos: [G(1, 12.1)] });
  await guardarGasto(b, c);
  assert.deepEqual(toasts, ['✓ Gasto añadido a este trabajo.'], 'la confirmación de siempre, sin texto nuevo');
  const r = resumenDe(c);
  assert.equal(r.hidden, false, '🔴 tras guardar, el parte no deja rastro');
  assert.equal(texto(r), '2 gastos en este trabajo', '🔴 el resumen no cuenta lo guardado (o el operario ve el importe)');
});

test('RESUMEN · el JEFE ve el importe; una fila sin importe legible lo quita; vacío o sin lista → nada', () => {
  const b = cargarDashboard(RAIZ);
  const r = b.ctx.resumenDeGastosEnElParte;
  assert.match(r([G(1, 12.1), G(2, 130)], true, 'EUR'), /^2 gastos en este trabajo · 142,10\s€$/, '🔴 al jefe le falta el importe');
  assert.equal(r([G(1, 12.1), G(2, 130)], false, 'EUR'), '2 gastos en este trabajo', '🔴 el operario ve el total del coste');
  assert.equal(r([G(1, 12.1), G(2, 'x')], true, 'EUR'), '2 gastos en este trabajo', '🔴 un total que se salta filas');
  assert.equal(r([G(1, 12.1)], true, 'EUR').startsWith('1 gasto en este trabajo · '), true, 'el singular de SCRUM-917');
  assert.equal(r([], true, 'EUR'), '');
  assert.equal(r(undefined, true, 'EUR'), '');
});

test('PARTE · el resumen lleva a la pestaña «Gastos» del TRABAJO del parte', async () => {
  const idas = [];
  const { c } = await montarParte({ gastos: [G(1, 5)], irA: (id, clave) => idas.push([id, clave]) });
  resumenDe(c).click();
  assert.deepEqual(idas, [[77, 'gastos']]);
});

test('FICHA · `abrirTrabajoEnPestana(id, \'gastos\')` abre la pestaña «Gastos», y sólo UNA vez', async () => {
  const b = cargarDashboard(RAIZ);
  const JOB = { id: 7, status: 'en_curso', createdAt: '2026-12-01T09:00:00Z', titulo: 'Avería', customer: { id: 3, name: 'Sr. Ruiz' },
    asignados: [], operario: null, quoteId: null, quote: null, albaranes: [], partes: [], notes: '', direccion: null, invoices: [] };
  b.ctx.apiRequest = async (u) => {
    if (/\/admin\/jobs\/7\/gastos$/.test(u)) return { gastos: [] };
    if (/\/admin\/jobs\/7\/fotos$/.test(u)) return { grupos: [], delTrabajo: [] };
    if (/^\/admin\/jobs\/7$/.test(u)) return JOB;
    if (/\/admin\/team/.test(u)) return [];
    if (/\/admin\/partes/.test(u)) return { partes: [] };
    return {};
  };
  b.ctx.appUserRole = 'tecnico';
  const navegado = [];
  b.ctx.renderAppView = (v, o) => navegado.push([v, o && o.jobId]);
  const abierta = async () => {
    const r = await pintarVista(b, 'renderJobDetailView', 7);
    assert.equal(r.error, null, `SUELO: la ficha no monta (${r.error && r.error.message})`);
    await esperar();
    const sel = todos(b.ctx.document.body).find((n) => attr(n, 'role') === 'tab' && attr(n, 'aria-selected') === 'true');
    const panel = sel && b.ctx.document.getElementById(attr(sel, 'aria-controls'));
    return panel && panel.dataset ? panel.dataset.seccion : null;
  };
  assert.notEqual(await abierta(), 'gastos', 'SUELO: por defecto la ficha NO abre en «Gastos»');
  assert.equal(b.ctx.abrirTrabajoEnPestana(7, 'gastos'), true);
  assert.deepEqual(navegado, [['jobs-detail', 7]]);
  assert.equal(await abierta(), 'gastos', '🔴 el enlace del parte no deja la ficha en «Gastos»');
  assert.notEqual(await abierta(), 'gastos', '🔴 la pestaña pedida se queda pegada (debe ser de un solo uso)');
});
