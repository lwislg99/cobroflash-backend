// SCRUM-1762bq · LA HOJA DE ALTA DEL ALBARÁN MANDA TODO LO QUE PINTA, POR SUS DOS BOTONES, y no manda a firmar unas líneas del parte que el
// profesional no ha visto. El lugar y la fecha de entrega se escribían y se perdían sin avisar.
//
// La red está simulada. La fila guardada y el PDF, medidos en un navegador con el servidor de verdad: docs/master/SCRUM-1762.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { telefonoDePrueba } from '../scripts/_telefonos-prueba.mjs';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/jobDetailView.js', de: '...(lugarEl ? { lugarEntrega: lugarEl.value } : {}),', a: '', cae: 'SCRUM-1762bq ① · «Crear albarán» manda todos los campos que pinta la hoja' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: '...(fEntregaEl ? { fechaEntrega: fEntregaEl.value } : {}),', a: '', cae: 'SCRUM-1762bq ② · «Entregar y enviar a firmar» manda todos los campos que pinta la hoja' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: 'await onGuardar(leerDatosDeCreacion());', a: 'await onGuardar({ lineas: out, notas: notas.value, modoValoracion: modo, ocultarPreciosEnDocumento: ocultarPrecios });', cae: 'SCRUM-1762bq ① · «Crear albarán» manda todos los campos que pinta la hoja' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: 'if (lineasDelParte && !leerLineasDelFormulario().length) { save.click(); return; }', a: '', cae: 'SCRUM-1762bq ④ · con un parte y sin líneas escritas, «Entregar y enviar a firmar» abre el borrador con las líneas del parte y no firma nada' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: 'if (lineasDelParte && !leerLineasDelFormulario().length)', a: 'if (lineasDelParte)', cae: 'SCRUM-1762bq ⑤ · con un parte y líneas escritas por el profesional, se entrega y se firma como siempre' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: 'if (lineasDelParte && !leerLineasDelFormulario().length)', a: 'if (!leerLineasDelFormulario().length)', cae: 'SCRUM-1762bq ⑥ · sin parte y sin líneas, no se crea nada y la hoja lo dice' },
];

const texto = (n) => String((n && n.textContent) || '').trim();
/** El de la confirmación lleva el mismo rótulo: solo se pulsa el que está a la vista. */
const seVe = (n) => !n || (!n.hidden && !(n.style && n.style.display === 'none') && seVe(n.parentNode));
const respirar = async () => { for (let i = 0; i < 40; i++) await new Promise((r) => setImmediate(r)); };
const FIRMADO = { id: 13, numero: 'PT-2026-013', fecha: '2026-11-10', estado: 'firmado' };
const DEL_PARTE = [{ concepto: 'Cambio de grifo', cantidad: 2, unidad: '' }, { concepto: 'Sellado de bañera', cantidad: 1, unidad: '' }];

/** La ficha con la hoja de alta abierta. `p.salidas`: lo que escribe, en orden. */
async function conHoja({ partes = [], alta = {} } = {}) {
  const job = { id: 79, status: 'en_curso', createdAt: '2026-09-01T09:00:00Z', titulo: 'Baño', customer: { id: 5, name: 'Cliente de prueba', phone: telefonoDePrueba(1762), mobile: null },
    asignados: [], operario: null, albaranes: [], gastos: [], notes: '', invoices: [], quote: null, direccion: null, totalAceptado: 0, totalCobrado: 0, partes };
  const b = cargarDashboard(RAIZ);
  const p = { salidas: [] };
  b.ctx.apiRequest = async (u, o = {}) => {
    const url = String(u);
    if (o.method && o.method !== 'GET') {
      const cuerpo = o.body ? JSON.parse(o.body) : null;
      p.salidas.push({ que: `${o.method} ${url}`, cuerpo });
      if (!/\/jobs\/79\/albaranes$/.test(url)) return { ok: true, sent: true };
      const delParte = partes.length > 0 && !('lineas' in cuerpo);
      return { id: 53, numero: 'AB260008', estado: 'borrador', version: 1, modoValoracion: cuerpo.modoValoracion, lineas: delParte ? DEL_PARTE : cuerpo.lineas || [],
        notas: cuerpo.notas, lugarEntrega: cuerpo.lugarEntrega || null, fechaEntrega: cuerpo.fechaEntrega || null,
        precargaDelParte: delParte ? { parteId: 13, numero: 'PT-2026-013', lineas: 2, omitidas: 0 } : null };
    }
    if (/\/admin\/team|gastos|\/fotos$/.test(url)) return [];
    if (/\/admin\/partes/.test(url)) return { partes: [] };
    if (/\/admin\/albaranes\/serie$/.test(url)) return { siguiente: 'AB260008' };
    return job;
  };
  Object.assign(b.ctx, { appUserRole: 'admin', appAlbaranRotulos: { lugarEntrega: 'Lugar de entrega', fechaEntrega: 'Fecha de entrega' } });
  const r = await pintarVista(b, 'renderJobDetailView', 79, { ...alta });
  assert.equal(r.error, null, `SUELO: la ficha no monta (${r.error && r.error.message})`);
  await respirar();
  p.hojas = () => [...b.ctx.document.querySelectorAll('.modal-overlay')];
  p.hoja = p.hojas()[0];
  assert.ok(p.hoja, 'SUELO: la hoja de alta no se abre');
  p.campos = (raiz = p.hoja) => todos(raiz).filter((n) => ['INPUT', 'TEXTAREA', 'SELECT'].includes(n.tagName));
  p.pulsa = async (rotulo, raiz = p.hoja) => {
    const n = todos(raiz).filter((x) => x.tagName === 'BUTTON' && texto(x) === rotulo && seVe(x))[0];
    assert.ok(n, `SUELO: no está el botón «${rotulo}»`);
    n.click();
    await respirar();
  };
  return p;
}

/** Pone algo distinto en CADA campo que pinta la hoja, sin nombrarlos: uno nuevo entra solo. Devuelve lo puesto. */
function rellenarTodo(p) {
  const casillas = p.campos().filter((c) => c.type === 'checkbox');
  assert.equal(casillas.length, 2, 'SUELO: las casillas de la hoja son «con precios» y «ocultar precios»');
  for (const c of casillas) { c.checked = true; for (const f of c._oyentes.change || []) f({ target: c }); }
  const puesto = p.campos().filter((c) => c.type !== 'checkbox').map((c, i) => {
    assert.notEqual(c.tagName, 'SELECT', '🔴 la hoja tiene un campo que esta prueba no sabe rellenar');
    c.value = c.type === 'date' ? '2026-12-03' : c.type === 'number' ? String(11 + i) : `Escrito ${i}`;
    return c.value;
  });
  assert.equal(puesto.length, 9, 'SUELO: concepto, cantidad, unidad, precio, IVA, lugar, fecha, cabecera y notas');
  return puesto;
}
const hojasDe = (v) => (v && typeof v === 'object' ? Object.values(v).flatMap(hojasDe) : [String(v)]);

function comprobarElAlta(p, puesto) {
  const [alta] = p.salidas;
  assert.equal(alta.que, 'POST /admin/jobs/79/albaranes');
  const viaja = hojasDe(alta.cuerpo);
  assert.deepEqual(puesto.filter((v) => !viaja.includes(v)), [], '🔴 hay campos escritos en la hoja que no salen en el alta');
  assert.equal(alta.cuerpo.modoValoracion, 'VALORADO');
  assert.equal(alta.cuerpo.ocultarPreciosEnDocumento, true);
  assert.equal(alta.cuerpo.fechaEntrega, '2026-12-03', '🔴 la fecha de entrega no va en su campo');
  assert.match(alta.cuerpo.lugarEntrega, /^Escrito \d$/, '🔴 el lugar de entrega no va en su campo');
}

test('SCRUM-1762bq ① · «Crear albarán» manda todos los campos que pinta la hoja', async () => {
  const p = await conHoja();
  const puesto = rellenarTodo(p);
  await p.pulsa('Crear albarán');
  comprobarElAlta(p, puesto);
  assert.equal(p.salidas.length, 1, '🔴 «Crear albarán» hace algo más que crear');
});

test('SCRUM-1762bq ② · «Entregar y enviar a firmar» manda todos los campos que pinta la hoja', async () => {
  const p = await conHoja();
  const puesto = rellenarTodo(p);
  await p.pulsa('Entregar y enviar a firmar');
  assert.equal(p.salidas.length, 0, '🔴 sale sin pasar por la confirmación');
  await p.pulsa('Entregar y enviar a firmar');
  comprobarElAlta(p, puesto);
  assert.deepEqual(p.salidas.slice(1).map((s) => s.que), ['POST /admin/albaranes/53/emitir', 'POST /admin/albaranes/53/enviar-para-firmar']);
});

test('SCRUM-1762bq ③ · lo que se deja en blanco sale en blanco: no se inventa ni lugar ni fecha', async () => {
  const p = await conHoja();
  p.campos().find((c) => c.placeholder === 'Concepto').value = 'Grifo';
  p.campos().find((c) => c.placeholder === 'Cant.').value = '1';
  await p.pulsa('Crear albarán');
  const { lugarEntrega, fechaEntrega } = p.salidas[0].cuerpo;
  assert.deepEqual([lugarEntrega, fechaEntrega], ['', '']);
});

/** Con el parte ELEGIDO («Hacer albarán con este parte») y con el último firmado del trabajo: es la misma hoja. */
const DESDE_PARTE = [{ partes: [FIRMADO], alta: { parteId: 13 } }, { partes: [FIRMADO] }];

test('SCRUM-1762bq ④ · con un parte y sin líneas escritas, «Entregar y enviar a firmar» abre el borrador con las líneas del parte y no firma nada', async () => {
  for (const caso of DESDE_PARTE) {
    const p = await conHoja(caso);
    p.campos().find((c) => c.type === 'date').value = '2026-12-03';
    await p.pulsa('Entregar y enviar a firmar');
    assert.deepEqual(p.salidas.map((s) => s.que), ['POST /admin/jobs/79/albaranes'], '🔴 o no crea el borrador, o emite y manda a firmar sin enseñarlo');
    assert.ok(!('lineas' in p.salidas[0].cuerpo), '🔴 con `lineas` el servidor no copia las del parte');
    assert.equal(p.salidas[0].cuerpo.parteId, caso.alta && caso.alta.parteId);
    assert.equal(p.salidas[0].cuerpo.fechaEntrega, '2026-12-03', '🔴 la fecha escrita se pierde al pasar al borrador');
    const abiertas = p.hojas().filter((h) => h.parentNode);
    assert.deepEqual(abiertas.map((h) => h.getAttribute('aria-label')), ['Editar albarán AB260008'], '🔴 no se queda en el borrador');
    const conceptos = p.campos(abiertas[0]).filter((c) => c.placeholder === 'Concepto').map((c) => c.value);
    assert.deepEqual(conceptos, DEL_PARTE.map((l) => l.concepto), '🔴 las líneas del parte no están a la vista');
  }
});

test('SCRUM-1762bq ⑤ · con un parte y líneas escritas por el profesional, se entrega y se firma como siempre', async () => {
  for (const caso of DESDE_PARTE) {
    const p = await conHoja(caso);
    p.campos().find((c) => c.placeholder === 'Concepto').value = 'A mano';
    p.campos().find((c) => c.placeholder === 'Cant.').value = '1';
    await p.pulsa('Entregar y enviar a firmar');
    await p.pulsa('Entregar y enviar a firmar');
    assert.equal(p.salidas.length, 3, '🔴 con sus líneas a la vista ya no se entrega de un toque');
    assert.deepEqual(p.salidas[0].cuerpo.lineas.map((l) => l.concepto), ['A mano']);
  }
});

test('SCRUM-1762bq ⑥ · sin parte y sin líneas, no se crea nada y la hoja lo dice', async () => {
  const p = await conHoja();
  await p.pulsa('Entregar y enviar a firmar');
  await p.pulsa('Entregar y enviar a firmar');
  assert.equal(p.salidas.length, 0, '🔴 se crea un albarán vacío, con su número gastado');
  assert.notEqual(texto(p.hoja.querySelector('.alert.error')), '', '🔴 la hoja no dice qué falta');
});
