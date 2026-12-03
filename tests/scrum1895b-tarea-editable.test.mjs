// tests/scrum1895b-tarea-editable.test.mjs — SCRUM-1895 (Hotfix del piloto, SCRUM-1893) · FRONT (S2)
//
// «QUÉ HAY QUE HACER» SE ESCRIBE DESDE LA FICHA DEL TRABAJO.
//
// Medido por S4 (2-dic-2026): `Job.queHayQueHacer` solo se escribía en el alta manual «Trabajo nuevo».
// El trabajo que nace de un PRESUPUESTO ACEPTADO (`ensureJobForQuote`) nace con la tarea en null y no
// había dónde escribirla: la ficha la pintaba de solo lectura y solo si había texto. El backend ya
// aceptaba el campo (PATCH /admin/jobs/:id, tope 2000, vacío → null; scrum1662-que-hay-que-hacer).
//
// Espec (S4, aprobada por el orquestador) y textos FIRMADOS (SCRUM-1656, uso nº24):
//   · el jefe (admin; lista blanca, SCRUM-147) ve la línea SIEMPRE, abierta, con un textarea (aria-labelledby
//     `job-plega-rotulo-tarea`, maxlength 2000) y debajo la ayuda «Lo ve el operario asignado.»;
//   · guarda en blur SOLO si cambió: PATCH {queHayQueHacer} → refresh(); si falla, vuelve al valor
//     anterior y dice «No se pudo guardar «Qué hay que hacer».»;
//   · el técnico —y un rol desconocido—, como hoy: solo lectura y solo si hay texto.
//
// Se EJECUTA la ficha real en el banco del panel, con la red doblada, y se CUENTAN los PATCH.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const AYUDA = 'Lo ve el operario asignado.';
const ERROR = 'No se pudo guardar «Qué hay que hacer».';
const respirar = async () => { for (let i = 0; i < 30; i++) await new Promise((r) => setImmediate(r)); };

async function ficha(rol, { tarea = null, patch = () => ({ ok: true }) } = {}) {
  const job = {
    id: 42, status: 'en_curso', createdAt: '2026-09-01T09:00:00Z', titulo: 'Reparación caldera',
    customer: { id: 5, name: 'Cliente 1895' }, asignados: [], operario: null, albaranes: [], gastos: [],
    notes: null, quote: { currency: 'EUR', total: 500 }, direccion: null, invoices: [],
    queHayQueHacer: tarea, totalAceptado: 500, totalCobrado: 0, estadoCobro: null,
  };
  const patches = [];
  const lecturas = []; // cada GET del trabajo: tras guardar, la ficha se recarga (refresh)
  const banco = cargarDashboard(RAIZ);
  banco.ctx.apiRequest = async (u, o = {}) => {
    const url = String(u);
    if (String(o.method || 'GET').toUpperCase() === 'PATCH') {
      const cuerpo = typeof o.body === 'string' ? JSON.parse(o.body) : o.body;
      patches.push({ url, cuerpo });
      return patch(cuerpo);
    }
    if (/\/admin\/team/.test(url)) return [];
    if (/\/admin\/merchant/.test(url)) return { name: 'Taller' };
    if (/\/admin\/partes/.test(url)) return { partes: [] };
    if (/gastos/.test(url)) return [];
    if (/\/admin\/jobs\/[^/?]+$/.test(url)) lecturas.push(url);
    return job;
  };
  banco.ctx.appUserRole = rol;
  const r = await pintarVista(banco, 'renderJobDetailView');
  assert.equal(r.error, null, `🔴 SUELO: la ficha no monta con rol ${rol} (${r.error && r.error.message})`);
  const n = todos(r.contenedor);
  const lineas = n.map((x) => (x.getAttribute && x.getAttribute('data-linea')) || null).filter(Boolean);
  assert.ok(lineas.includes('gastos'), `🔴 CIEGO: con rol ${rol} no se pintó «El trabajo» (${JSON.stringify(lineas)})`);
  const lineaTarea = n.find((x) => x.getAttribute && x.getAttribute('data-linea') === 'tarea') || null;
  const campo = lineaTarea ? todos(lineaTarea).find((x) => x.tagName === 'TEXTAREA') || null : null;
  const textareasConTarea = n.filter((x) => x.tagName === 'TEXTAREA' && x.getAttribute('aria-labelledby') === 'job-plega-rotulo-tarea');
  const textos = n.map((x) => String(x.textContent || ''));
  return { banco, r, lineaTarea, campo, textareasConTarea, patches, lecturas, textos, contenedor: r.contenedor };
}

test('SCRUM-1895 · 🔴 el jefe, en un trabajo SIN tarea, tiene la línea abierta con su campo y la ayuda', async () => {
  const f = await ficha('admin');
  assert.ok(f.lineaTarea, '🔴 sin tarea, el jefe no tiene línea «Qué hay que hacer»: no hay dónde escribirla');
  assert.ok(f.campo, '🔴 la línea del jefe no lleva un campo donde escribir');
  assert.equal(f.campo.getAttribute('aria-labelledby'), 'job-plega-rotulo-tarea', '🔴 el campo no se nombra con el rótulo de su línea');
  assert.equal(Number(f.campo.maxLength), 2000, '🔴 el campo no lleva el tope del servidor (2000)');
  assert.equal(f.campo.value, '', '🔴 sin tarea el campo no nace vacío');
  assert.equal(f.lineaTarea.open, true, '🔴 la línea de la tarea nace cerrada para el jefe');
  const ayuda = todos(f.lineaTarea).find((x) => String(x.className || '').split(/\s+/).includes('detail-plega-ayuda'));
  assert.ok(ayuda && String(ayuda.textContent).trim() === AYUDA, `🔴 falta la ayuda firmada «${AYUDA}» bajo el campo`);
});

test('SCRUM-1895 · el jefe, en un trabajo CON tarea, la ve dentro del campo', async () => {
  const f = await ficha('admin', { tarea: 'Cambiar el termostato' });
  assert.ok(f.campo, '🔴 con tarea, el jefe no tiene campo');
  assert.equal(f.campo.value, 'Cambiar el termostato', '🔴 el campo no trae la tarea guardada');
});

test('SCRUM-1895 · 🔴 blur con cambio → UN PATCH con queHayQueHacer y se recarga', async () => {
  const f = await ficha('admin');
  const antes = f.lecturas.length;
  assert.ok(antes >= 1, 'CIEGO: la ficha no leyó el trabajo por la red doblada');
  f.campo.value = 'Revisar la caldera y purgar radiadores';
  f.campo.disparar('blur');
  await respirar();
  assert.equal(f.patches.length, 1, `🔴 se mandaron ${f.patches.length} PATCH al cambiar la tarea`);
  assert.ok(/\/admin\/jobs\/42$/.test(f.patches[0].url), `🔴 el PATCH va a otra ruta: ${f.patches[0].url}`);
  // El cuerpo nace en el reino del banco (vm): se compara por su JSON, que es lo que viaja.
  assert.deepEqual(JSON.parse(JSON.stringify(f.patches[0].cuerpo)), { queHayQueHacer: 'Revisar la caldera y purgar radiadores' }, '🔴 el cuerpo del PATCH no es la tarea');
  assert.ok(f.lecturas.length > antes, '🔴 tras guardar, la ficha no se recarga desde el servidor');
});

test('SCRUM-1895 · 🔴 blur SIN cambio → 0 PATCH (abrir y salir no escribe)', async () => {
  const f = await ficha('admin', { tarea: 'Cambiar el termostato' });
  f.campo.disparar('blur');
  f.campo.value = '  Cambiar el termostato  '; // el servidor recorta: esto no es un cambio
  f.campo.disparar('blur');
  await respirar();
  assert.equal(f.patches.length, 0, `🔴 sin cambio se mandaron ${f.patches.length} PATCH`);
});

test('SCRUM-1895 · 🔴 si el guardado falla: vuelve el valor anterior y sale el error firmado', async () => {
  const f = await ficha('admin', { tarea: 'Cambiar el termostato', patch: () => { throw new Error('500 interno'); } });
  f.campo.value = 'Otra cosa';
  f.campo.disparar('blur');
  await respirar();
  assert.equal(f.patches.length, 1, 'SUELO: no llegó a pedir');
  assert.equal(f.campo.value, 'Cambiar el termostato', '🔴 tras el fallo el campo enseña lo que NO se guardó');
  const textos = todos(f.contenedor).map((x) => String(x.textContent || ''));
  assert.ok(textos.some((t) => t.includes(ERROR)), `🔴 el fallo no dice «${ERROR}»`);
  assert.ok(!textos.some((t) => /500 interno/.test(t)), '🔴 se enseña el error interno');
});

test('SCRUM-1895 · control: el técnico NO tiene ningún campo de la tarea (solo lectura, como hoy)', async () => {
  const con = await ficha('tecnico', { tarea: 'Cambiar el termostato' });
  assert.ok(con.lineaTarea, '🔴 CIEGO: el técnico no ve su tarea; el control no mide nada');
  assert.equal(con.textareasConTarea.length, 0, '🔴 el técnico tiene un campo para escribir la tarea');
  const sin = await ficha('tecnico');
  assert.equal(sin.lineaTarea, null, '🔴 al técnico sin tarea se le pinta una línea vacía');
  assert.equal(sin.textareasConTarea.length, 0);
});

test('SCRUM-1895 · control: un rol DESCONOCIDO cae del lado del que lee (lista blanca, SCRUM-147): ningún campo', async () => {
  const con = await ficha('oficina', { tarea: 'Cambiar el termostato' });
  assert.ok(con.lineaTarea, '🔴 CIEGO: con tarea, el rol desconocido no ve la línea; el control no mide nada');
  assert.equal(con.textareasConTarea.length, 0, '🔴 un rol desconocido tiene el campo para escribir la tarea');
  const sin = await ficha('oficina');
  assert.equal(sin.lineaTarea, null, '🔴 a un rol desconocido sin tarea se le pinta una línea vacía');
});

// Catálogo del meta-guard (SCRUM-1387): cada pieza, quitada, tumba el caso que nombra `cae`.
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'public/dashboard/js/jobDetailView.js',
    de: 'const lineaTarea = (tarea || editaTarea)',
    a: 'const lineaTarea = (tarea)',
    cae: 'SCRUM-1895 · 🔴 el jefe, en un trabajo SIN tarea, tiene la línea abierta con su campo y la ayuda',
  },
  {
    // El editor vuelve a «quien no sea técnico»: un rol desconocido escribe.
    fichero: 'public/dashboard/js/jobDetailView.js',
    de: "  const editaTarea = window.appUserRole === 'admin';\n",
    a: "  const editaTarea = !isTecnico;\n",
    cae: 'SCRUM-1895 · control: un rol DESCONOCIDO cae del lado del que lee (lista blanca, SCRUM-147): ningún campo',
  },
  {
    fichero: 'public/dashboard/js/jobDetailView.js',
    de: "      if (campoTarea.value.trim() === tarea) return; // nada que guardar\n",
    a: '',
    cae: 'SCRUM-1895 · 🔴 blur SIN cambio → 0 PATCH (abrir y salir no escribe)',
  },
  {
    fichero: 'public/dashboard/js/jobDetailView.js',
    de: '        campoTarea.value = tarea; // se deshace lo tecleado',
    a: '',
    cae: 'SCRUM-1895 · 🔴 si el guardado falla: vuelve el valor anterior y sale el error firmado',
  },
];
