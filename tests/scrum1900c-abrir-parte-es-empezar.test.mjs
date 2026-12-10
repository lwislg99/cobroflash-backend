// tests/scrum1900c-abrir-parte-es-empezar.test.mjs — SCRUM-1900c (front de la obra B, S2)
//
// Sin gate: monta la LISTA y la FICHA del Trabajo en el banco de vistas con la red doblada. Ni BD, ni
// red real, ni navegador (el navegador lo miden `guard:escalera-por-estado` y `guard:lista-trabajos-917`).
//
// La decisión (SCRUM-1900 c.23099, variante B): «abrir el primer parte ES empezar». El servidor pasa
// el trabajo a `en_curso` al crear su primer parte (SCRUM-1900b, S1), y el paso «▶ Empezar» — un PATCH
// de un clic que la FSM no deja deshacer (SCRUM-1909, absorbido aquí) — desaparece. Plan aprobado por
// el orquestador por delegación del fundador en SCRUM-1656 c.23114 (uso nº29) y peso en c.23119 (nº30).
//
// Lo que se fija aquí:
//   ① la puerta al parte se ofrece en los MISMOS tres estados en lista y ficha, con el MISMO rótulo
//     («Abrir parte», N1), y «Empezar» no aparece en ninguna de las dos;
//   ② A1 · ¿hay que avisar? Sólo un trabajo AGENDADO para OTRO día en la ZONA DEL NEGOCIO; sin
//     calendario no se sabe qué es hoy y se AVISA (falla cerrado). Fecha en la forma firmada
//     («5 de diciembre»);
//   ③ el aviso en la ficha: sale con el texto firmado y NO crea; «Cancelar» no crea nada y devuelve
//     el botón; «Abrir parte» crea UNO y lo abre;
//   ④ la MISMA puerta en la lista (una función para las dos): el mismo aviso, la misma decisión;
//   ⑤ lo que NO pregunta: el agendado de hoy crea directo; el borrador de hoy se abre sin aviso;
//   ⑥ sin el comercio no se sabe qué es hoy: no se crea nada (SCRUM-1694).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { cargarDashboard, pintarVista, todos, verTodosLosTrabajos } from './_banco-vistas.mjs';
import { datosDelCenso } from '../scripts/_datos-del-censo.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const reparto = require(path.join(RAIZ, 'public/dashboard/js/jobDocsReparto.js'));
const cal = require(path.join(RAIZ, 'public/dashboard/js/quoteCaducidad.js'));

const DIA = 86400000;
const AHORA = new Date();
const HOY = AHORA.toISOString();
const OTRO_DIA = new Date(AHORA.getTime() + 3 * DIA).toISOString();
const MERCHANT = { id: 1, name: 'Taller 1900c', timezone: 'UTC' };

const texto = (n) => String((n && n.textContent) || '').replace(/\s+/g, ' ').trim();
/** El texto PINTADO de un nodo y sus hijos (el banco guarda el de cada uno en `_texto`). */
const pintado = (n) => todos(n).map((x) => x._texto || '').join(' ').replace(/\s+/g, ' ').trim();
const esBoton = (n) => n.tagName && String(n.tagName).toUpperCase() === 'BUTTON';
const espera = () => new Promise((ok) => setTimeout(ok, 30));
const aviso = (raiz) => todos(raiz).find((n) => n.getAttribute && n.getAttribute('data-aviso-otro-dia') !== null && n.getAttribute('data-aviso-otro-dia') !== undefined);
const dentro = (caja, attr) => todos(caja).find((n) => n.getAttribute && n.getAttribute(attr) === '1');
const fraseDe = (scheduledAt) => `Este trabajo estaba agendado para el ${reparto.fechaDelAviso(scheduledAt, 'UTC')}. Si abres el parte ahora, el trabajo empieza hoy.`;

/** Una red doblada que anota las altas y deja elegir el comercio y los partes. */
function red({ job, partes = [], merchant = MERCHANT }) {
  const altas = [];
  const apiRequest = async (u, opts) => {
    const url = String(u);
    if (/\/admin\/team/.test(url)) return [];
    if (/\/admin\/merchant/.test(url)) return merchant;
    if (/\/admin\/partes/.test(url)) {
      if (opts && opts.method === 'POST') {
        altas.push(JSON.parse(opts.body));
        return { id: 99, estado: 'borrador', fecha: HOY, jobId: job.id };
      }
      return { partes: partes.map((p) => ({ ...p, jobId: job.id })) };
    }
    if (/gastos/.test(url)) return [];
    return job;
  };
  return { altas, apiRequest };
}

/** La FICHA de un Trabajo, con su puerta al parte. */
async function ficha({ status = 'agendado', scheduledAt = OTRO_DIA, partes = [], merchant = MERCHANT } = {}) {
  const job = {
    id: 42, status, scheduledAt, createdAt: '2026-11-01T09:00:00Z', titulo: 'Caldera 1900c',
    customer: { id: 5, name: 'Cliente 1900c', phone: null }, asignados: [], operario: null,
    albaranes: [], gastos: [], notes: null, quote: { currency: 'EUR', total: 300 }, direccion: null,
    invoices: [], remaining: null, tipoOperacion: 'OPERACIONES_SUELTAS',
  };
  const { altas, apiRequest } = red({ job, partes, merchant });
  const banco = cargarDashboard(RAIZ);
  banco.ctx.apiRequest = apiRequest;
  banco.ctx.appUserRole = 'admin';
  const r = await pintarVista(banco, 'renderJobDetailView');
  assert.equal(r.error, null, `🔴 SUELO: la ficha no monta en ${status} (${r.error && r.error.message})`);
  const navegado = [];
  const toasts = [];
  banco.ctx.renderAppView = (vista, o) => { navegado.push([vista, o]); };
  banco.ctx.showToast = (t) => { toasts.push(t); };
  const boton = todos(r.contenedor).find((n) => n.getAttribute && n.getAttribute('data-abrir-parte') === '1');
  return { r, boton, altas, navegado, toasts, raiz: r.contenedor };
}

/** La LISTA con un Trabajo por estado de `estados`; la red anota las altas. */
async function lista({ estados, scheduledAt = OTRO_DIA, partes = [] }) {
  const dc = datosDelCenso();
  dc.enVista('renderJobsView');
  const altas = [];
  const datos = (url, opts) => {
    const p = new URL(String(url), 'https://yaqu.app').pathname;
    const metodo = (opts && opts.method) || 'GET';
    if (p === '/admin/jobs') {
      const base = dc.datos('/admin/jobs')[0];
      return estados.map((status, i) => ({
        ...structuredClone(base), id: 301 + i, status, titulo: `L-${status}`, tituloPropio: `L-${status}`,
        scheduledAt: status === 'pendiente_agendar' ? null : scheduledAt,
      }));
    }
    if (p === '/admin/merchant') return MERCHANT;
    if (p === '/admin/partes' && metodo === 'GET') return { partes: partes.map((x) => ({ ...x, jobId: 301 })) };
    if (p === '/admin/partes' && metodo === 'POST') { altas.push(JSON.parse(opts.body)); return { id: 77 }; }
    return dc.datos(url, opts);
  };
  const banco = cargarDashboard(RAIZ, { datos });
  const navegado = [];
  banco.ctx.renderAppView = (vista, o) => { navegado.push([vista, o]); };
  const r = await pintarVista(banco, 'renderJobsView');
  assert.equal(r.error, null, `🔴 la lista revienta: ${r.error && r.error.message}`);
  // SCRUM-2009 · la lista abre en «Por hacer» (D1-A); este test mira también el TERMINADO.
  verTodosLosTrabajos(r.contenedor);
  const filas = todos(r.contenedor).filter((n) => n.tagName === 'TR' && /\bjobs-fila\b/.test(String(n.className || '')));
  assert.equal(filas.length, estados.length, `🔴 CIEGO: pedí ${estados.length} Trabajos y salen ${filas.length} filas`);
  const porEstado = Object.fromEntries(estados.map((e) => [e, filas.find((f) => pintado(f).includes(`L-${e}`))]));
  for (const e of estados) assert.ok(porEstado[e], `🔴 CIEGO: no encuentro la fila del Trabajo ${e}`);
  return { r, porEstado, altas, navegado, raiz: r.contenedor };
}

// ═══ ① LA MISMA PUERTA, EN LOS MISMOS ESTADOS, CON EL MISMO RÓTULO ════════════════════════════════

test('SCRUM-1900c ① · los estados con puerta al parte son exactamente los tres sin terminar', () => {
  assert.deepEqual([...reparto.ESTADOS_CON_PUERTA_AL_PARTE], ['pendiente_agendar', 'agendado', 'en_curso']);
});

test('SCRUM-1900c ① · la LISTA ofrece «Abrir parte» en los tres estados sin terminar, ninguno en el terminado, y ningún «Empezar»', async () => {
  const { porEstado } = await lista({ estados: ['pendiente_agendar', 'agendado', 'en_curso', 'terminado'] });
  for (const e of ['pendiente_agendar', 'agendado', 'en_curso']) {
    const b = todos(porEstado[e]).filter((n) => esBoton(n) && texto(n) === 'Abrir parte');
    assert.equal(b.length, 1, `🔴 la fila ${e} tiene ${b.length} «Abrir parte» (se pide uno)`);
  }
  assert.equal(todos(porEstado.terminado).filter((n) => esBoton(n) && texto(n) === 'Abrir parte').length, 0,
    '🔴 la fila terminada ofrece «Abrir parte» como paso');
  for (const [e, tr] of Object.entries(porEstado)) {
    const empezar = todos(tr).filter((n) => esBoton(n) && /Empezar/.test(texto(n)));
    assert.equal(empezar.length, 0, `🔴 la fila ${e} vuelve a ofrecer «▶ Empezar»`);
  }
});

test('SCRUM-1900c ① · la FICHA ofrece «Abrir parte» relleno en los tres estados, con el MISMO rótulo que la lista, y ningún «Empezar»', async () => {
  for (const status of ['pendiente_agendar', 'agendado', 'en_curso']) {
    const f = await ficha({ status, scheduledAt: status === 'pendiente_agendar' ? null : OTRO_DIA });
    assert.ok(f.boton, `🔴 la ficha en ${status} no tiene puerta al parte`);
    assert.equal(texto(f.boton), 'Abrir parte', `🔴 la ficha en ${status} dice «${texto(f.boton)}», la lista «Abrir parte»`);
    assert.ok(/\bbtn-primary\b/.test(String(f.boton.className)), `🔴 en ${status} la puerta de la ficha no es la rellena: «${f.boton.className}» (c.23119)`);
    const empezar = todos(f.raiz).filter((n) => esBoton(n) && /Empezar/.test(texto(n)));
    assert.equal(empezar.length, 0, `🔴 la ficha en ${status} vuelve a ofrecer «▶ Empezar»`);
  }
});

// ═══ ② A1 · ¿HAY QUE AVISAR? ══════════════════════════════════════════════════════════════════════

test('SCRUM-1900c ② · sólo se avisa un AGENDADO de OTRO día; el de hoy, el sin fecha y los otros estados, no', () => {
  const m = { timezone: 'Europe/Madrid' };
  const ahora = new Date('2026-12-05T18:00:00Z');
  const pide = (job) => reparto.pideAvisoDeOtroDia(job, m, ahora, cal);
  assert.equal(pide({ status: 'agendado', scheduledAt: '2026-12-08T09:00:00Z' }), true, '🔴 un agendado para otro día no avisa');
  assert.equal(pide({ status: 'agendado', scheduledAt: '2026-12-01T09:00:00Z' }), true, '🔴 un agendado para un día PASADO no avisa');
  assert.equal(pide({ status: 'agendado', scheduledAt: '2026-12-05T09:00:00Z' }), false, '🔴 un agendado para HOY avisa');
  assert.equal(pide({ status: 'agendado', scheduledAt: null }), false, '🔴 un agendado sin fecha avisa de una fecha que no hay');
  assert.equal(pide({ status: 'pendiente_agendar', scheduledAt: null }), false, '🔴 un trabajo sin agendar avisa');
  assert.equal(pide({ status: 'en_curso', scheduledAt: '2026-12-08T09:00:00Z' }), false, '🔴 un trabajo YA empezado avisa de empezar');
});

test('SCRUM-1900c ② · «hoy» es el de la ZONA DEL NEGOCIO, no el de UTC', () => {
  // 4-dic 22:30 UTC = 4-dic 23:30 en Madrid; 4-dic 23:30 UTC = 5-dic 00:30 en Madrid. Mismo día en
  // UTC, distinto en Madrid: tiene que avisar. Y en un negocio en UTC, no.
  const ahora = new Date('2026-12-04T22:30:00Z');
  const job = { status: 'agendado', scheduledAt: '2026-12-04T23:30:00Z' };
  assert.equal(reparto.pideAvisoDeOtroDia(job, { timezone: 'Europe/Madrid' }, ahora, cal), true, '🔴 cuenta el día en UTC y no en la zona del negocio');
  assert.equal(reparto.pideAvisoDeOtroDia(job, { timezone: 'UTC' }, ahora, cal), false, '🔴 CONTROL: en UTC es el mismo día y avisa igual');
});

test('SCRUM-1900c ② · sin calendario no se sabe qué es hoy, y se AVISA (falla cerrado)', () => {
  const job = { status: 'agendado', scheduledAt: '2026-12-05T09:00:00Z' };
  assert.equal(reparto.pideAvisoDeOtroDia(job, MERCHANT, new Date('2026-12-05T10:00:00Z'), null), true, '🔴 sin `cal` decide que es hoy y empieza sin preguntar');
  assert.equal(reparto.pideAvisoDeOtroDia(job, MERCHANT, new Date('2026-12-05T10:00:00Z'), {}), true, '🔴 con un `cal` sin funciones decide que es hoy');
});

test('SCRUM-1900c ② · la fecha del aviso va en la forma firmada, «5 de diciembre», en la zona del negocio', () => {
  assert.equal(reparto.fechaDelAviso('2026-12-05T10:00:00Z', 'Europe/Madrid'), '5 de diciembre');
  assert.equal(reparto.fechaDelAviso('2026-12-05T23:30:00Z', 'Europe/Madrid'), '6 de diciembre', '🔴 la fecha no se cuenta en la zona del negocio');
  assert.equal(reparto.fechaDelAviso(null, 'Europe/Madrid'), '', '🔴 sin fecha se inventa una');
});

// ═══ ③ EL AVISO EN LA FICHA ═══════════════════════════════════════════════════════════════════════

test('SCRUM-1900c ③ · ficha · agendado de OTRO día: sale el aviso con el texto firmado y NO crea nada', async () => {
  const f = await ficha();
  f.boton.click();
  await espera();
  const caja = aviso(f.raiz);
  assert.ok(caja, '🔴 pulsar «Abrir parte» en un agendado de otro día no avisa');
  assert.equal(texto(todos(caja).find((n) => n.tagName === 'P')), fraseDe(OTRO_DIA), '🔴 el aviso no dice el texto firmado A1 (SCRUM-1656 c.23114)');
  assert.equal(texto(dentro(caja, 'data-aviso-otro-dia-abrir')), 'Abrir parte');
  assert.equal(texto(dentro(caja, 'data-aviso-otro-dia-cancelar')), 'Cancelar');
  assert.ok(/\balert\b/.test(String(caja.className)) && /\binfo\b/.test(String(caja.className)), `🔴 el aviso no es la confirmación en página (.alert.info): «${caja.className}»`);
  assert.deepEqual(f.altas, [], '🔴 creó el parte (y con él empezó el trabajo) antes de que se respondiera el aviso');
  assert.deepEqual(f.navegado, [], '🔴 navegó antes de que se respondiera el aviso');
  assert.equal(f.boton.hidden, true, '🔴 el botón sigue a la vista mientras se decide: un segundo clic abriría otra caja');
});

test('SCRUM-1900c ③ · ficha · «Cancelar» no crea, no navega, cierra el aviso y devuelve el botón', async () => {
  const f = await ficha();
  f.boton.click();
  await espera();
  assert.ok(aviso(f.raiz), '🔴 no salió el aviso que responder');
  dentro(aviso(f.raiz), 'data-aviso-otro-dia-cancelar').click();
  await espera();
  assert.deepEqual(f.altas, [], '🔴 «Cancelar» creó el parte: el trabajo habría empezado igual');
  assert.deepEqual(f.navegado, [], '🔴 «Cancelar» navegó');
  assert.equal(aviso(f.raiz), undefined, '🔴 el aviso sigue abierto tras «Cancelar»');
  assert.equal(f.boton.hidden, false, '🔴 tras «Cancelar» la puerta al parte no vuelve');
  assert.equal(f.boton.disabled, false, '🔴 tras «Cancelar» la puerta al parte se queda deshabilitada');
});

test('SCRUM-1900c ③ · ficha · «Abrir parte» del aviso crea UN parte de este trabajo y lo abre', async () => {
  const f = await ficha();
  f.boton.click();
  await espera();
  assert.ok(aviso(f.raiz), '🔴 no salió el aviso que responder');
  dentro(aviso(f.raiz), 'data-aviso-otro-dia-abrir').click();
  await espera();
  assert.deepEqual(f.altas, [{ jobId: 42 }], `🔴 se esperaba UN alta del trabajo 42: ${JSON.stringify(f.altas)}`);
  assert.deepEqual(JSON.parse(JSON.stringify(f.navegado)), [['parte-detail', { parteId: 99 }]]);
  assert.equal(aviso(f.raiz), undefined, '🔴 el aviso sigue abierto tras aceptarlo');
});

// ═══ ④ LA MISMA PUERTA EN LA LISTA ════════════════════════════════════════════════════════════════

test('SCRUM-1900c ④ · lista · el agendado de OTRO día avisa con la MISMA frase que la ficha, y sin crear', async () => {
  const l = await lista({ estados: ['agendado'] });
  const b = todos(l.porEstado.agendado).find((n) => esBoton(n) && texto(n) === 'Abrir parte');
  assert.ok(b, '🔴 la fila agendada no tiene «Abrir parte»');
  b.click();
  await espera();
  const caja = aviso(l.raiz);
  assert.ok(caja, '🔴 la lista no avisa: las dos puertas deciden distinto');
  assert.equal(texto(todos(caja).find((n) => n.tagName === 'P')), fraseDe(OTRO_DIA), '🔴 la lista avisa con otra frase');
  assert.deepEqual(l.altas, [], '🔴 la lista creó el parte antes de responder el aviso');
  dentro(caja, 'data-aviso-otro-dia-abrir').click();
  await espera();
  assert.deepEqual(l.altas, [{ jobId: 301 }], `🔴 aceptar en la lista no creó UN parte: ${JSON.stringify(l.altas)}`);
  assert.deepEqual(l.navegado.filter(([v]) => v === 'parte-detail').length, 1, '🔴 aceptar en la lista no abrió el parte');
});

// ═══ ⑤ LO QUE NO PREGUNTA ═════════════════════════════════════════════════════════════════════════

test('SCRUM-1900c ⑤ · ficha · agendado para HOY: crea directo, sin aviso', async () => {
  const f = await ficha({ scheduledAt: HOY });
  f.boton.click();
  await espera();
  assert.equal(aviso(f.raiz), undefined, '🔴 avisa de «otro día» en un trabajo agendado para hoy');
  assert.deepEqual(f.altas, [{ jobId: 42 }]);
});

test('SCRUM-1900c ⑤ · ficha · con un BORRADOR de hoy se abre ése, sin aviso y sin crear (aunque estuviera agendado otro día)', async () => {
  const f = await ficha({ partes: [{ id: 12, estado: 'borrador', fecha: HOY }] });
  f.boton.click();
  await espera();
  assert.equal(aviso(f.raiz), undefined, '🔴 avisa de empezar un trabajo que ya tiene el parte de hoy abierto');
  assert.deepEqual(f.altas, [], '🔴 creó otro parte habiendo un borrador de hoy');
  assert.deepEqual(JSON.parse(JSON.stringify(f.navegado)), [['parte-detail', { parteId: 12 }]]);
});

// ═══ ⑥ SIN COMERCIO NO SE DECIDE ══════════════════════════════════════════════════════════════════

test('SCRUM-1900c ⑥ · ficha · sin el comercio (no se sabe qué es hoy) no se crea nada y se dice', async () => {
  const f = await ficha({ scheduledAt: HOY, merchant: null });
  f.boton.click();
  await espera();
  assert.deepEqual(f.altas, [], '🔴 creó un parte sin saber en qué zona es «hoy»');
  assert.deepEqual(f.navegado, [], '🔴 navegó sin comercio');
  assert.equal(f.toasts.length, 1, `🔴 el fallo no se dice: ${JSON.stringify(f.toasts)}`);
});

// Las mutaciones que tumban los casos de arriba (SCRUM-745: las ejecuta `scripts/meta-guard-mutaciones.mjs`).
// Medidas una a una en rojo (registro en docs/master/SCRUM-1900.md).
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // La puerta vuelve a ser sólo del EN CURSO: la lista deja sin paso al sin agendar y al agendado.
    fichero: 'public/dashboard/js/jobDocsReparto.js',
    de: "Object.freeze(['pendiente_agendar', 'agendado', 'en_curso'])",
    a: "Object.freeze(['en_curso'])",
    cae: 'SCRUM-1900c ① · la LISTA ofrece «Abrir parte» en los tres estados sin terminar, ninguno en el terminado, y ningún «Empezar»',
  },
  {
    // A1 nunca sale: abrir el parte de un agendado de otro día lo empieza hoy sin decirlo.
    fichero: 'public/dashboard/js/jobDocsReparto.js',
    de: '  return cal.diaNaturalEn(job.scheduledAt, zona) !== cal.diaNaturalEn(',
    a: '  return false && cal.diaNaturalEn(job.scheduledAt, zona) !== cal.diaNaturalEn(',
    cae: 'SCRUM-1900c ③ · ficha · agendado de OTRO día: sale el aviso con el texto firmado y NO crea nada',
  },
  {
    // Sin calendario decide que es hoy: falla ABIERTO.
    fichero: 'public/dashboard/js/jobDocsReparto.js',
    de: "typeof cal.diaNaturalEn !== 'function') return true;",
    a: "typeof cal.diaNaturalEn !== 'function') return false;",
    cae: 'SCRUM-1900c ② · sin calendario no se sabe qué es hoy, y se AVISA (falla cerrado)',
  },
  {
    // El «hoy» del aviso deja de ser el del negocio.
    fichero: 'public/dashboard/js/jobDocsReparto.js',
    de: '  const zona = cal.zonaDelMerchant(merchant);\n  return cal.diaNaturalEn(',
    a: "  const zona = 'UTC';\n  return cal.diaNaturalEn(",
    cae: 'SCRUM-1900c ② · «hoy» es el de la ZONA DEL NEGOCIO, no el de UTC',
  },
  {
    // «Cancelar» acepta: el trabajo empieza igual.
    fichero: 'public/dashboard/js/jobDocsReparto.js',
    de: "    cancelar.addEventListener('click', () => acabar(false));",
    a: "    cancelar.addEventListener('click', () => acabar(true));",
    cae: 'SCRUM-1900c ③ · ficha · «Cancelar» no crea, no navega, cierra el aviso y devuelve el botón',
  },
  {
    // El borrador de hoy deja de abrirse: se pregunta y se crea otro.
    fichero: 'public/dashboard/js/jobDocsReparto.js',
    de: '    if (deHoy) { abrirElParte(deHoy); return; }',
    a: '',
    cae: 'SCRUM-1900c ⑤ · ficha · con un BORRADOR de hoy se abre ése, sin aviso y sin crear (aunque estuviera agendado otro día)',
  },
  {
    // La fecha sale «05 de diciembre», que no es la forma firmada.
    fichero: 'public/dashboard/js/jobDocsReparto.js',
    de: "{ day: 'numeric', month: 'long', timeZone: zona || undefined }",
    a: "{ day: '2-digit', month: 'long', timeZone: zona || undefined }",
    cae: 'SCRUM-1900c ② · la fecha del aviso va en la forma firmada, «5 de diciembre», en la zona del negocio',
  },
  {
    // Sin comercio se decide igual, con la zona por defecto.
    fichero: 'public/dashboard/js/jobDocsReparto.js',
    de: "    if (!merchant || typeof merchant !== 'object') throw new Error('merchant_sin_zona');",
    a: '',
    cae: 'SCRUM-1900c ⑥ · ficha · sin el comercio (no se sabe qué es hoy) no se crea nada y se dice',
  },
];
