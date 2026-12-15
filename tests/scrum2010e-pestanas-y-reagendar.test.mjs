// tests/scrum2010e-pestanas-y-reagendar.test.mjs — SCRUM-2010e (S2), dos restos de PANTALLA de la lista y la ficha
//
//   ① La tira de pestañas de estado de la lista de Trabajos se PARTE en renglones cuando no cabe, en vez de desplazar
//     escondiendo las últimas. Medido por S6 (SCRUM-2010 c.23401) y por S2 en yaqu.app: a 390 la tira medía 561 px
//     para 364; «Cerrado» asomaba 18 px y «Todos» nada. Aquí se mide la HOJA (la regla acotada a `.jobs-pantalla`);
//     el renderizado a 390 y 1280 lo mide el banco de navegador
//     `docs/master/evidencias/SCRUM-2010/banco-pestanas-agendado-facturar.mjs` (registro: docs/master/SCRUM-2010.md).
//   ② La ficha de un trabajo AGENDADO ofrece «Reagendar» en su «⋯» (c.23371: «la ficha de un trabajo "Agendado" no
//     tiene ninguna acción, y "Reagendar" solo está en el "⋯" de la lista»). Mismo literal, mismo modal
//     (`abrirAgendarTrabajo`) y misma petición que la lista. Solo con `status === 'agendado'`.
//
// ② mide el DOM RENDERIZADO: `renderJobDetailView` con el dashboard entero (banco de vistas) y la API doblada en la
// frontera (`apiRequest`).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { ejecutableDe } from './_guard-texto.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Lo que este test tiene que tumbar (SCRUM-1387). */
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/css/styles.css',
    de: '  flex-wrap: wrap; overflow: hidden;\n  border-bottom: 0; box-shadow: inset 0 -1px 0 var(--neutral-100);',
    a: '  overflow-x: auto; overflow-y: hidden; overscroll-behavior-x: contain; scrollbar-width: none;\n  border-bottom: 0; box-shadow: inset 0 -1px 0 var(--neutral-100);',
    cae: 'SCRUM-2010e · ① la tira de pestañas de la lista se parte en renglones; no desplaza escondiendo pestañas' },
  { fichero: 'public/dashboard/js/jobDetailView.js',
    de: "if (job.status === 'agendado' && typeof abrirAgendarTrabajo === 'function') { // SCRUM-2010e · solo agendado",
    a: "if (job.status !== 'cerrado' && typeof abrirAgendarTrabajo === 'function') { // SCRUM-2010e · solo agendado",
    cae: 'SCRUM-2010e · ② la ficha de un trabajo agendado ofrece «Reagendar» en el «⋯», y solo ella' },
  { fichero: 'public/dashboard/js/jobActionsRegistry.js',
    de: "{ id: 'btnReagendar', destino: 'overflow' },",
    a: "{ id: 'btnReagendar', destino: 'secundaria' },",
    cae: 'SCRUM-2010e · ② la ficha de un trabajo agendado ofrece «Reagendar» en el «⋯», y solo ella' },
  { fichero: 'public/dashboard/js/jobDetailView.js',
    de: "reagendarBtn.addEventListener('click', () => abrirAgendarTrabajo(job, patchTrabajo));",
    a: "reagendarBtn.addEventListener('click', () => {});",
    cae: 'SCRUM-2010e · ③ pulsar «Reagendar» abre el modal de la lista y guarda con PATCH {status:agendado, scheduledAt}' },
];

// ── ① LA HOJA ──────────────────────────────────────────────────────────────────────────────────────
/** Todas las declaraciones de las reglas cuyo selector es EXACTAMENTE `sel` (también dentro de un @media). */
function declaracionesDe(css, sel) {
  // El sitio único para quitar comentarios (SCRUM-700), CON SUELO (SCRUM-719/1395): si el filtro se quedara ciego,
  // el selector que este test mira tiene que seguir ahí, o para. En CSS, ni `//` ni `#` comentan (SCRUM-1851).
  const sinComentarios = ejecutableDe(css, {
    ancla: sel, donde: 'public/dashboard/css/styles.css', almohadillaEsComentario: false, barraDobleEsComentario: false,
  });
  const out = [];
  const re = /([^{};]+)\{([^{}]*)\}/g;
  let m;
  while ((m = re.exec(sinComentarios))) {
    const selectores = m[1].split(',').map((s) => s.trim().replace(/\s+/g, ' '));
    if (selectores.includes(sel)) out.push(m[2]);
  }
  return out;
}

test('SCRUM-2010e · ① la tira de pestañas de la lista se parte en renglones; no desplaza escondiendo pestañas', () => {
  const css = fs.readFileSync(path.join(RAIZ, 'public/dashboard/css/styles.css'), 'utf8');
  const reglas = declaracionesDe(css, '.jobs-pantalla .data-card-tabs');
  // CONTROL POSITIVO del instrumento: la regla acotada existe y se lee (si no, todo lo de abajo pasaría a ciegas).
  assert.ok(reglas.length >= 1, 'CIEGO: no encuentro ninguna regla `.jobs-pantalla .data-card-tabs`');
  assert.ok(reglas.some((r) => /box-shadow:\s*inset 0 -1px 0/.test(r)), 'CIEGO: la regla leída no es la de la tira (sin su raya)');
  const todo = reglas.join(';');
  assert.match(todo, /flex-wrap:\s*wrap/, '🔴 la tira no se parte: a 390 «Cerrado» y «Todos» quedan fuera de la pantalla');
  assert.doesNotMatch(todo, /overflow-x:\s*(auto|scroll)/, '🔴 la tira vuelve a desplazar en horizontal (lo que escondía pestañas)');
  assert.doesNotMatch(todo, /flex-wrap:\s*nowrap/, 'ninguna regla de la tira la vuelve a un solo renglón');
  // Y cada pestaña sigue sin partirse por dentro ni encogerse: lo que baja de renglón es la pestaña entera.
  const pestana = declaracionesDe(css, '.jobs-pantalla .data-card-tab').join(';');
  assert.match(pestana, /white-space:\s*nowrap/, 'el rótulo de una pestaña no se parte en dos líneas');
  assert.match(pestana, /flex-shrink:\s*0/, 'una pestaña no se encoge (se recortaría su rótulo)');
  assert.match(pestana, /min-height:\s*44px/, 'cada pestaña conserva los 44 px de AB6 en móvil');
});

// ── ② y ③ LA FICHA ─────────────────────────────────────────────────────────────────────────────────
const T = 'Reagendar';
const texto = (n) => String((n && n.textContent) || '').trim();
const esBoton = (x) => String(x.tagName || '').toUpperCase() === 'BUTTON';
const esperar = async (veces = 12) => { for (let i = 0; i < veces; i++) await new Promise((r) => setTimeout(r, 0)); };

function trabajo(status) {
  return {
    id: 86, status, createdAt: '2026-11-10T10:00:00.000Z', titulo: 'Cambio de grifo',
    scheduledAt: status === 'pendiente_agendar' ? null : '2026-11-18T17:30:00.000Z',
    customer: { id: 5, name: 'Cliente Uno' },
    asignados: [], operario: null, albaranes: [], gastos: [], notes: '',
    quote: null, quoteId: null, direccion: null, totalAceptado: null, totalCobrado: 0, invoices: [],
  };
}

async function ficha({ status = 'agendado', rol = 'admin' } = {}) {
  const banco = cargarDashboard(RAIZ);
  const escrituras = [];
  let lecturasDelTrabajo = 0;
  banco.ctx.apiRequest = async (u, opts) => {
    const url = String(u);
    if (opts && opts.method && opts.method !== 'GET') {
      escrituras.push({ url, method: opts.method, cuerpo: typeof opts.body === 'string' ? JSON.parse(opts.body) : opts.body });
      return trabajo('agendado');
    }
    if (/\/admin\/team/.test(url)) return [];
    if (/\/admin\/merchant/.test(url)) return { name: 'Negocio QA' };
    if (/\/admin\/partes/.test(url)) return { partes: [] };
    if (/gastos/.test(url)) return [];
    if (/^\/admin\/jobs\/86$/.test(url)) lecturasDelTrabajo++;
    return trabajo(status);
  };
  banco.ctx.appUserRole = rol;
  banco.ctx.showToast = () => {};
  // El modal de agendar es el de la lista (`jobAgendar.js`); aquí se dobla para ver QUÉ trabajo recibe y CON QUÉ guarda.
  const modales = [];
  const agendarOriginal = banco.ctx.abrirAgendarTrabajo;
  assert.equal(typeof agendarOriginal, 'function', 'SUELO: `abrirAgendarTrabajo` (jobAgendar.js) está cargado en el dashboard');
  banco.ctx.abrirAgendarTrabajo = (j, patch) => { modales.push({ j, patch }); };
  const enOverflow = [];
  const overflowOriginal = banco.ctx.overflowMenu;
  banco.ctx.overflowMenu = (els, o) => { enOverflow.push(...els); return overflowOriginal(els, o); };
  const r = await pintarVista(banco, 'renderJobDetailView', 86);
  assert.equal(r.error, null, `🔴 SUELO: la ficha no monta (${r.error && r.error.message})`);
  await esperar();
  const n = todos(r.contenedor);
  const h2 = n.find((x) => String(x.tagName || '').toUpperCase() === 'H2');
  assert.ok(h2 && /Cambio de grifo/.test(texto(h2)), '🔴 CIEGO: la cabecera no se ha pintado');
  const fuera = n.filter((x) => esBoton(x) && texto(x) === T && !enOverflow.includes(x));
  const boton = enOverflow.filter((x) => esBoton(x) && texto(x) === T)[0] || null;
  return { banco, r, enOverflow, escrituras, boton, fuera, modales, lecturas: () => lecturasDelTrabajo };
}

test('SCRUM-2010e · ② la ficha de un trabajo agendado ofrece «Reagendar» en el «⋯», y solo ella', async () => {
  const ag = await ficha({ status: 'agendado' });
  assert.ok(ag.boton, '🔴 la ficha de un trabajo agendado no ofrece «Reagendar» (c.23371)');
  assert.equal(ag.fuera.length, 0, 'no se pinta suelto, fuera del «⋯»');
  assert.equal(ag.banco.ctx.destinoAccionTrabajo('btnReagendar'), 'overflow', 'declarado en el registro, al «⋯» (como en la lista)');
  // CONTROL POSITIVO del instrumento: el «⋯» de esa misma ficha recoge otras acciones (no está vacío por ceguera).
  assert.ok(ag.enOverflow.length > 1, 'CIEGO: el «⋯» no recoge nada');
  assert.ok((await ficha({ status: 'agendado', rol: 'tecnico' })).boton, 'sin puerta de rol, como en el «⋯» de la lista');
  for (const s of ['pendiente_agendar', 'en_curso', 'terminado', 'cerrado']) {
    const f = await ficha({ status: s });
    assert.equal(f.boton, null, `con «${s}» no se ofrece «Reagendar»`);
    assert.equal(f.fuera.length, 0, `con «${s}» tampoco suelto`);
  }
});

test('SCRUM-2010e · ③ pulsar «Reagendar» abre el modal de la lista y guarda con PATCH {status:agendado, scheduledAt}', async () => {
  const f = await ficha();
  f.boton.click();
  await esperar();
  assert.equal(f.modales.length, 1, '🔴 pulsar «Reagendar» no abre el modal de agendar');
  assert.equal(f.modales[0].j.id, 86, 'el modal recibe ESTE trabajo');
  assert.equal(f.modales[0].j.status, 'agendado', 'con su estado: el modal se titula «Reagendar» y propone la fecha guardada');
  assert.equal(f.escrituras.length, 0, 'abrir el modal no escribe nada');
  // Lo que el modal hace al confirmar (jobAgendar.js): `patch({status:'agendado', scheduledAt}, '📅 Trabajo agendado')`.
  const antes = f.lecturas();
  await f.modales[0].patch({ status: 'agendado', scheduledAt: '2026-12-14T08:00:00.000Z' }, '📅 Trabajo agendado');
  await esperar();
  assert.deepEqual(f.escrituras, [{ url: '/admin/jobs/86', method: 'PATCH', cuerpo: { status: 'agendado', scheduledAt: '2026-12-14T08:00:00.000Z' } }]);
  assert.ok(f.lecturas() > antes, 'tras guardar, la ficha se relee (la cita nueva se ve)');
});
