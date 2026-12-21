// tests/scrum1905b-vista-previa-importador.test.mjs — SCRUM-1905b · LA VISTA PREVIA EDITABLE DEL IMPORTADOR
//
// HOTFIX DEL PILOTO (SCRUM-1893). La lección del 3-dic (SCRUM-1879 c.23151): con el excel real del
// piloto entraron 0 de 192; con UNA columna reasignada a mano, 192 de 192. Esta pantalla es esa mano.
//
// EL MOTOR ES DE S1 (SCRUM-1905, rama scrum-1905-importador-motor). Aquí se mide la PANTALLA contra
// el motor REAL de `dist`: el servidor se emula con las mismas funciones que llama la ruta
// (`leerFichero`, `analizar`, `planConMapeo`, `ejecutarImportacion`), no con planes escritos a mano.
// Un plan inventado aquí sería un verde que no dice nada del motor que va a producción.
//
// CONTRATO DE LA RUTA (acordado con el orquestador el 3-dic; S1 lo empuja con el motor):
//   POST /import/analizar {fichero, codificacion?}                    → analizar(tabla)
//   POST /import/analizar {fichero, codificacion?, mapeo, excluidas?} → planConMapeo(tabla, mapeo, excluidas)
//   POST /import/ejecutar {fichero, codificacion?, huella, mapeo, excluidas} → ejecutarImportacion(…)
// El caso ⓪ es el GUARD DE DEPENDENCIA (patrón SCRUM-1897b): cae mientras la ruta del árbol no lo
// cumpla. Este PR va DETRÁS del de S1.
//
// Textos: lote firmado por el orquestador por delegación, SCRUM-1656 c.23156 (uso nº40);
// docs/microcopy/2026-12-03-SCRUM-1905-vista-previa-importador.md.
//
// 🔴 FIXTURES 100 % SINTÉTICOS (nombres, direcciones y NIF inventados; NIF calculados).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, todos } from './_banco-vistas.mjs';
import { vigilarRed } from './_red-en-calma.mjs';
import { aprobacionesDeMicrocopy, literalesAprobados } from './_microcopy-aprobada.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// SCRUM-2124b · hasta que la red esté en calma, no 30 ms fijos (`_red-en-calma.mjs`).
const vuelo = vigilarRed();
const espera = () => vuelo.enCalma();
// Los retrasos A PROPÓSITO (respuesta lenta, «mientras recalcula») sí son de reloj.
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));

/** Cada una imita un defecto que esta pantalla promete no tener, y tumba el caso que nombra. */
export const MUTACIONES_QUE_ME_TUMBAN = [
  { // Al reasignar, NO se manda el mapeo: el recuento se queda en la propuesta (el 0/192).
    fichero: 'public/dashboard/js/importadorVistaPrevia.js', de: 'if (mapeo) { cuerpo.mapeo = mapeo; cuerpo.excluidas = []; }', a: '',
    cae: 'SCRUM-1905b · ② el excel del piloto: 0 de entrada; reasignar UNA columna → el recuento cambia al momento y se importan las cinco' },
  { // El recuento no se repinta tras el recálculo.
    fichero: 'public/dashboard/js/importadorVistaPrevia.js', de: "paso.querySelector('#imp-recuento').textContent = textoRecuento(p.recuento);", a: '',
    cae: 'SCRUM-1905b · ② la fila de los títulos también se cambia, y el recálculo la manda' },
  { // Una respuesta vieja que llega tarde pinta encima de la nueva.
    fichero: 'public/dashboard/js/importadorVistaPrevia.js', de: "if (yo !== est.pedida) return;\n        est.pendiente = false;\n        const nueva", a: "est.pendiente = false;\n        const nueva",
    cae: 'SCRUM-1905b · ④ dos reasignaciones seguidas con la primera LENTA: manda la última' },
  { // Se puede ejecutar mientras el recuento está viejo.
    fichero: 'public/dashboard/js/importadorVistaPrevia.js', de: 'btn.disabled = est.pendiente || !conNombre || x === 0;', a: 'btn.disabled = !conNombre || x === 0;',
    cae: 'SCRUM-1905b · ④ mientras recalcula, se DICE y no se puede ejecutar (aunque el plan viejo tuviera importables)' },
  { // La sugerencia del modelo se aplica SOLA (ley ①).
    fichero: 'public/dashboard/js/importadorVistaPrevia.js', de: "sel.value = p.mapeo.columnas[Number(sel.getAttribute('data-col'))];",
    a: "sel.value = (est.inicial[Number(sel.getAttribute('data-col'))].sugerencia || p.mapeo.columnas.map(function (r) { return { rol: r }; })[Number(sel.getAttribute('data-col'))]).rol;",
    cae: 'SCRUM-1905b · ③ la sugerencia ✦ se VE y no cambia nada; al pulsarla se elige y se recalcula' },
  { // Las filas dudosas no se marcan.
    fichero: 'public/dashboard/js/importadorVistaPrevia.js', de: "(dudas.length ? ' imp-fila--duda' : '')", a: "''",
    cae: 'SCRUM-1905b · ② las filas DUDOSAS se marcan: las de encima de la cabecera salen «Revisa: …»' },
  { // El error de la ejecución se traga con un texto genérico.
    fichero: 'public/dashboard/js/importadorVistaPrevia.js', de: "case 'fichero_distinto':", a: "case 'fichero_distinto_x':",
    cae: 'SCRUM-1905b · ⑤ 409 fichero_distinto al ejecutar → su texto y el botón vuelve' },
  { // SCRUM-2050f · Un archivo que no es una hoja de cálculo sale con el texto genérico, sin decir qué hacer.
    fichero: 'public/dashboard/js/importadorVistaPrevia.js', de: "case 'formato_no_admitido':", a: "case 'formato_no_admitido_x':",
    cae: 'SCRUM-2050f · ⑤ formato_no_admitido al analizar → su texto, que dice qué hacer' },
  { // SCRUM-2050f · Un archivo roto sale con el texto genérico, sin decir qué hacer.
    fichero: 'public/dashboard/js/importadorVistaPrevia.js', de: "case 'fichero_ilegible':", a: "case 'fichero_ilegible_x':",
    cae: 'SCRUM-2050f · ⑤ fichero_ilegible al analizar → su texto, que dice qué hacer' },
];

// El motor de S1. Si no está en este árbol, cada caso que lo usa lo dice con su nombre.
let M = null;
let E = null;
let errorMotor = null;
try {
  M = await import('../dist/modules/system/domain/importadorClientes/motor.js');
  E = await import('../dist/modules/system/domain/importadorClientes/ejecutar.js');
} catch (e) { errorMotor = e; }
const motor = () => {
  assert.ok(M && E, `🔴 el motor de SCRUM-1905 (S1) no está en este árbol (${errorMotor && errorMotor.message}). Este PR va DETRÁS del suyo.`);
  return M;
};

// ── NIF calculados (como en el test del motor) ───────────────────────────────
const dni = (n) => `${String(n).padStart(8, '0')}${'TRWAGMYFPDXBNJZSQVHLCKE'[n % 23]}`;
function cif(letra, siete) {
  const d = String(siete).split('').map(Number);
  let suma = 0;
  d.forEach((x, i) => { if (i % 2 === 0) { const y = x * 2; suma += Math.floor(y / 10) + (y % 10); } else suma += x; });
  const control = (10 - (suma % 10)) % 10;
  return `${letra}${siete}${'NPQRSW'.includes(letra) ? 'JABCDEFGHI'[control] : control}`;
}

// La FORMA del excel real del piloto (SCRUM-1879), en CSV y con datos inventados: título, vacías,
// cabecera en la 4 con «NOMBRE COMUNIDAD» (que el diccionario no conoce) y cinco comunidades.
const COMUNIDADES = [
  'RELACIÓN DE COMUNIDADES;;;;;',
  ';;;;;',
  ';;;;;',
  'NOMBRE COMUNIDAD;DIRECCION;CP;POBLACION;CIF;TELEFONO',
  `CDAD. PROP. CALLE OLMO 12;C/ Olmo 12;28001;Madrid;${cif('H', '2800001')};611 22 33 44`,
  `CDAD. PROP. AVDA. SOL 4;Avda. Sol 4;08001;Barcelona;${cif('H', '0800002')};622 33 44 55`,
  `CDAD. PROP. PLAZA MAYOR 1;Plaza Mayor 1;28002;Madrid;${cif('H', '2800003')};911 22 33 44`,
  `CDAD. PROP. RONDA NORTE 7;Ronda Norte 7;28003;Madrid;${cif('H', '2800004')};633 44 55 66`,
  'CDAD. PROP. CAMINO REAL 9;Camino Real 9;08002;Barcelona;;644 55 66 77',
].join('\n');

// Sin cabecera arriba y con una a mitad: las tres primeras se importan CON una duda.
const H3A = [
  `${cif('B', '1234567')};48211;Talleres Norte SL;944123456;C/ Industria 5, 48001 Bilbao;T-07`,
  `${dni(12345678)};48212;Ana Pérez Gil;612345678;C/ Mayor 3, 28013 Madrid;T-02`,
  `${dni(23456789)};48213;Carla Ruiz;;Plaza Nueva 1, 41001 Sevilla;T-07`,
  'NIF;EXPEDIENTE;NOMBRE;TELEFONO;DIRECCION;TECNICO',
  `${dni(34567890)};48214;Diego Olmo;655111222;C/ Olmo 2, 50001 Zaragoza;T-01`,
].join('\n');

const huellaDe = (b64) => createHash('sha256').update(Buffer.from(b64, 'base64')).digest('hex');

/** Un banco de clientes en memoria con la forma que `ejecutarImportacion` usa (el del test del motor). */
function bancoFalso() {
  const clientes = [];
  let n = 1;
  const tx = {
    $executeRaw: async () => 1,
    merchant: { update: async () => ({ nextCustomerNumber: ++n }) },
    customer: {
      findFirst: async () => null,
      create: async ({ data }) => { const c = { id: clientes.length + 1, ...data }; clientes.push(c); return { id: c.id }; },
    },
  };
  return { $transaction: async (fn) => fn(tx), clientes };
}

/**
 * El servidor, emulado con el motor REAL y el contrato de arriba. `cerebro` permite medir las
 * sugerencias ✦ (en producción es «ninguno»). `retraso(cuerpo)` devuelve ms para simular una
 * respuesta lenta, `fallo(ruta, cuerpo)` un `{status, body}` de error.
 */
function servidor({ cerebro, retraso, fallo } = {}) {
  const peticiones = [];
  const db = bancoFalso();
  async function responder(url, opts) {
    const cuerpo = opts && opts.body ? JSON.parse(opts.body) : {};
    const ruta = String(url).replace(/^.*\/admin\/customers/, '');
    peticiones.push({ ruta, cuerpo });
    if (retraso) { const ms = retraso(ruta, cuerpo); if (ms) await pausa(ms); }
    if (fallo) { const f = fallo(ruta, cuerpo); if (f) return f; }
    const m = motor();
    if (ruta === '/import/analizar') {
      const bytes = Buffer.from(cuerpo.fichero, 'base64');
      const tabla = await m.leerFichero(bytes, cuerpo.codificacion);
      const plan = cuerpo.mapeo
        ? m.planConMapeo(tabla, cuerpo.mapeo, cuerpo.excluidas ?? [])
        : await m.analizar(tabla, cerebro ? { cerebro } : {});
      return { status: 200, body: { ok: true, huella: huellaDe(cuerpo.fichero), codificacion: tabla.codificacion, ...plan } };
    }
    if (ruta === '/import/ejecutar') {
      const bytes = Buffer.from(cuerpo.fichero, 'base64');
      if (cuerpo.huella !== huellaDe(cuerpo.fichero)) return { status: 409, body: { error: 'fichero_distinto' } };
      const tabla = await m.leerFichero(bytes, cuerpo.codificacion);
      if (!m.mapeoValido(tabla, cuerpo.mapeo)) return { status: 400, body: { error: 'mapeo_no_valido' } };
      const plan = m.planConMapeo(tabla, cuerpo.mapeo, cuerpo.excluidas ?? []);
      return { status: 200, body: { ok: true, ...(await E.ejecutarImportacion(7, plan, db)) } };
    }
    return { status: 200, body: [] };
  }
  const fetch = async (url, opts) => {
    const r = await responder(url, opts);
    return {
      ok: r.status < 400, status: r.status, statusText: String(r.status),
      headers: { get: () => 'application/json' },
      json: async () => r.body, text: async () => JSON.stringify(r.body), blob: async () => ({}),
    };
  };
  return { peticiones, db, red: { fetch: vuelo.vigilar(fetch) } };
}

/** Abre la pantalla, pega `csv` y espera la vista previa. */
async function abrir(csv, opciones = {}) {
  const srv = servidor(opciones);
  const banco = cargarDashboard(RAIZ, { red: srv.red, rol: 'admin' });
  assert.deepEqual(banco.fallos, [], 'un script del panel no cargó: nada de lo de abajo mediría');
  const { ctx } = banco;
  assert.equal(typeof ctx.abrirImportadorVistaPrevia, 'function', '🔴 no existe window.abrirImportadorVistaPrevia');
  ctx.abrirImportadorVistaPrevia();
  const body = ctx.document.body;
  body.querySelector('#imp-pegar').value = csv;
  await body.querySelector('#imp-seguir').onclick();
  await espera();
  return { ...srv, ctx, body };
}

const texto = (n) => (n ? String(n.textContent) : null);
const selectDe = (body, j) => body.querySelectorAll('.imp-rol').find((s) => s.getAttribute('data-col') === String(j));
const notaDe = (body, j) => body.querySelectorAll('.imp-td-nota').find((s) => s.getAttribute('data-nota-col') === String(j));
const textoDeNodo = (n) => todos(n).map((x) => x._texto || '').join(' ');
async function elegir(body, j, rol) { const s = selectDe(body, j); s.value = rol; await s.disparar('change'); await espera(); }

/** Lo que la pantalla DEBE decir para un recuento: la cifra sale del motor, la frase de la firma. */
function fraseRecuento(r) {
  return `${r.entrada === 1 ? 'Entró 1 fila' : `Entraron ${r.entrada} filas`} → se importarán ${r.importar} · rechazadas ${r.rechazadas} · ignoradas ${r.ignoradas}`;
}
const planDelMotor = async (csv, mapeo) => {
  const m = motor();
  const tabla = await m.leerFichero(Buffer.from(csv, 'utf8'), 'utf-8');
  return mapeo ? m.planConMapeo(tabla, mapeo) : m.analizar(tabla);
};

// ═════════════════════════════════════════════════════════════════════════════════════════════
// ⓪ GUARD DE DEPENDENCIA — la ruta del árbol cumple el contrato que la pantalla usa
// ═════════════════════════════════════════════════════════════════════════════════════════════
test('SCRUM-1905b · ⓪ la ruta /import/analizar ACEPTA el mapeo editado y /import/ejecutar existe, las dos con rol admin', () => {
  const rutas = fs.readFileSync(path.join(RAIZ, 'src/modules/system/app/routes/customersAdmin.routes.ts'), 'utf8');
  const ini = rutas.search(/router\.post\(\s*'\/import\/analizar'\s*,\s*requireRole\('admin'\)/);
  const fin = rutas.search(/router\.post\(\s*'\/import\/ejecutar'\s*,\s*requireRole\('admin'\)/);
  assert.ok(ini >= 0 && fin > ini, '🔴 no están `/import/analizar` y `/import/ejecutar` con requireRole(\'admin\') en customersAdmin.routes.ts: '
    + 'el motor de SCRUM-1905 (S1) no está en este árbol. Este PR va DETRÁS del suyo.');
  const analizar = rutas.slice(ini, fin);
  assert.ok(/planConMapeo\(/.test(analizar) && /\bmapeo\b/.test(analizar),
    '🔴 /import/analizar no usa el `mapeo` que manda la pantalla (planConMapeo): sin eso el recuento NO se recalcula al reasignar una columna. '
    + 'Contrato acordado el 3-dic con el orquestador.');
});

test('SCRUM-1905b · ⓪ la pantalla ofrece EXACTAMENTE los roles del motor y traduce todos sus motivos de fila', async () => {
  const m = motor();
  const { ctx } = await abrir(COMUNIDADES);
  const vp = ctx.abrirImportadorVistaPrevia.textos;
  assert.deepEqual([...vp.ROLES].sort(), [...m.ROLES].sort(), '🔴 los roles de la pantalla y los del motor divergen');
  const fuente = fs.readFileSync(path.join(RAIZ, 'src/modules/system/domain/importadorClientes/motor.ts'), 'utf8');
  const deFila = [...fuente.matchAll(/estado: '(?:rechazada|ignorada)', motivo: '([a-z_]+)'/g)].map((x) => x[1]);
  const previos = [...fuente.matchAll(/return \{ motivo: '([a-z_]+)'/g)].map((x) => x[1]);
  const todosLosMotivos = [...new Set([...deFila, ...previos])];
  assert.ok(todosLosMotivos.length >= 8, `🔴 CIEGO: solo encuentro ${todosLosMotivos.length} motivos en motor.ts`);
  for (const mot of todosLosMotivos) assert.ok(vp.MOTIVO[mot], `🔴 la pantalla no traduce el motivo «${mot}» del motor`);
  const ejecutar = fs.readFileSync(path.join(RAIZ, 'src/modules/system/domain/importadorClientes/ejecutar.ts'), 'utf8');
  // Solo lo que va DETRÁS de `motivo:` en cada línea (en la misma línea hay `mode: 'insensitive'`).
  const deEjecutar = ejecutar.split('\n').filter((l) => l.includes('motivo:'))
    .flatMap((l) => [...l.slice(l.indexOf('motivo:')).matchAll(/'([a-z_]+)'/g)].map((x) => x[1]));
  assert.ok(deEjecutar.includes('ya_existe') && deEjecutar.includes('error_al_guardar'), `🔴 CIEGO: motivos de ejecutar leídos: ${deEjecutar}`);
  for (const mot of deEjecutar) {
    assert.ok(vp.MOTIVO[mot], `🔴 la pantalla no traduce el motivo «${mot}» de la ejecución`);
  }
});

// ═════════════════════════════════════════════════════════════════════════════════════════════
// ① LOS TEXTOS SON LOS FIRMADOS
// ═════════════════════════════════════════════════════════════════════════════════════════════
const FIRMADOS_1905 = [
  'Entraron {N} filas → se importarán {X} · rechazadas {Y} · ignoradas {Z}', 'Entró 1 fila', 'Recalculando…',
  'Así hemos entendido tus columnas', 'Cambia cualquier columna si no es lo que pone. El recuento se actualiza al momento.',
  'Fila de los títulos', 'Sin fila de títulos', 'Fila {n}', 'Columna {letra}', '(sin título)', 'Apellidos',
  // Las dos frases de la sugerencia, sin su ✦ desde la firma nº49 (SCRUM-1927): las ata scrum1927 en su ficha.
  'Contacto (teléfono o email)', 'Ponía {campo}, pero trae {otro}: la hemos cambiado.',
  'Elige qué columna es el Nombre para poder importar.',
  '¿Se ven raros los acentos? Probar de otra forma', 'Fila a fila', 'Se importa', 'Rechazada', 'Ignorada',
  'Parece un título', 'Fila vacía', 'Es la fila de los títulos', 'Repite la fila de los títulos', 'Es una fila de totales',
  'No tiene nombre', 'El NIF/CIF no es válido', 'Solo tiene nombre: falta un teléfono, email o NIF', 'Repetida en el archivo',
  'La has dejado fuera', 'Revisa: está encima de la fila de los títulos', 'Revisa: trae un dato de más ({valor})',
  'Revisa: código postal raro ({valor})', 'Se ven las primeras {n} filas de {total}.', 'Importar {X} clientes',
  'Importar 1 cliente', 'Elegir otro archivo', 'Importación terminada',
  'Entraron {N} filas → creados {C} · rechazadas {Y} · ignoradas {Z}', 'Ya estaba en tus clientes',
  'Sin teléfono, email ni NIF para comprobar si ya existe', 'No se pudo guardar: vuelve a intentarlo',
  'El archivo está vacío.', 'El archivo tiene más de {max} filas. Pártelo en varios.',
  'El archivo ha cambiado desde la vista previa. Vuelve a subirlo.', 'Revisa las columnas: falta el Nombre o hay una que no vale.',
];

// Se lee el registro UNA vez: `constaAprobado` lo relee entero en cada llamada (≈0,5 s por texto).
const FICHA_1905 = '2026-12-03-SCRUM-1905-vista-previa-importador.md';
const aprobaciones = aprobacionesDeMicrocopy();
const LITERALES_APROBADOS = new Set(literalesAprobados());

test('SCRUM-1905b · ① cada literal nuevo consta en SU ficha (SCRUM-1656 c.23156), y la ficha cuenta como aprobada', () => {
  // Contra SU ficha por ruta, no «en alguna» (trinquete de SCRUM-1306).
  const ficha = aprobaciones.find((a) => a.ruta.replace(/\\/g, '/').endsWith(`docs/microcopy/${FICHA_1905}`));
  assert.ok(ficha, `🔴 no encuentro docs/microcopy/${FICHA_1905}`);
  assert.equal(ficha.aprobada, true, `🔴 la ficha no cuenta como aprobada (estado ${ficha.estado})`);
  for (const t of FIRMADOS_1905) assert.ok(ficha.literales.includes(t), `🔴 «${t}» no consta en ${FICHA_1905}`);
  assert.ok(!ficha.literales.includes('Entraron {N} filas → se importarán {X}'), 'CONTROL: un recorte del firmado NO consta');
});

// Los textos del modal viejo que la pantalla REUTILIZA. Cada uno tiene que constar firmado en
// alguna ficha: «estaba ya en producción» no es una firma (A9 de SCRUM-1905b).
const REUTILIZADOS = [
  '⬆ Importar clientes desde CSV o Excel', 'Continuar', 'Cerrar', '— o pega el contenido —', 'nombre;telefono;email',
  'Leyendo el archivo…', 'Importando…', 'No sabemos qué es esta columna. Elige un campo o déjala fuera.',
  'No hemos recibido ningún archivo. Vuelve a elegirlo.', 'No hemos podido leer el archivo.', 'No hemos podido importar el archivo.',
  'Este archivo no lo podemos leer. Guárdalo como Excel (.xlsx) o CSV y vuelve a subirlo.',
  'No hemos podido leer el archivo. Ábrelo en Excel, guárdalo otra vez y vuelve a subirlo.',
];

test('SCRUM-1905b · ① los textos y rótulos REUTILIZADOS constan firmados en alguna ficha', async () => {
  const { ctx } = await abrir(COMUNIDADES);
  const sinFirma = [...REUTILIZADOS, ...Object.values(ctx.abrirImportadorVistaPrevia.textos.ROTULO_ROL)]
    .filter((t) => !LITERALES_APROBADOS.has(t));
  assert.deepEqual(sinFirma, [], '🔴 se pintan textos que no constan firmados');
  // Y la pantalla pinta de verdad los de la lista (que no sea una lista de deseos).
  const fuente = fs.readFileSync(path.join(RAIZ, 'public/dashboard/js/importadorVistaPrevia.js'), 'utf8');
  for (const t of REUTILIZADOS) assert.ok(fuente.includes(t), `CONTROL: «${t}» no está en la pantalla`);
});

// ═════════════════════════════════════════════════════════════════════════════════════════════
// ② LA LECCIÓN DEL 0/192 → 192/192: una reasignación y entra todo, con el recuento siempre a la vista
// ═════════════════════════════════════════════════════════════════════════════════════════════
test('SCRUM-1905b · ② el excel del piloto: 0 de entrada; reasignar UNA columna → el recuento cambia al momento y se importan las cinco', async () => {
  const propuesto = await planDelMotor(COMUNIDADES);
  assert.equal(propuesto.recuento.importar, 0, 'CONTROL: con la propuesta del motor no entra nadie (es el caso del piloto)');
  const { body, peticiones } = await abrir(COMUNIDADES);

  // El recuento de la propuesta, a la vista, con las cifras del MOTOR.
  assert.equal(texto(body.querySelector('#imp-recuento')), fraseRecuento(propuesto.recuento));
  const btn = body.querySelector('#imp-importar');
  assert.equal(btn.disabled, true, '🔴 con 0 importables y sin Nombre el botón se puede pulsar');
  assert.ok(!body.querySelector('#imp-sin-nombre').classList.contains('csv-oculto'), '🔴 no se dice que falta el Nombre');
  assert.match(textoDeNodo(notaDe(body, 0)), /No sabemos qué es esta columna/, '🔴 la columna «NOMBRE COMUNIDAD» no avisa');
  // Una fila por fila del fichero: ninguna desaparece de la vista.
  assert.equal(body.querySelectorAll('.imp-fila').length, propuesto.recuento.entrada);

  // LA reasignación.
  const columnas = [...propuesto.mapeo.columnas];
  columnas[0] = 'nombre';
  const editado = await planDelMotor(COMUNIDADES, { filaCabecera: propuesto.mapeo.filaCabecera, columnas });
  await elegir(body, 0, 'nombre');
  const pedida = peticiones.filter((p) => p.ruta === '/import/analizar').at(-1);
  assert.deepEqual(pedida.cuerpo.mapeo, { filaCabecera: propuesto.mapeo.filaCabecera, columnas }, '🔴 la pantalla no manda SU mapeo al recalcular');
  assert.equal(texto(body.querySelector('#imp-recuento')), fraseRecuento(editado.recuento), '🔴 el recuento NO se recalculó al reasignar');
  assert.equal(editado.recuento.importar, 5);
  assert.equal(texto(btn), 'Importar 5 clientes');
  assert.equal(btn.disabled, false);
  assert.ok(body.querySelector('#imp-sin-nombre').classList.contains('csv-oculto'));
  // Las cinco comunidades salen fila a fila con su nombre.
  const nombres = body.querySelectorAll('.imp-fila-nombre').map(texto);
  assert.deepEqual(nombres, editado.filas.filter((f) => f.estado === 'importar').map((f) => f.cliente.name));
  // Las pastillas cuadran con el recuento.
  const pills = body.querySelectorAll('.imp-fila .status-pill').map(texto);
  assert.equal(pills.filter((t) => t === 'Se importa').length, editado.recuento.importar);
  assert.equal(pills.filter((t) => t === 'Rechazada').length, editado.recuento.rechazadas);
  assert.equal(pills.filter((t) => t === 'Ignorada').length, editado.recuento.ignoradas);

  // Ejecutar manda el plan EDITADO, atado al fichero que se vio (huella).
  await btn.onclick();
  await espera();
  const ej = peticiones.find((p) => p.ruta === '/import/ejecutar');
  assert.ok(ej, '🔴 no se llamó a /import/ejecutar');
  assert.deepEqual(ej.cuerpo.mapeo, { filaCabecera: propuesto.mapeo.filaCabecera, columnas });
  assert.equal(ej.cuerpo.huella, huellaDe(ej.cuerpo.fichero));
  const final = texto(body.querySelector('#imp-recuento-final'));
  assert.equal(final, `Entraron ${editado.recuento.entrada} filas → creados 5 · rechazadas ${editado.recuento.rechazadas} · ignoradas ${editado.recuento.ignoradas}`);
  assert.equal(peticiones.filter((p) => p.ruta === '/import/ejecutar').length, 1, 'un solo ejecutar');
});

test('SCRUM-1905b · ② la fila de los títulos también se cambia, y el recálculo la manda', async () => {
  const { body, peticiones } = await abrir(COMUNIDADES);
  const cab = body.querySelector('#imp-cabecera');
  cab.value = '';
  await cab.disparar('change');
  await espera();
  const pedida = peticiones.filter((p) => p.ruta === '/import/analizar').at(-1);
  assert.equal(pedida.cuerpo.mapeo.filaCabecera, null);
  const r = (await planDelMotor(COMUNIDADES, pedida.cuerpo.mapeo)).recuento;
  assert.equal(texto(body.querySelector('#imp-recuento')), fraseRecuento(r));
});

test('SCRUM-1905b · ② las filas DUDOSAS se marcan: las de encima de la cabecera salen «Revisa: …»', async () => {
  const plan = await planDelMotor(H3A);
  const { body } = await abrir(H3A);
  const dudosas = body.querySelectorAll('.imp-fila--duda').map((li) => Number(li.getAttribute('data-fila')));
  const esperadas = plan.filas.filter((f) => f.dudas.some((d) => d.motivo === 'antes_de_la_cabecera')).map((f) => f.fila);
  assert.ok(esperadas.length >= 3, 'CONTROL: el motor marca las tres de encima');
  for (const n of esperadas) assert.ok(dudosas.includes(n), `🔴 la fila ${n} no se marca como dudosa`);
  assert.match(textoDeNodo(body.querySelector('.imp-fila--duda')), /Revisa: está encima de la fila de los títulos/);
});

// ═════════════════════════════════════════════════════════════════════════════════════════════
// ③ EL ✦: el modelo SUGIERE a la vista y la persona decide; jamás se aplica solo
// ═════════════════════════════════════════════════════════════════════════════════════════════
function cerebroFalso(columnas) {
  return {
    adaptador: 'falso',
    async completar() {
      return { ok: true, salida: { filaCabecera: 4, columnas: Object.fromEntries(columnas.map((r, j) => [`c${j}`, r])) }, modelo: 'falso-1', tareaVersion: '1', coste: { msPared: 1, tokensEntrada: 1, tokensSalida: 1, euros: 0 } };
    },
  };
}

test('SCRUM-1905b · ③ la sugerencia ✦ se VE y no cambia nada; al pulsarla se elige y se recalcula', async () => {
  const cerebro = cerebroFalso(['nombre', 'direccion', 'cp', 'ciudad', 'nif', 'telefono']);
  const { body, peticiones } = await abrir(COMUNIDADES, { cerebro });
  const sug = body.querySelectorAll('.imp-sugerencia');
  assert.equal(sug.length, 1, `🔴 se esperaba UNA sugerencia (la de la columna A), hay ${sug.length}`);
  // SCRUM-1927 (firma nº49, SCRUM-1656 c.23190): el ✦ lo pone el componente al lado, no el botón.
  assert.equal(texto(sug[0]), 'Sugerencia: Nombre');
  assert.ok(body.querySelector('.imp-leyenda-ia'), '🔴 falta la leyenda del ✦');
  assert.equal(body.querySelectorAll('.ia-procedencia').length, 2, '🔴 el ✦ de procedencia no acompaña a la leyenda y a la sugerencia');
  assert.equal(selectDe(body, 0).value, 'ignorar', '🔴 la sugerencia se aplicó SOLA');
  assert.equal(peticiones.filter((p) => p.ruta === '/import/analizar').length, 1, '🔴 se recalculó sin que nadie tocara nada');
  await sug[0].onclick();
  await espera();
  assert.equal(selectDe(body, 0).value, 'nombre');
  assert.equal(peticiones.filter((p) => p.ruta === '/import/analizar').at(-1).cuerpo.mapeo.columnas[0], 'nombre');
  assert.equal(body.querySelectorAll('.imp-sugerencia').length, 0, 'elegida, la sugerencia ya no se ofrece');
});

test('SCRUM-1905b · ③ sin cerebro (producción: «ninguno») no se pinta ningún ✦', async () => {
  const { body } = await abrir(COMUNIDADES);
  assert.equal(body.querySelectorAll('.imp-sugerencia').length, 0);
  assert.equal(body.querySelector('.imp-leyenda-ia'), null);
  assert.equal(body.querySelectorAll('.ia-procedencia').length, 0);
});

// ═════════════════════════════════════════════════════════════════════════════════════════════
// ④ RECUENTO SIEMPRE VERAZ: una respuesta vieja no pisa a la nueva; recalculando no se ejecuta
// ═════════════════════════════════════════════════════════════════════════════════════════════
test('SCRUM-1905b · ④ dos reasignaciones seguidas con la primera LENTA: manda la última', async () => {
  let n = 0;
  const { body } = await abrir(COMUNIDADES, {
    retraso: (ruta, cuerpo) => (ruta === '/import/analizar' && cuerpo.mapeo && ++n === 1 ? 120 : 0),
  });
  const s = selectDe(body, 0);
  s.value = 'notas'; s.disparar('change');
  await pausa(5);
  s.value = 'nombre'; s.disparar('change');
  await espera();
  const propuesto = await planDelMotor(COMUNIDADES);
  const columnas = [...propuesto.mapeo.columnas]; columnas[0] = 'nombre';
  const bueno = await planDelMotor(COMUNIDADES, { filaCabecera: propuesto.mapeo.filaCabecera, columnas });
  assert.equal(texto(body.querySelector('#imp-recuento')), fraseRecuento(bueno.recuento), '🔴 la respuesta vieja pisó a la nueva');
});

test('SCRUM-1905b · ④ mientras recalcula, se DICE y no se puede ejecutar (aunque el plan viejo tuviera importables)', async () => {
  let n = 0;
  const { body, peticiones } = await abrir(COMUNIDADES, {
    retraso: (ruta, cuerpo) => (ruta === '/import/analizar' && cuerpo.mapeo && ++n === 2 ? 120 : 0),
  });
  // Se parte de 5 importables y el botón ACTIVO, y el cambio lento CONSERVA el Nombre: así lo que
  // desactiva el botón es el recálculo, no un 0 ni la falta de Nombre.
  await elegir(body, 0, 'nombre');
  const btn = body.querySelector('#imp-importar');
  assert.equal(btn.disabled, false, 'CONTROL: con 5 importables el botón está activo');
  const s = selectDe(body, 1);
  s.value = 'notas'; s.disparar('change');
  await pausa(5);
  // `textoDeNodo`: el mini-DOM no agrega `textContent` de los hijos (el navegador sí).
  assert.match(textoDeNodo(body.querySelector('#imp-recuento')), /Recalculando…/, '🔴 no se dice que se está recalculando');
  assert.equal(btn.disabled, true, '🔴 se puede ejecutar mientras el recuento está viejo');
  await btn.onclick();
  assert.equal(peticiones.filter((p) => p.ruta === '/import/ejecutar').length, 0, '🔴 se ejecutó con el recuento viejo');
  await espera();
  assert.equal(btn.disabled, false, 'al llegar el recálculo, el botón vuelve');
});

// ═════════════════════════════════════════════════════════════════════════════════════════════
// ⑤ ERRORES por código, con los textos firmados
// ═════════════════════════════════════════════════════════════════════════════════════════════
test('SCRUM-1905b · ⑤ 409 fichero_distinto al ejecutar → su texto y el botón vuelve', async () => {
  const { body } = await abrir(COMUNIDADES, {
    fallo: (ruta) => (ruta === '/import/ejecutar' ? { status: 409, body: { error: 'fichero_distinto' } } : null),
  });
  await elegir(body, 0, 'nombre');
  const btn = body.querySelector('#imp-importar');
  await btn.onclick();
  await espera();
  assert.equal(texto(body.querySelector('#imp-alert')), 'El archivo ha cambiado desde la vista previa. Vuelve a subirlo.');
  assert.equal(btn.disabled, false);
  assert.equal(texto(btn), 'Importar 5 clientes');
});

test('SCRUM-1905b · ⑤ demasiadas_filas al analizar → su texto con el máximo', async () => {
  const srv = servidor({ fallo: () => ({ status: 400, body: { error: 'demasiadas_filas', max: 5000 } }) });
  const { ctx } = cargarDashboard(RAIZ, { red: srv.red, rol: 'admin' });
  ctx.abrirImportadorVistaPrevia();
  const body = ctx.document.body;
  body.querySelector('#imp-pegar').value = 'Nombre;Teléfono\nAna;612345678';
  await body.querySelector('#imp-seguir').onclick();
  await espera();
  assert.equal(texto(body.querySelector('#imp-alert')), 'El archivo tiene más de 5000 filas. Pártelo en varios.');
});

/** Lo que dice la alerta cuando /analizar contesta ese error. */
async function avisoAlAnalizar(error) {
  const srv = servidor({ fallo: () => ({ status: 400, body: { error } }) });
  const { ctx } = cargarDashboard(RAIZ, { red: srv.red, rol: 'admin' });
  ctx.abrirImportadorVistaPrevia();
  const body = ctx.document.body;
  body.querySelector('#imp-pegar').value = 'Nombre;Teléfono\nAna;612345678';
  await body.querySelector('#imp-seguir').onclick();
  await espera();
  return texto(body.querySelector('#imp-alert'));
}

test('SCRUM-2050f · ⑤ formato_no_admitido al analizar → su texto, que dice qué hacer', async () => {
  assert.equal(await avisoAlAnalizar('formato_no_admitido'), 'Este archivo no lo podemos leer. Guárdalo como Excel (.xlsx) o CSV y vuelve a subirlo.');
});

test('SCRUM-2050f · ⑤ fichero_ilegible al analizar → su texto, que dice qué hacer', async () => {
  assert.equal(await avisoAlAnalizar('fichero_ilegible'), 'No hemos podido leer el archivo. Ábrelo en Excel, guárdalo otra vez y vuelve a subirlo.');
});

// ═════════════════════════════════════════════════════════════════════════════════════════════
// ⑥ EL ENGANCHE: «Importar» de Clientes abre ESTA pantalla (excepción de carril, SCRUM-1905)
// ═════════════════════════════════════════════════════════════════════════════════════════════
test('SCRUM-1905b · ⑥ el botón «Importar» de Clientes abre la vista previa', () => {
  const fuente = fs.readFileSync(path.join(RAIZ, 'public/dashboard/js/customersView.js'), 'utf8');
  assert.match(fuente, /importBtn\.addEventListener\("click", abrirImportadorVistaPrevia\)/,
    '🔴 el botón «Importar» sigue abriendo el modal viejo (sin vista previa)');
});
