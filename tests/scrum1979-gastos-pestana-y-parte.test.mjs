// SCRUM-1979 + SCRUM-1982 · Versión 1.10 (SCRUM-1973) · S2.
//
//   SCRUM-1979 (1.10⑦) — «los gastos hay que ir a detalles del trabajo quizás añadir un sitio» (fundador,
//   8-dic): pestaña «Gastos» en la ficha del trabajo, al lado de Fotos, con la lista (concepto, importe,
//   miniatura del ticket; al jefe, su pie de totales) y «+ Gasto». La línea de «El trabajo» se queda y
//   LLEVA a la pestaña.
//   SCRUM-1982 (1.10⑩) — «poder añadir gasto en el parte no solo fuera, al igual que imágenes»: «+ Gasto»
//   dentro del parte, el MISMO modal, ligado al trabajo del parte. También en el parte FIRMADO: el gasto
//   cuelga del trabajo, no del parte.
//
// Todo se mide en el banco de vistas (la ficha y el parte REALES de `public/`, con los scripts de
// `index.html` en su orden) con la API doblada en la frontera (`apiRequest`).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { soloCodigo } from './_solo-codigo.mjs'; // SCRUM-694: el filtro de comentarios es éste

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

const texto = (n) => String((n && n.textContent) || '').trim();
// En el banco el `textContent` de un padre no suma el de sus hijos: el texto de un bloque se recorre.
const textoDe = (n) => todos(n).map(texto).filter(Boolean).join(' ');
const esperar = async (veces = 8) => { for (let i = 0; i < veces; i++) await new Promise((r) => setTimeout(r, 0)); };
const attr = (n, a) => (n && typeof n.getAttribute === 'function' ? n.getAttribute(a) : null);
const conAttr = (raiz, a, v) => todos(raiz).filter((n) => attr(n, a) != null && (v === undefined || attr(n, a) === v));
const botonPorTexto = (raiz, t) => todos(raiz).filter((n) => n.tagName && /^button$/i.test(n.tagName) && texto(n) === t);
const tiene = (n, c) => String((n && n.className) || '').split(/\s+/).includes(c);
const posts = (llamadas) => llamadas.filter((l) => l.metodo === 'POST' && l.u === '/admin/expenses');

const G = (extra) => Object.assign({ currency: 'EUR', date: '2026-12-02T10:00:00Z', tieneFoto: false,
  jobId: 7, quoteId: null, teamMemberId: null }, extra);
const GASTOS = () => [
  G({ id: 1, concept: 'codo PVC 32', amount: 12.1, tieneFoto: true, teamMemberId: 5, valoradoEn: null }),
  G({ id: 2, concept: 'gasoil', amount: 40, teamMemberId: 5, valoradoEn: null }),
];

// ═══ LA FICHA DEL TRABAJO ═══════════════════════════════════════════════════════════════════════
async function montarFicha({ rol = 'tecnico', gastos = GASTOS() } = {}) {
  const banco = cargarDashboard(RAIZ);
  const job = {
    id: 7, status: 'en_curso', createdAt: '2026-12-01T09:00:00Z', titulo: 'Avería calentador',
    customer: { id: 3, name: 'Sr. Ruiz' }, asignados: [], operario: null, quoteId: null, quote: null,
    albaranes: [], partes: [], notes: '', direccion: null, invoices: [],
  };
  const llamadas = [];
  banco.ctx.apiRequest = async (u, opts = {}) => {
    llamadas.push({ u, metodo: opts.method || 'GET', cuerpo: opts.body ? JSON.parse(opts.body) : null });
    if (/\/admin\/team/.test(u)) return [];
    if (/\/admin\/merchant/.test(u)) return { name: 'Taller', timezone: 'UTC' };
    if (/\/admin\/partes/.test(u)) return { partes: [] };
    if (/\/admin\/providers/.test(u)) return [];
    if (/\/admin\/jobs\/7\/gastos$/.test(u)) return { gastos: gastos.slice() };
    if (u === '/admin/expenses' && opts.method === 'POST') {
      const b = JSON.parse(opts.body);
      const nuevo = G({ id: 900 + gastos.length, concept: b.concept, amount: b.amount, jobId: b.jobId ?? null, valoradoEn: null });
      gastos.push(nuevo);
      return nuevo;
    }
    if (/^\/admin\/jobs\/7$/.test(u)) return job;
    return {};
  };
  banco.ctx.appUserRole = rol;
  const r = await pintarVista(banco, 'renderJobDetailView', 7);
  assert.equal(r.error, null, `🔴 SUELO: la ficha no monta (${r.error && r.error.message})`);
  await esperar();
  const seccion = todos(r.contenedor).find((n) => n.dataset && n.dataset.seccion === 'gastos');
  assert.ok(seccion, '🔴 SUELO: no hay sección [data-seccion=gastos] en la ficha');
  return { banco, r, llamadas, seccion };
}

test('SCRUM-1979 · 🔴 «Gastos» es una PESTAÑA de la ficha, justo detrás de «Fotos»', async () => {
  const { r, seccion } = await montarFicha();
  const h3 = todos(seccion).find((n) => n.tagName === 'H3' && tiene(n, 'detail-section-title'));
  assert.equal(texto(h3), 'Gastos', 'el rótulo es «Gastos», la palabra de la casa');
  assert.equal(attr(seccion, 'role'), 'tabpanel', '🔴 la sección no es una pestaña (SCRUM-1768 no la vio)');
  const pestanas = todos(r.contenedor).filter((n) => attr(n, 'role') === 'tab').map(texto);
  assert.ok(pestanas.includes('Gastos'), `🔴 no hay pestaña «Gastos» (hay: ${pestanas.join(' · ')})`);
  assert.equal(pestanas[pestanas.indexOf('Fotos') + 1], 'Gastos', `«Gastos» va al lado de «Fotos» (orden: ${pestanas.join(' · ')})`);
});

test('SCRUM-1979 · la lista vive DENTRO de la pestaña: concepto, importe y la miniatura del ticket donde hay foto', async () => {
  const { seccion } = await montarFicha();
  const filas = todos(seccion).filter((n) => n.dataset && n.dataset.gasto);
  assert.deepEqual(filas.map((f) => f.dataset.gasto), ['1', '2'], '🔴 las filas de gastos no están en la pestaña');
  assert.ok(textoDe(filas[0]).includes('codo PVC 32'), 'concepto');
  const mini = todos(filas[0]).filter((n) => n.tagName === 'IMG');
  assert.equal(mini.length, 1, '🔴 el gasto con foto no enseña su miniatura');
  assert.equal(attr(mini[0], 'src'), '/admin/expenses/1/foto', 'la miniatura sale de la ruta con candado del gasto');
  assert.ok(tiene(mini[0].parentNode, 'gasto-fila__foto'), 'la miniatura va DENTRO del botón que abre la foto');
  assert.equal(todos(filas[1]).filter((n) => n.tagName === 'IMG').length, 0, 'sin foto, sin miniatura');
});

test('SCRUM-1979 · si la miniatura no carga, se quita y vuelve el 📷 (un hueco roto no dice nada)', async () => {
  const { seccion } = await montarFicha();
  const fila = todos(seccion).find((n) => n.dataset && n.dataset.gasto === '1');
  const mini = todos(fila).find((n) => n.tagName === 'IMG');
  const boton = mini.parentNode;
  assert.ok(tiene(boton, 'gasto-fila__foto--mini'), 'SUELO: con miniatura el botón lleva su clase');
  mini.disparar('error');
  assert.equal(todos(fila).filter((n) => n.tagName === 'IMG').length, 0, '🔴 la imagen rota se queda');
  assert.ok(!tiene(boton, 'gasto-fila__foto--mini'), '🔴 el botón sigue escondiendo el 📷');
  assert.equal(texto(boton), '📷');
});

test('SCRUM-1979 · 🔴 «+ Gasto» DENTRO de la pestaña abre el modal de siempre y la lista de la pestaña se refresca', async () => {
  const { banco, llamadas, seccion } = await montarFicha();
  const boton = botonPorTexto(seccion, '+ Gasto');
  assert.equal(boton.length, 1, '🔴 la pestaña «Gastos» no tiene su «+ Gasto»');
  assert.ok(!tiene(boton[0], 'btn-primary'), 'secundaria: no le roba la pestaña inicial a la primaria de la ficha');
  boton[0].click();
  await esperar();
  const doc = banco.ctx.document;
  assert.ok(doc.getElementById('gasto-corto'), '🔴 no abre el modal corto del operario');
  doc.getElementById('gasto-corto-concepto').value = 'manguito';
  doc.getElementById('gasto-corto-importe').value = '3,50';
  botonPorTexto(doc.getElementById('gasto-corto'), 'Guardar gasto')[0].click();
  await esperar(14);
  const alta = posts(llamadas);
  assert.equal(alta.length, 1, '🔴 no se hizo el alta');
  assert.equal(alta[0].cuerpo.jobId, 7, '🔴 el alta no lleva el trabajo');
  const filas = todos(seccion).filter((n) => n.dataset && n.dataset.gasto);
  assert.ok(filas.some((f) => textoDe(f).includes('manguito')), '🔴 el gasto nuevo no aparece en la pestaña');
  assert.equal(botonPorTexto(seccion, '+ Gasto').length, 1, 'refrescar la lista no borra ni duplica el botón');
});

test('SCRUM-1979 · al JEFE, la pestaña lleva el pie de totales firmado (nº36); al operario, no', async () => {
  const jefe = await montarFicha({ rol: 'admin' });
  const pieJefe = todos(jefe.seccion).filter((n) => tiene(n, 'gasto-pie'));
  assert.equal(pieJefe.length, 1, '🔴 el jefe no ve el total abajo');
  assert.ok(texto(pieJefe[0]).startsWith('Coste '), texto(pieJefe[0]));
  const operario = await montarFicha({ rol: 'tecnico' });
  assert.equal(todos(operario.seccion).filter((n) => tiene(n, 'gasto-pie')).length, 0,
    '🔴 al operario se le enseña el total del coste (maqueta S4 §②: no lo ve)');
});

test('SCRUM-1979 · 🔴 la línea «Gastos de este trabajo» de «El trabajo» se queda, ya no pliega nada y LLEVA a la pestaña', async () => {
  const { r, seccion } = await montarFicha();
  const linea = todos(r.contenedor).find((n) => n.dataset && n.dataset.linea === 'gastos');
  assert.ok(linea, '🔴 la línea de gastos de «El trabajo» ha desaparecido');
  assert.ok(textoDe(linea).includes('Gastos de este trabajo'), 'su rótulo firmado');
  assert.ok(textoDe(linea).includes('2 gastos'), 'sigue diciendo cuántos hay');
  assert.equal(todos(linea).filter((n) => tiene(n, 'detail-plega-cuerpo')).length, 0, '🔴 la línea sigue plegando un cuerpo');
  assert.equal(todos(linea).filter((n) => n.dataset && n.dataset.gasto).length, 0, '🔴 la lista sigue colgada de la línea');
  const pestana = todos(r.contenedor).find((n) => attr(n, 'role') === 'tab' && texto(n) === 'Gastos');
  pestana.parentNode && todos(r.contenedor).find((n) => attr(n, 'role') === 'tab' && texto(n) === 'Partes')?.click();
  assert.equal(seccion.hidden, true, 'SUELO: con otra pestaña abierta, «Gastos» está escondida');
  const cab = todos(linea).find((n) => n.tagName === 'SUMMARY');
  cab.click();
  assert.equal(seccion.hidden, false, '🔴 pulsar la línea no abre la pestaña «Gastos»');
  assert.equal(attr(pestana, 'aria-selected'), 'true', 'y la pestaña queda elegida');
});

// ═══ CLASES QUE NO CHOCAN CON LA VISTA GASTOS (A9 de SCRUM-1979) ═══════════════════════════════
// La vista Gastos (expensesView.js) y la ficha comparten el prefijo `gasto…`, y styles.css es UNO. En
// esta rama, la barra de la pestaña se llamó primero `gastos-barra` —la barra FIJA abajo de la vista
// Gastos (SCRUM-920d)— y a 390 px el «+ Gasto» de la pestaña salía clavado al pie de la pantalla; y su
// regla nueva habría cambiado de paso la barra de la otra vista. Ningún test lo vio: lo vio la captura.
// Y la fila de la ficha (`job-doc-row gasto-fila`, flexible) la venía pintando la REJILLA de esa vista.
const fs = await import('node:fs');
const leer = (r) => fs.readFileSync(path.join(RAIZ, r), 'utf8');

test('SCRUM-1979 · la pestaña no usa la barra FIJA de la vista Gastos, y su barra propia no la usa nadie más', () => {
  const ficha = soloCodigo(leer('public/dashboard/js/jobDetailView.js'), 'jobDetailView.js'); // sin comentarios (SCRUM-694)
  assert.ok(!/['"`]gastos-barra['"`]/.test(ficha), '🔴 la ficha usa `gastos-barra`: a ≤900 px es `position: fixed` (SCRUM-920d)');
  assert.match(ficha, /className = 'gastos-trabajo-barra'/, 'SUELO: la barra de la pestaña tiene su clase propia');
  assert.ok(!leer('public/dashboard/js/expensesView.js').includes('gastos-trabajo-barra'), 'la clase de la pestaña es SOLO de la pestaña');
});

test('SCRUM-1979 · la fila de gasto de la FICHA es flexible: la rejilla de la vista Gastos no se la come', () => {
  // Se lee el CSS tal cual: los dos patrones exigen un selector seguido de `{`, y ningún comentario lo trae.
  const css = leer('public/dashboard/css/styles.css');
  const regla = /\.job-doc-row\.gasto-fila\s*\{([^}]*)\}/.exec(css);
  assert.ok(regla, '🔴 falta la regla de doble clase que devuelve la fila de la ficha a `flex`');
  assert.match(regla[1], /display:\s*flex/, '🔴 la fila de la ficha no recupera `display: flex`');
  // La regla de la rejilla sigue existiendo (es de la vista Gastos): si desaparece, ésta sobra y se dice.
  assert.match(css, /\.gasto-fila\s*\{[^}]*display:\s*grid/, 'SUELO: ya no hay rejilla en `.gasto-fila`; revisar si la doble clase sigue haciendo falta');
});

// ═══ EL PARTE ═══════════════════════════════════════════════════════════════════════════════════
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
const FIRMADO = Object.freeze({ ...PARTE, estado: 'firmado', firmoElCliente: true, firmoElTecnico: true,
  puedeEditarContenido: { ok: false, motivo: 'firmado' } });

async function montarParte(parte, rol = 'tecnico') {
  const b = cargarDashboard(RAIZ);
  b.ctx.appUserRole = rol;
  const c = b.mk('div');
  const llamadas = [];
  const apiRequest = async (u, o = {}) => {
    llamadas.push({ u, metodo: (o.method || 'GET').toUpperCase(), cuerpo: o.body ? JSON.parse(o.body) : null });
    if (u === '/admin/partes/17' && !o.method) return { ...parte };
    if (u === '/admin/expenses' && o.method === 'POST') return { id: 901 };
    if (/\/admin\/providers/.test(u)) return [];
    return {};
  };
  b.ctx.apiRequest = apiRequest; // el modal busca `apiRequest` en window, como en el panel
  assert.equal(await b.ctx.renderParteDetailView(c, 17, { apiRequest }), true, '🔴 SUELO: el parte no se pintó');
  await esperar();
  return { b, c, llamadas };
}

test('SCRUM-1982 · 🔴 el parte en BORRADOR tiene «+ Gasto», entre las fotos y las firmas', async () => {
  const { c } = await montarParte(PARTE);
  const botones = conAttr(c, 'data-parte-gasto', '1');
  assert.equal(botones.length, 1, '🔴 el parte no tiene «+ Gasto»');
  assert.equal(texto(botones[0]), '+ Gasto', 'el texto firmado nº35, sin estrenar ninguno');
  const orden = todos(c).filter((n) => attr(n, 'data-parte-bloque') === 'materiales' || attr(n, 'data-parte-gasto') === '1' || attr(n, 'data-parte-lateral') === '1')
    .map((n) => attr(n, 'data-parte-bloque') || (attr(n, 'data-parte-gasto') ? 'gasto' : 'lateral'));
  assert.deepEqual(orden, ['materiales', 'gasto', 'lateral'], 'después de lo apuntado (y de las fotos), antes de las firmas');
});

test('SCRUM-1982 · 🔴 «+ Gasto» del parte abre el MISMO modal corto y el alta cuelga del TRABAJO del parte', async () => {
  const { b, c, llamadas } = await montarParte(PARTE);
  conAttr(c, 'data-parte-gasto', '1')[0].click();
  await esperar();
  const doc = b.ctx.document;
  assert.ok(doc.getElementById('gasto-corto'), '🔴 no abre el modal de gasto');
  doc.getElementById('gasto-corto-concepto').value = 'cinta teflón';
  doc.getElementById('gasto-corto-importe').value = '2';
  botonPorTexto(doc.getElementById('gasto-corto'), 'Guardar gasto')[0].click();
  await esperar(14);
  const alta = posts(llamadas);
  assert.equal(alta.length, 1, '🔴 no se hizo el alta');
  assert.equal(alta[0].cuerpo.jobId, 77, '🔴 el gasto no va al trabajo del parte');
  assert.equal(doc.getElementById('gasto-corto'), null, 'el modal se cierra al guardar');
});

test('SCRUM-1982 · el JEFE, desde el parte, abre SU modal completo, ligado al trabajo del parte', async () => {
  const { b, c, llamadas } = await montarParte(PARTE, 'admin');
  conAttr(c, 'data-parte-gasto', '1')[0].click();
  await esperar();
  const doc = b.ctx.document;
  assert.ok(doc.getElementById('exp-modal'), '🔴 al jefe no se le abre su modal');
  assert.equal(doc.getElementById('gasto-corto'), null, 'al jefe no se le abre el corto');
  doc.getElementById('exp-concept').value = 'termo 50 L';
  doc.getElementById('exp-amount').value = '189';
  doc.getElementById('exp-save').click();
  await esperar(14);
  const alta = posts(llamadas);
  assert.equal(alta.length, 1, '🔴 el modal del jefe no guardó');
  assert.equal(alta[0].cuerpo.jobId, 77, '🔴 el alta del jefe desde el parte no lleva el trabajo');
});

test('SCRUM-1982 · 🔴 también en el parte FIRMADO (el gasto es del trabajo, no del parte) · sin trabajo, no hay botón', async () => {
  assert.equal(conAttr((await montarParte(FIRMADO)).c, 'data-parte-gasto', '1').length, 1,
    '🔴 el parte firmado esconde «+ Gasto»: la firma congela el parte, no los gastos del trabajo');
  assert.equal(conAttr((await montarParte({ ...PARTE, jobId: null })).c, 'data-parte-gasto').length, 0,
    'un parte sin trabajo no tiene a qué colgar el gasto');
});
