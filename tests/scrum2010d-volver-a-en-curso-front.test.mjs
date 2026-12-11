// tests/scrum2010d-volver-a-en-curso-front.test.mjs — SCRUM-2010 B2, la PANTALLA (S4)
//
// El servidor ya deja `terminado → en_curso` (#3639; contrato en docs/master/SCRUM-2010.md, sección «CONTRATO»
// de B2). Aquí se mide la ficha del trabajo:
//   ① «Volver a en curso» está en el «⋯» y SOLO con `status === 'terminado'` (nunca en cerrado, en curso ni
//     por hacer). Al «⋯» por el registro de acciones (`jobActionsRegistry.js`): deshace un paso, no es el del
//     día a día.
//   ② Pulsarlo manda `PATCH /admin/jobs/:id {status:'en_curso'}`, una vez, y relee la ficha.
//   ③ Un 409 `invalid_transition` se enseña COMO LOS DEMÁS fallos de la ficha (`mensajeDeFallo` en la caja de
//     estado): 0 textos nuevos.
// Texto: «Volver a en curso», firmado por el fundador (go-2010-reabrir, eventos.log 2026-12-11T07:16:35.528Z;
// transcrito en SCRUM-2010 c.23383).
//
// Se mide el DOM RENDERIZADO: `renderJobDetailView` con el dashboard entero (banco de vistas) y la API doblada
// en la frontera (`apiRequest`).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Lo que este test tiene que tumbar (SCRUM-1387). */
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/jobDetailView.js',
    de: "if (job.status === 'terminado') { // SCRUM-2010 B2 · solo terminado (nunca cerrado)",
    a: "if (job.status === 'terminado' || job.status === 'cerrado') { // SCRUM-2010 B2 · solo terminado (nunca cerrado)",
    cae: 'SCRUM-2010d · ① «Volver a en curso» está en el «⋯» SOLO con el trabajo terminado' },
  { fichero: 'public/dashboard/js/jobActionsRegistry.js',
    de: "{ id: 'btnVolverAEnCurso', destino: 'overflow' },",
    a: "{ id: 'btnVolverAEnCurso', destino: 'secundaria' },",
    cae: 'SCRUM-2010d · ① «Volver a en curso» está en el «⋯» SOLO con el trabajo terminado' },
  { fichero: 'public/dashboard/js/jobDetailView.js',
    de: "volverAEnCursoBtn.addEventListener('click', () => patchTrabajo({ status: 'en_curso' }));",
    a: "volverAEnCursoBtn.addEventListener('click', () => patchTrabajo({ status: 'terminado' }));",
    cae: 'SCRUM-2010d · ② pulsarlo manda PATCH {status:en_curso} una vez y relee la ficha' },
];

const T = 'Volver a en curso';
const texto = (n) => String((n && n.textContent) || '').trim();
const esBoton = (x) => String(x.tagName || '').toUpperCase() === 'BUTTON';
const esperar = async (veces = 12) => { for (let i = 0; i < veces; i++) await new Promise((r) => setTimeout(r, 0)); };

function trabajo(status) {
  return {
    id: 79, status, createdAt: '2026-12-10T10:00:00.000Z', titulo: 'Cambio de grifo',
    customer: { id: 5, name: 'Cliente Uno' },
    asignados: [], operario: null, albaranes: [], gastos: [], notes: '',
    quote: null, quoteId: null, direccion: null, totalAceptado: null, totalCobrado: 0, invoices: [],
  };
}

/** `alPatch`: qué contesta el PATCH de estado ('ok' o una función que lanza). */
async function ficha({ status = 'terminado', rol = 'admin', alPatch = 'ok' } = {}) {
  const banco = cargarDashboard(RAIZ);
  const escrituras = [];
  let lecturasDelTrabajo = 0;
  banco.ctx.apiRequest = async (u, opts) => {
    const url = String(u);
    if (opts && opts.method && opts.method !== 'GET') {
      escrituras.push({ url, method: opts.method, cuerpo: typeof opts.body === 'string' ? JSON.parse(opts.body) : opts.body });
      if (typeof alPatch === 'function') return alPatch();
      return trabajo('en_curso');
    }
    if (/\/admin\/team/.test(url)) return [];
    if (/\/admin\/merchant/.test(url)) return { name: 'Negocio QA' };
    if (/\/admin\/partes/.test(url)) return { partes: [] };
    if (/gastos/.test(url)) return [];
    if (/^\/admin\/jobs\/79$/.test(url)) lecturasDelTrabajo++;
    return trabajo(status);
  };
  banco.ctx.appUserRole = rol;
  banco.ctx.showToast = () => {};
  const enOverflow = [];
  const overflowOriginal = banco.ctx.overflowMenu;
  banco.ctx.overflowMenu = (els, o) => { enOverflow.push(...els); return overflowOriginal(els, o); };
  const r = await pintarVista(banco, 'renderJobDetailView', 79);
  assert.equal(r.error, null, `🔴 SUELO: la ficha no monta (${r.error && r.error.message})`);
  await esperar();
  const n = todos(r.contenedor);
  const h2 = n.find((x) => String(x.tagName || '').toUpperCase() === 'H2');
  assert.ok(h2 && /Cambio de grifo/.test(texto(h2)), '🔴 CIEGO: la cabecera no se ha pintado');
  const fuera = n.filter((x) => esBoton(x) && texto(x) === T && !enOverflow.includes(x));
  const boton = enOverflow.filter((x) => esBoton(x) && texto(x) === T)[0] || null;
  return { banco, r, enOverflow, escrituras, boton, fuera, lecturas: () => lecturasDelTrabajo };
}

test('SCRUM-2010d · ① «Volver a en curso» está en el «⋯» SOLO con el trabajo terminado', async () => {
  const term = await ficha({ status: 'terminado' });
  assert.ok(term.boton, '🔴 un trabajo terminado no ofrece «Volver a en curso» en el «⋯»');
  assert.equal(term.fuera.length, 0, 'no se pinta suelto, fuera del «⋯»');
  assert.equal(term.banco.ctx.destinoAccionTrabajo('btnVolverAEnCurso'), 'overflow', 'declarado en el registro, al «⋯»');
  // CONTROL POSITIVO del instrumento: el «⋯» de esa misma ficha recoge otras acciones (no está vacío por ceguera).
  assert.ok(term.enOverflow.length > 1, 'CIEGO: el «⋯» no recoge nada');
  assert.ok((await ficha({ status: 'terminado', rol: 'tecnico' })).boton, 'quien puede marcar terminado puede deshacerlo (contrato: sin puerta de rol)');
  for (const s of ['cerrado', 'en_curso', 'pendiente_agendar', 'agendado']) {
    const f = await ficha({ status: s });
    assert.equal(f.boton, null, `con «${s}» no se ofrece`);
    assert.equal(f.fuera.length, 0, `con «${s}» tampoco suelto`);
  }
});

test('SCRUM-2010d · ② pulsarlo manda PATCH {status:en_curso} una vez y relee la ficha', async () => {
  const f = await ficha();
  const antes = f.lecturas();
  f.boton.click();
  await esperar();
  assert.deepEqual(f.escrituras, [{ url: '/admin/jobs/79', method: 'PATCH', cuerpo: { status: 'en_curso' } }]);
  assert.ok(f.lecturas() > antes, 'tras el 200 la ficha se relee (la escalera vuelve a la de en curso)');
});

test('SCRUM-2010d · ③ un 409 invalid_transition se enseña como los demás fallos de la ficha', async () => {
  const f = await ficha({
    alPatch: () => {
      const cuerpo = { error: 'invalid_transition', from: 'cerrado', to: 'en_curso' };
      const e = new Error('API 409: invalid_transition'); e.status = 409; e.code = cuerpo.error; e.data = cuerpo;
      throw e;
    },
  });
  f.boton.click();
  await esperar();
  const caja = todos(f.r.contenedor).find((x) => String(x.className || '').split(/\s+/).includes('alert') && texto(x).startsWith('No se pudo completar la acción'));
  assert.ok(caja, '🔴 el 409 no se enseña en la caja de estado de la ficha');
  assert.equal(texto(caja), f.banco.ctx.mensajeDeFallo('No se pudo completar la acción', { status: 409, code: 'invalid_transition', data: { error: 'invalid_transition', from: 'cerrado', to: 'en_curso' } }),
    'el mismo texto que cualquier otro fallo de la ficha (`mensajeDeFallo`), ninguno nuevo');
});
