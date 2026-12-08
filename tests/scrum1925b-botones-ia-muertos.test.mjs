// SCRUM-1925 · P5 (S2) — LA PANTALLA OCULTA LOS BOTONES DE IA QUE NO TIENEN NADA DETRÁS.
//
// El defecto, censado en SCRUM-1919 («Lo que NO se ha hecho»): con Gemini apagado (puerta cerrada,
// 3-dic-2026) los botones de IA se siguen pintando y, al pulsarlos, contestan «sin IA». Son botones
// muertos. Desde #3566 el servidor dice qué tareas sirve el cerebro DE ESE comercio:
// `GET /admin/ia/disponible` → `{ adaptador, tareas: [{ tarea, tareaVersion }] }`; en producción,
// `tareas: []`.
//
// LA REGLA: un botón de IA se pinta SOLO si su tarea está en `tareas`. Falla-cerrado al revés de lo
// habitual: si la ruta no contesta, se OCULTA — un botón que no hará nada es peor que no verlo.
// Ocultar no es escribir: ningún texto nuevo (regla 39 sin tocar).
//
// Los cinco sitios (censo sobre `public/dashboard/js`, 4-dic-2026):
//   · «✨ Sugerir con IA» del editor de presupuesto ............. quotesView.js     (aiBtn)
//   · «🎤 Dictar el trabajo» de la cotización rápida ............ homeView.js       (dictBtn)
//   · «Leer ticket» del gasto ................................... expensesView.js   (btnLeerTicket)
//   · «Cuéntalo con tu voz» + «Ordenar en líneas» del parte ..... parteDetailView.js
//   · «🎤 Dictar el parte» del albarán .......................... jobDetailView.js  (btnDictar)
// `openAiMessageModal` («Generar mensaje») no tiene llamador: no pinta botón y no entra.
//
// Banco: el editor y el parte se MONTAN (`_banco-vistas.mjs`) y la ruta se sirve por `fetch`, así que
// lo que decide es el `apiRequest` de verdad. Los tres sitios que piden flag de voz o una foto se
// vigilan por AST: el botón tiene que pasar por la puerta con SU tarea.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { cargarDashboard, pintarVista, datosDeMuestra, todos } from './_banco-vistas.mjs';
import { casosEscritos } from './_casos-escritos.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const leer = (rel) => fs.readFileSync(path.join(RAIZ, rel), 'utf8');
const esperar = async () => { for (let i = 0; i < 12; i++) await new Promise((r) => setImmediate(r)); };
const RUTA = /\/admin\/ia\/disponible$/;

// Lo que puede contestar la ruta. `produccion` es la respuesta de hoy en yaqu.app (SCRUM-1925 P4).
const RESPUESTAS = Object.freeze({
  produccion: { status: 200, cuerpo: { adaptador: 'ninguno', tareas: [] } },
  otraTarea: { status: 200, cuerpo: { adaptador: 'falso', tareas: [{ tarea: 'importador.mapeo_columnas', tareaVersion: '1' }] } },
  error500: { status: 500, cuerpo: { error: 'internal_error' } },
  sinRed: 'sin-red',
});
const conTarea = (tarea) => ({ status: 200, cuerpo: { adaptador: 'falso', tareas: [{ tarea, tareaVersion: '1' }] } });

/** Un `fetch` que sirve `ia` en la ruta de disponibilidad y `resto(url)` en las demás. */
function red(ia, resto, pedidas) {
  const responder = (status, cuerpo) => ({
    ok: status < 400, status, statusText: 'x',
    headers: { get: () => 'application/json' },
    json: async () => JSON.parse(JSON.stringify(cuerpo)), blob: async () => ({}), text: async () => '',
  });
  return async (url, opts = {}) => {
    const u = String(url);
    if (RUTA.test(u)) {
      pedidas.push(u);
      if (ia === 'sin-red') throw new TypeError('Failed to fetch');
      return responder(ia.status, ia.cuerpo);
    }
    return responder(200, resto(u, opts));
  };
}

/** La tarea que el panel le asigna a cada botón, leída de `api.js` (no copiada aquí). */
function tareasDelPanel(b) {
  const t = vm.runInContext('typeof TAREAS_IA_DE_PANTALLA === "undefined" ? null : TAREAS_IA_DE_PANTALLA', b.ctx);
  assert.ok(t && typeof t === 'object',
    '🔴 `api.js` no declara `TAREAS_IA_DE_PANTALLA`: el panel no sabe qué tarea pide cada botón de IA');
  return t;
}

// ═══ ① EL EDITOR DE PRESUPUESTO — «✨ Sugerir con IA» ═══════════════════════════════════════════
// El editor lo rotula con `innerHTML`, no con `textContent`: se mira en los dos.
const esBotonIA = (n) => n.tagName === 'BUTTON'
  && `${n.textContent || ''} ${n.innerHTML || ''}`.includes('Sugerir con IA');

async function editor(ia) {
  const pedidas = [];
  const b = cargarDashboard(RAIZ, { red: { fetch: red(ia, (u) => datosDeMuestra(u), pedidas) } });
  const r = await pintarVista(b, 'renderQuotesView');
  assert.equal(r.error, null, `🔴 SUELO: el editor no se monta: ${r.error && r.error.message}`);
  await esperar();
  const botones = todos(r.contenedor).filter(esBotonIA);
  assert.equal(botones.length, 1, `🔴 SUELO: espero UN «Sugerir con IA» en el editor y veo ${botones.length}`);
  return { b, boton: botones[0], pedidas };
}

test('SCRUM-1925b ① · editor: con la respuesta de PRODUCCIÓN (tareas vacías) «Sugerir con IA» NO se ve', async () => {
  const { boton, pedidas } = await editor(RESPUESTAS.produccion);
  assert.equal(pedidas.length, 1, `🔴 NO PUDE MIRAR: el editor preguntó ${pedidas.length} veces a /admin/ia/disponible, no 1`);
  assert.equal(boton.hidden, true, '🔴 BOTÓN MUERTO: «Sugerir con IA» se pinta sin ninguna tarea de IA detrás');
});

test('SCRUM-1925b ① · editor: si la ruta FALLA (500 o sin red) el botón tampoco se ve', async () => {
  for (const [nombre, ia] of [['500', RESPUESTAS.error500], ['sin red', RESPUESTAS.sinRed]]) {
    const { boton } = await editor(ia);
    assert.equal(boton.hidden, true, `🔴 con la ruta en «${nombre}» «Sugerir con IA» se pinta: tiene que fallar CERRADO`);
  }
});

test('SCRUM-1925b ① · editor: con OTRA tarea disponible (la del importador) el botón sigue oculto', async () => {
  const { boton } = await editor(RESPUESTAS.otraTarea);
  assert.equal(boton.hidden, true, '🔴 «Sugerir con IA» se enciende con una tarea que no es la suya');
});

test('SCRUM-1925b ① · CONTROL POSITIVO: con SU tarea disponible, «Sugerir con IA» SÍ se ve', async () => {
  const b0 = cargarDashboard(RAIZ, { datos: datosDeMuestra });
  const tarea = tareasDelPanel(b0).sugerirLineasPresupuesto;
  assert.equal(typeof tarea, 'string', '🔴 no hay tarea declarada para «Sugerir con IA»');
  const { boton } = await editor(conTarea(tarea));
  assert.equal(boton.hidden, false, '🔴 con su tarea servida el botón sigue oculto: la puerta no deja pasar NADA y no mide');
});

// ═══ ② EL PARTE — «Cuéntalo con tu voz» + «Ordenar en líneas» ══════════════════════════════════
const PARTE = Object.freeze({
  id: 7, numero: 'PT-2026-007', clienteNombre: 'Comunidad Los Olivos',
  fecha: '2026-09-02T08:00:00.000Z', obra: 'C/ Mayor 3', referencia: 'R-9',
  entrada: '08:00', salida: '11:30', desplazamientos: 1, kilometros: 12,
  tecnicos: ['Israel'], tipo: 'mantenimiento',
  lineas: [{ bloque: 'mano_obra', unds: 2, descripcion: 'Revisión' }],
  notas: 'Llave en portería', estado: 'borrador',
  puedeEditarContenido: { ok: true, motivo: null }, puedeEditarPrecios: { ok: true, motivo: null },
});
const attr = (n, a) => (n.getAttribute ? n.getAttribute(a) : null);
const con = (c, a) => todos(c).filter((x) => attr(x, a) != null);

async function parte(ia) {
  const pedidas = [];
  const b = cargarDashboard(RAIZ, { red: { fetch: red(ia, () => PARTE, pedidas) } });
  const c = b.mk('div');
  b.ctx.document.body.appendChild(c);
  const ok = await b.ctx.renderParteDetailView(c, 7);
  assert.notEqual(ok, false, '🔴 SUELO: la vista del parte no se ha montado');
  await esperar();
  const tarjeta = con(c, 'data-parte-dictado');
  const ordenar = con(c, 'data-dictado-ordenar');
  assert.equal(tarjeta.length, 1, '🔴 SUELO: el parte no se pintó editable, no hay tarjeta de dictado');
  assert.equal(ordenar.length, 1, '🔴 SUELO: no hay botón «Ordenar en líneas»');
  return { b, tarjeta: tarjeta[0], ordenar: ordenar[0], pedidas };
}
/** Visible de verdad: ni él ni ninguno de sus padres lleva `hidden`. */
const seVe = (n) => { for (let x = n; x; x = x._padre) if (x.hidden) return false; return true; };

test('SCRUM-1925b ② · parte: con la respuesta de PRODUCCIÓN no se ve «Ordenar en líneas» ni la tarjeta que lo promete', async () => {
  const { tarjeta, ordenar, pedidas } = await parte(RESPUESTAS.produccion);
  assert.equal(pedidas.length, 1, `🔴 NO PUDE MIRAR: el parte preguntó ${pedidas.length} veces a /admin/ia/disponible, no 1`);
  assert.equal(seVe(ordenar), false, '🔴 BOTÓN MUERTO: «Ordenar en líneas» se pinta sin tarea de IA detrás');
  // «Usa el micrófono de tu teclado. Luego lo ordenamos.» promete lo que el botón ya no hace: se cierra
  // el hueco entero en vez de dejar una tarjeta que lleva a ningún sitio.
  assert.equal(seVe(tarjeta), false, '🔴 HUECO: la tarjeta del dictado sigue prometiendo «Luego lo ordenamos»');
});

test('SCRUM-1925b ② · parte: si la ruta no contesta, también oculto', async () => {
  const { ordenar } = await parte(RESPUESTAS.sinRed);
  assert.equal(seVe(ordenar), false, '🔴 sin red «Ordenar en líneas» se pinta: tiene que fallar CERRADO');
});

test('SCRUM-1925b ② · CONTROL POSITIVO: con SU tarea disponible, el parte enseña el dictado y «Ordenar en líneas»', async () => {
  const b0 = cargarDashboard(RAIZ, { datos: datosDeMuestra });
  const tarea = tareasDelPanel(b0).ordenarDictadoParte;
  assert.equal(typeof tarea, 'string', '🔴 no hay tarea declarada para «Ordenar en líneas»');
  const { tarjeta, ordenar } = await parte(conTarea(tarea));
  assert.equal(seVe(tarjeta) && seVe(ordenar), true, '🔴 con su tarea servida el dictado sigue oculto: la puerta no mide');
});

// ═══ ③ LOS TRES QUE PIDEN FLAG DE VOZ O FOTO — por AST ═════════════════════════════════════════
// Montarlos pide `voiceSupportProbe`, el flag del albarán o un fichero elegido; lo que se vigila aquí
// es que el botón PASE POR LA PUERTA con su tarea. AST y no `includes`: una llamada comentada no es
// un nodo de llamada.
const PUERTA = 'iaMostrarSoloSiDisponible';
const SITIOS = Object.freeze([
  { fichero: 'public/dashboard/js/homeView.js', boton: 'dictBtn', tarea: 'sugerirLineasPresupuesto', que: '«🎤 Dictar el trabajo» (cotización rápida)' },
  { fichero: 'public/dashboard/js/expensesView.js', boton: 'btnLeerTicket', tarea: 'leerTicketGasto', que: '«Leer ticket» (gasto)' },
  { fichero: 'public/dashboard/js/jobDetailView.js', boton: 'btnDictar', tarea: 'lineasDictadasAlbaran', que: '«🎤 Dictar el parte» (albarán)' },
  { fichero: 'public/dashboard/js/quotesView.js', boton: 'aiBtn', tarea: 'sugerirLineasPresupuesto', que: '«✨ Sugerir con IA» (editor)' },
]);

/** ¿Hay una llamada `PUERTA(TAREAS_IA_DE_PANTALLA.<tarea>, <boton>)`? */
function pasaPorLaPuerta(fuente, fichero, { boton, tarea }) {
  const sf = ts.createSourceFile(fichero, fuente, ts.ScriptTarget.Latest, true);
  let hay = false;
  const visitar = (n) => {
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === PUERTA && n.arguments.length >= 2) {
      const [t, el] = n.arguments;
      const tareaOk = ts.isPropertyAccessExpression(t) && ts.isIdentifier(t.expression)
        && t.expression.text === 'TAREAS_IA_DE_PANTALLA' && t.name.text === tarea;
      const botonOk = ts.isIdentifier(el) && el.text === boton;
      if (tareaOk && botonOk) hay = true;
    }
    ts.forEachChild(n, visitar);
  };
  visitar(sf);
  return hay;
}

// Un caso por sitio, con el nombre ESCRITO (SCRUM-1415): la señal por nombres los busca en el TAP.
const casoSitio = casosEscritos(SITIOS,
  (s) => `SCRUM-1925b ③ · ${s.que} pasa por la puerta de disponibilidad con SU tarea`,
  (s) => {
    const fuente = leer(s.fichero);
    assert.ok(fuente.includes(s.boton), `🔴 SUELO: no encuentro \`${s.boton}\` en ${s.fichero}: el censo se ha quedado viejo`);
    assert.ok(pasaPorLaPuerta(fuente, s.fichero, s),
      `🔴 BOTÓN MUERTO: ${s.que} no pasa por \`${PUERTA}(TAREAS_IA_DE_PANTALLA.${s.tarea}, ${s.boton})\` en ${s.fichero}`);
  });
test('SCRUM-1925b ③ · «🎤 Dictar el trabajo» (cotización rápida) pasa por la puerta de disponibilidad con SU tarea', casoSitio(0));
test('SCRUM-1925b ③ · «Leer ticket» (gasto) pasa por la puerta de disponibilidad con SU tarea', casoSitio(1));
test('SCRUM-1925b ③ · «🎤 Dictar el parte» (albarán) pasa por la puerta de disponibilidad con SU tarea', casoSitio(2));
test('SCRUM-1925b ③ · «✨ Sugerir con IA» (editor) pasa por la puerta de disponibilidad con SU tarea', casoSitio(3));
casoSitio.todos();

test('SCRUM-1925b ③ · CONTROL NEGATIVO: el detector dice «no» a una llamada COMENTADA y a otra tarea', () => {
  const llamada = `${PUERTA}(TAREAS_IA_DE_PANTALLA.leerTicketGasto, btnLeerTicket);`;
  const s = { boton: 'btnLeerTicket', tarea: 'leerTicketGasto' };
  assert.equal(pasaPorLaPuerta(llamada, 'x.js', s), true, '🔴 el detector no ve la llamada buena: es ciego');
  assert.equal(pasaPorLaPuerta(`// ${llamada}`, 'x.js', s), false, '🔴 el detector cuenta una llamada comentada');
  assert.equal(pasaPorLaPuerta(llamada.replace('leerTicketGasto', 'ordenarDictadoParte'), 'x.js', s), false,
    '🔴 el detector acepta la tarea de otro botón');
});
