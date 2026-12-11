// SCRUM-1949 · EL BANCO DEL IMPORTADOR, DENTRO DEL REPO Y CONTRA EL MOTOR REAL.
//
// Hasta el 4-dic-2026 el banco vivía fuera de git y medía una COPIA de laboratorio (`v4.mjs`), no
// `motor.ts` (AUDITORIA-IA-4DIC §R1). Este módulo es el instrumento: lee los holdouts congelados de
// `tests/fixtures/banco-ia-importador/`, los pasa por `leerFichero` + `analizar` + `planConMapeo` de
// `dist/` (el código que corre en producción) y los puntúa con el corrector del banco.
//
// Lo usa `tests/scrum1949-banco-ia-importador.test.mjs`. No escribe NADA: ni base ni ficheros.
//
// 🔴 DATOS 100 % SINTÉTICOS (cabecera de cada holdout). Nunca entra aquí nada del PILOTO-1: el repo
// es público. Y nada de esto toca la base: son funciones puras, así que los teléfonos de rango real
// de los holdouts no pueden acabar en un cron (el riesgo que vigila SCRUM-262).
//
// DOS ADAPTACIONES DECLARADAS respecto del banco de fuera (las dos son del INSTRUMENTO o de la
// ENTRADA, ninguna toca un esperado a favor del motor):
//   ① Teléfonos: el motor los guarda como `34600…` (forma de SCRUM-884, sin `+`) y los esperados del
//      banco llevan `+34600…`. El corrector compara sin el `+` inicial. Sin esto, cada móvil bien leído
//      contaría como fallo de formato.
//   ② Variante `nifValido`: los NIF de relleno de los holdouts (`00000001A`) tienen la letra MAL, y el
//      motor rechaza la fila entera por `nif_no_valido`. La variante recalcula la letra o el dígito de
//      control de cada NIF/NIE/CIF de relleno, en la tabla Y en el esperado, para medir el motor con
//      NIF que un fichero de verdad traería. La variante `talCual` mide los bytes congelados sin tocar.

import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { leerFichero, analizar, planConMapeo, mapeoValido, telefonosDe, ROLES } from '../dist/modules/system/domain/importadorClientes/motor.js';
import { crearCerebro } from '../dist/core/cerebro/cerebro.js';
import { validarNifEspanol, normalizarNif } from '../dist/core/validation/nifEspanol.js';

export const DIR = new URL('./fixtures/banco-ia-importador/', import.meta.url);

/**
 * Los juegos, con el sha256 con el que se congelaron fuera del repo (H4a y H4b: el que dejó escrito
 * `resultados/h4-runner-congelado.txt` el 3-dic al recibirlos). Si un byte cambia, el banco no mide.
 */
export const JUEGOS = [
  { id: 'H', fichero: 'holdout.mjs', sha256: '32522324d1a1e8fca75dc9e5d5989f4b9e99e460cc29bc1b579110a62d2e4b2f' },
  { id: 'H2', fichero: 'holdout2.mjs', sha256: '2916c13735bb368046bfa50cd5fb7430937468a1dfc29b9a14f6ebc2334efc19' },
  { id: 'H3a', fichero: 'holdout3a.mjs', sha256: 'd1424dc574b98090c5c86b01659c060ab2871de56356bd4ea3f11b7d432e7677' },
  { id: 'H3b', fichero: 'holdout3b.mjs', sha256: '12483db9e42f6df324f8011477354528cb258cc05be0ff26a878ed747654fa6f' },
  { id: 'H4a', fichero: 'holdout4a.mjs', sha256: 'd4fcd42b6b652b76c01096ddf6506ccf7705e4487b744795fee7efc03797c6f0' },
  { id: 'H4b', fichero: 'holdout4b.mjs', sha256: '875414354310ffb3fbcf407f0fba43da8523d5ed923d748e691cbb34cb019e44',
    xlsx: 'holdout4b.xlsx', sha256Xlsx: 'c1042d1c693080cbac547b29d90052ba4b2d5558c26e34e1a1ab4d2b2a043695' },
];
/** Los que cuentan para la cifra del REGISTRO del cerebro: el último ciego, H4 (SCRUM-1879 c.23167). */
export const JUEGOS_DEL_REGISTRO = ['H4a', 'H4b'];
export const VARIANTES = ['talCual', 'nifValido'];

export const sha256 = (b) => createHash('sha256').update(b).digest('hex');

// ── El corrector: el de `hibrido/v4.mjs` (copia literal de `hibrido.mjs`), con la adaptación ① ──
export const CAMPOS = ['name', 'mobile', 'phone', 'email', 'taxId', 'billingAddress', 'billingPostalCode', 'billingCity'];
const sinTildes = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '');
const nstr = (s) => { if (s == null) return null; const r = sinTildes(s).toLowerCase().replace(/[^a-z0-9]/g, ''); return r || null; };
const ntel = (s) => { if (s == null) return null; const r = String(s).replace(/\s/g, '').replace(/^\+/, ''); return r || null; };
const nmail = (s) => { if (s == null) return null; const r = String(s).trim().toLowerCase(); return r || null; };
const CMP = { name: nstr, mobile: ntel, phone: ntel, email: nmail, taxId: nstr, billingAddress: nstr, billingPostalCode: nstr, billingCity: nstr };

// ── SCRUM-1956d (S3) · CON QUÉ FILA SE EMPAREJA CADA ESPERADO ──
// Hasta el 11-dic-2026 era «nombre igual y, si no, una SUBCADENA del otro», esperado a esperado: así
// «Comunidad De Propietarios…» (antes en la lista) se quedaba la fila «Ríos» de Juan Pablo Ríos, porque
// `propietarios` contiene `rios` (8 puntos de H con la cinta; SCRUM-1956). Ahora, en dos pasadas:
//   ① nombre IGUAL, para todos los esperados antes que nada (lo exacto no se lo quita lo aproximado);
//   ② para los que quedan, las PALABRAS de un nombre salen enteras y SEGUIDAS en el otro («Molina Vidal»
//      dentro de «Antonio Molina Vidal»). Es un subconjunto de la subcadena de antes: no empareja nada
//      que antes no emparejara. El exacto a secas no vale: deja ciegos los nombres que llegan solo con
//      los apellidos (6 pares del banco). Lo atan los casos de `scrum1956d-corrector-exacto`.
const palabras = (s) => (s == null ? [] : sinTildes(s).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean));
/** ¿Las palabras `a` salen enteras y seguidas dentro de `b`? */
function contenidas(a, b) {
  if (a.length === 0 || a.length > b.length) return false;
  for (let i = 0; i + a.length <= b.length; i++) if (a.every((p, k) => b[i + k] === p)) return true;
  return false;
}
function casanPorPalabras(a, b) {
  return contenidas(a, b) || contenidas(b, a);
}
/** Para cada esperado, el índice de su fila en `nombres` (o -1). Una fila no se da dos veces. */
export function empareja(esperado, nombres) {
  const usadas = new Set(); const fila = esperado.map(() => -1);
  const exactos = true;
  if (exactos) esperado.forEach((esp, e) => {
    const k = nstr(esp.name); if (!k) return;
    const i = nombres.findIndex((n, j) => !usadas.has(j) && nstr(n) === k);
    if (i >= 0) { usadas.add(i); fila[e] = i; }
  });
  esperado.forEach((esp, e) => {
    if (fila[e] >= 0) return;
    const k = nstr(esp.name), a = palabras(esp.name);
    const i = nombres.findIndex((n, j) => !usadas.has(j) && nstr(n) && (nstr(n) === k || casanPorPalabras(a, palabras(n))));
    if (i >= 0) { usadas.add(i); fila[e] = i; }
  });
  return fila;
}

export function corrige(esperado, clientes) {
  const filas = Array.isArray(clientes) ? clientes : [];
  const pareja = empareja(esperado, filas.map((f) => f?.name));
  let ok = 0; const fallos = [];
  esperado.forEach((esp, e) => {
    const i = pareja[e];
    if (i < 0) { fallos.push(`${esp.name}: FILA AUSENTE`); return; }
    for (const c of CAMPOS) { const a = CMP[c](filas[i][c]), b = CMP[c](esp[c]); if (a === b) ok++; else fallos.push(`${esp.name}.${c}: «${filas[i][c]}» ≠ «${esp[c]}»`); }
  });
  const sobrantes = filas.length - pareja.filter((i) => i >= 0).length;
  return { ok, total: esperado.length * CAMPOS.length, sobrantes, fallos };
}

// ── Adaptación ②: NIF de relleno con su control bien calculado ──
const LETRAS_DNI = 'TRWAGMYFPDXBNJZSQVHLCKE';
function controlCif(letra, siete) {
  let suma = 0;
  siete.split('').map(Number).forEach((x, i) => { if (i % 2 === 0) { const y = x * 2; suma += Math.floor(y / 10) + (y % 10); } else suma += x; });
  const c = (10 - (suma % 10)) % 10;
  return 'NPQRSW'.includes(letra) ? 'JABCDEFGHI'[c] : String(c);
}
/** Recalcula el control de cada NIF/NIE/CIF que aparezca como palabra suelta. Lo demás, intacto. */
export function nifConControl(texto) {
  return String(texto)
    .replace(/\b(\d{8})[A-Za-z]\b/g, (_, d) => `${d}${LETRAS_DNI[Number(d) % 23]}`)
    .replace(/\b([XYZxyz])(\d{7})[A-Za-z]\b/g, (_, l, d) => `${l.toUpperCase()}${d}${LETRAS_DNI[Number(`${'XYZ'.indexOf(l.toUpperCase())}${d}`) % 23]}`)
    .replace(/\b([ABCDEFGHJNPQRSUVWabcdefghjnpqrsuvw])(\d{7})[0-9A-Ja-j]\b/g, (_, l, d) => `${l.toUpperCase()}${d}${controlCif(l.toUpperCase(), d)}`);
}
export const nifEsValido = (s) => { const n = normalizarNif(String(s ?? '')); return n !== '' && validarNifEspanol(n).valido; };

// ── Carga ──
export async function cargarJuegos() {
  const out = [];
  for (const j of JUEGOS) {
    const url = new URL(j.fichero, DIR);
    const bytesMjs = readFileSync(url);
    const mod = await import(url.href);
    const bytes = j.xlsx ? readFileSync(new URL(j.xlsx, DIR)) : Buffer.from(mod.H_CSV, 'utf8');
    out.push({ ...j, shaMedido: sha256(bytesMjs), shaMedidoXlsx: j.xlsx ? sha256(bytes) : null, bytes, esperado: mod.H_ESPERADO });
  }
  return out;
}
export function cargarCintas() {
  return JSON.parse(readFileSync(new URL('cintas-qwen.json', DIR), 'utf8'));
}
export function cargarAncla() {
  return JSON.parse(readFileSync(new URL('ancla.json', DIR), 'utf8'));
}

// ── Medida ──
const clientesDe = (plan) => plan.filas.filter((f) => f.estado === 'importar').map((f) => f.cliente);
const RE_CORREO = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/;
// ── SCRUM-1956o (S5) · EL SILENCIO, POR MOTIVO, Y SIN CONTAR UN DUPLICADO BIEN DETECTADO ──
//
// Hasta el 11-dic-2026 `perdidasEnSilencio` contaba TODA fila IGNORADA con un dato de contacto, también la
// `duplicada_en_el_fichero`, que la vista previa enseña («Repetida en el archivo») y cuyo contacto entra por
// la fila de la que es copia: detectar bien un duplicado sumaba una «pérdida» (H5d daba 1; hallazgo de S1 en
// el registro de SCRUM-1956n). Ahora una ignorada con contacto CUENTA salvo que sea una duplicada CUBIERTA:
//   · ninguna fila importada comparte un contacto con ella          → cuenta  `duplicada_en_el_fichero:apunta_a_nada`
//   · alguna lo comparte, pero ninguna trae TODOS sus contactos     → cuenta  `duplicada_en_el_fichero:contacto_que_no_entra`
//   · una fila importada trae todos sus contactos                    → NO cuenta `duplicada_en_el_fichero:cubierta`
// Cualquier otro motivo con contacto cuenta, con su motivo. «Con contacto» es el mismo predicado de antes.
// Lo atan los casos de `tests/scrum1956o-silencio-por-motivo.test.mjs`.
const conContacto = (fila) => fila.some((c) => RE_CORREO.test(c) || telefonosDe(c).length > 0 || c.split(/\s+/).some(nifEsValido));
/** Los contactos de una fila CRUDA, como claves comparables (la duplicada sale del motor con `cliente: null`). */
const contactosDeLaFila = (fila) => fila.flatMap((c) => [
  ...[...String(c).matchAll(new RegExp(RE_CORREO.source, 'g'))].map((m) => `correo:${m[0].toLowerCase()}`),
  ...telefonosDe(String(c)).map((t) => `tel:${t.numero}`),
  ...String(c).split(/\s+/).filter(nifEsValido).map((n) => `nif:${normalizarNif(n)}`),
]);
/** Los contactos con los que entra un cliente importado, con las mismas claves. */
const contactosDelCliente = (cl) => [
  cl?.mobile && `tel:${cl.mobile}`, cl?.phone && `tel:${cl.phone}`,
  cl?.email && `correo:${String(cl.email).toLowerCase()}`, cl?.taxId && `nif:${normalizarNif(cl.taxId)}`,
].filter(Boolean);
/**
 * Las filas IGNORADAS con un dato de contacto, por motivo: `cuentan` son pérdidas en silencio; `noCuentan`,
 * las duplicadas cuyo contacto entra por una fila importada. Solo recuentos: ni filas ni valores.
 */
export function silencioPorMotivo(tabla, plan) {
  const importadas = plan.filas.filter((f) => f.estado === 'importar').map((f) => new Set(contactosDelCliente(f.cliente)));
  const cuentan = {}, noCuentan = {};
  const suma = (o, k) => { o[k] = (o[k] ?? 0) + 1; };
  for (const f of plan.filas) {
    if (f.estado !== 'ignorada') continue;
    const cruda = tabla.filas[f.fila - 1] ?? [];
    if (!conContacto(cruda)) continue;
    if (f.motivo !== 'duplicada_en_el_fichero') { suma(cuentan, String(f.motivo)); continue; }
    const suyos = contactosDeLaFila(cruda);
    const apuntadas = importadas.filter((s) => suyos.some((k) => s.has(k)));
    if (apuntadas.length === 0) suma(cuentan, 'duplicada_en_el_fichero:apunta_a_nada');
    else if (!apuntadas.some((s) => suyos.every((k) => s.has(k)))) suma(cuentan, 'duplicada_en_el_fichero:contacto_que_no_entra');
    else suma(noCuentan, 'duplicada_en_el_fichero:cubierta');
  }
  return { cuentan, noCuentan };
}
/** Las filas IGNORADAS (no rechazadas: nadie las enseña como error) con un dato de contacto que no entra. */
export function perdidasEnSilencio(tabla, plan) {
  return Object.values(silencioPorMotivo(tabla, plan).cuentan).reduce((s, n) => s + n, 0);
}
const objetivo = (n) => n.ok - 8 * n.sobrantes;

// ── SCRUM-1956 (S3) · EL DESGLOSE POR CAUSA de los puntos que pierde el importador ──
//
// `corrige` dice CUÁNTOS puntos se pierden; esto dice POR QUÉ, con una causa por punto perdido, de
// modo que la suma de las causas es EXACTAMENTE `total − ok` (lo exige scrum1956). Empareja con el
// mismo `empareja` que `corrige` y además sabe de qué fila del plan salió cada cliente,
// para mirar la fila CRUDA del fichero y el rol de cada columna.
//
// Las causas (claves estables; las de fila valen los 8 puntos del cliente, las de campo, 1):
//   fila:<estado>:<motivo>          la fila está en el fichero y el motor NO la importa (su motivo)
//   fila:importada_sin_emparejar     la fila se importa pero con un nombre que no casa con el esperado
//   fila:su_fila_la_tomo_otro        su fila se importó, pero el corrector se la dio a OTRO esperado
//                                    (dos esperados casan con la misma fila: «Ana Ríos» y «Juan Ríos»
//                                    con la fila «Ríos»; hasta SCRUM-1956d también por subcadena)
//   fila:no_esta_en_el_fichero       ninguna fila del fichero trae el nombre ni un dato del cliente
//   campo:columna_<rol>              el dato está en la fila, en una columna con ese rol, y el campo sale vacío
//   campo:no_esta_en_la_fila         el campo sale vacío y el dato no aparece en la fila
//   campo:en_otro_campo              el campo trae el valor que se esperaba en OTRO campo del cliente
//   campo:valor_distinto             el campo trae un valor, y no es el esperado ni el de otro campo
//   campo:sobrante                   el campo trae un valor donde se esperaba vacío
// Son exhaustivas por construcción: cada punto perdido cae en una y sólo una.
const digitos = (s) => String(s ?? '').replace(/\D/g, '');
/** ¿La celda trae el valor esperado de `campo`? (contiene, no igual: una celda puede llevar más cosas) */
function celdaTrae(celda, campo, valor) {
  if (valor == null || celda == null || celda === '') return false;
  if (campo === 'mobile' || campo === 'phone') {
    const d = digitos(valor).replace(/^34(?=\d{9}$)/, '');
    return d.length >= 6 && digitos(celda).includes(d);
  }
  if (campo === 'email') return String(celda).toLowerCase().includes(String(valor).trim().toLowerCase());
  const v = nstr(valor), c = nstr(celda);
  return !!v && !!c && c.includes(v);
}
/** La fila cruda (índice 1-based del fichero) que lleva al cliente esperado, o null. Salta las que
 *  ya dieron un cliente emparejado (`ocupadas`): si no, un duplicado se leería como la primera. */
function filaDelEsperado(tabla, esp, ocupadas) {
  const libre = (i) => !ocupadas.has(i + 1);
  const k = nstr(esp.name);
  const i = tabla.filas.findIndex((f, n) => libre(n) && k && nstr(f.join('')) && nstr(f.join('')).includes(k));
  if (i >= 0) return i + 1;
  for (const c of ['email', 'taxId', 'mobile', 'phone']) {
    if (esp[c] == null) continue;
    const j = tabla.filas.findIndex((f, n) => libre(n) && f.some((celda) => celdaTrae(celda, c, esp[c])));
    if (j >= 0) return j + 1;
  }
  return null;
}
/**
 * Desglosa por causa los puntos que pierde `plan` contra `esperado`. Devuelve `{ ok, total, perdidos,
 * causas }`, con `ok`/`total` calculados igual que `corrige` y `perdidos === Σ causas === total − ok`.
 */
export function desglosa(esperado, tabla, plan) {
  const importadas = plan.filas.filter((f) => f.estado === 'importar');
  let ok = 0; const causas = {};
  const suma = (clave, n) => { causas[clave] = (causas[clave] ?? 0) + n; };
  // El MISMO emparejamiento que `corrige` (SCRUM-1956d): si no, el `ok` de los dos no cuadraría.
  const pareja = empareja(esperado, importadas.map((f) => f.cliente?.name));
  // Las filas que ya dieron un cliente emparejado, TODAS (también las que empareja un esperado posterior).
  const ocupadas = new Set(pareja.filter((i) => i >= 0).map((i) => importadas[i].fila));
  for (const [e, esp] of esperado.entries()) {
    const i = pareja[e];
    if (i < 0) {
      const n = filaDelEsperado(tabla, esp, ocupadas);
      const fp = n == null ? null : plan.filas.find((f) => f.fila === n);
      if (!fp && filaDelEsperado(tabla, esp, new Set()) != null) suma('fila:su_fila_la_tomo_otro', CAMPOS.length);
      else if (!fp) suma('fila:no_esta_en_el_fichero', CAMPOS.length);
      else if (fp.estado === 'importar') suma('fila:importada_sin_emparejar', CAMPOS.length);
      else suma(`fila:${fp.estado}:${fp.motivo}`, CAMPOS.length);
      continue;
    }
    const fp = importadas[i], cli = fp.cliente, cruda = tabla.filas[fp.fila - 1] ?? [];
    for (const c of CAMPOS) {
      const a = CMP[c](cli[c]), b = CMP[c](esp[c]);
      if (a === b) { ok++; continue; }
      if (b == null) { suma('campo:sobrante', 1); continue; }
      if (a == null) {
        const j = cruda.findIndex((celda) => celdaTrae(celda, c, esp[c]));
        suma(j < 0 ? 'campo:no_esta_en_la_fila' : `campo:columna_${plan.mapeo.columnas[j] ?? 'fuera_de_la_tabla'}`, 1);
        continue;
      }
      const deOtro = CAMPOS.some((o) => o !== c && esp[o] != null && CMP[o](esp[o]) === CMP[o](cli[c]));
      suma(deOtro ? 'campo:en_otro_campo' : 'campo:valor_distinto', 1);
    }
  }
  const total = esperado.length * CAMPOS.length;
  return { ok, total, perdidos: Object.values(causas).reduce((s, n) => s + n, 0), causas };
}

/** La mejor nota alcanzable con UNA edición de la vista previa (oráculo exhaustivo, como `h4.mjs`). */
function mejorConUnaEdicion(tabla, m0, esperado, n0) {
  let mejor = { n: n0, edicion: null };
  const prueba = (m, edicion) => {
    if (!mapeoValido(tabla, m)) return;
    const n = corrige(esperado, clientesDe(planConMapeo(tabla, m)));
    if (objetivo(n) > objetivo(mejor.n)) mejor = { n, edicion };
  };
  m0.columnas.forEach((r, j) => { for (const rol of ROLES) if (rol !== r) prueba({ ...m0, columnas: m0.columnas.map((x, k) => (k === j ? rol : x)) }, `c${j} → ${rol}`); });
  for (const c of [null, ...Array.from({ length: Math.min(tabla.filas.length, 21) }, (_, i) => i + 1)]) {
    if (c !== m0.filaCabecera) prueba({ ...m0, filaCabecera: c }, `cabecera → ${c}`);
  }
  return mejor;
}

/**
 * Mide UN juego en UNA variante. Devuelve las cifras que se anclan (`cifras`) y el detalle para el
 * mensaje de fallo. `cinta` = el mapeo que contestó Qwen, servido por el adaptador «falso».
 */
export async function medirJuego(juego, variante, cinta) {
  let tabla = await leerFichero(juego.bytes);
  let esperado = juego.esperado;
  if (variante === 'nifValido') {
    tabla = { ...tabla, filas: tabla.filas.map((f) => f.map(nifConControl)) };
    esperado = esperado.map((e) => ({ ...e, taxId: e.taxId == null ? e.taxId : nifConControl(e.taxId) }));
  }
  // 0 ediciones: lo que propone el motor de producción (adaptador «ninguno»).
  const plan = await analizar(tabla, { cerebro: crearCerebro() });
  const n0 = corrige(esperado, clientesDe(plan));
  const uno = mejorConUnaEdicion(tabla, plan.mapeo, esperado, n0);
  // La cinta: el mismo análisis con el cerebro contestando lo que contestó Qwen.
  const columnasCinta = Object.fromEntries(cinta.columnas.map((r, j) => [`c${j}`, r]));
  const conCinta = await analizar(tabla, { cerebro: crearCerebro({ adaptador: 'falso', guion: { 'importador.mapeo_columnas': { salida: { filaCabecera: cinta.filaCabeceraV4, columnas: columnasCinta } } } }) });
  const aceptadas = conCinta.columnas.filter((c) => c.sugerencia);
  const mapeoCinta = { ...conCinta.mapeo, columnas: conCinta.columnas.map((c) => c.sugerencia?.rol ?? c.rol) };
  const planCinta = mapeoValido(tabla, mapeoCinta) ? planConMapeo(tabla, mapeoCinta) : null;
  const nCinta = planCinta ? corrige(esperado, clientesDe(planCinta)) : { ok: 0, total: n0.total, sobrantes: 0, fallos: ['mapeo con la cinta: no válido'] };
  // SCRUM-1956g · La otra mitad de la métrica DOBLE: aceptando SOLO las sugerencias sin `discrepa`.
  const mapeoSinDiscrepa = { ...conCinta.mapeo, columnas: conCinta.columnas.map((c) => (c.sugerencia && !c.sugerencia.discrepa ? c.sugerencia.rol : c.rol)) };
  const planSinDiscrepa = mapeoValido(tabla, mapeoSinDiscrepa) ? planConMapeo(tabla, mapeoSinDiscrepa) : null;
  return {
    cifras: {
      total: n0.total,
      puntos0: n0.ok, sobrantes0: n0.sobrantes, perdidasEnSilencio0: perdidasEnSilencio(tabla, plan),
      puntos1: uno.n.ok, sobrantes1: uno.n.sobrantes,
      puntosCinta: nCinta.ok, sobrantesCinta: nCinta.sobrantes, edicionesCinta: aceptadas.length,
    },
    detalle: {
      ncol: plan.ncol, ncolCinta: cinta.columnas.length, mapeo: plan.mapeo, edicion1: uno.edicion,
      cerebroCinta: conCinta.cerebro, fallos0: n0.fallos, recuento: plan.recuento,
      // SCRUM-1956o: `perdidasEnSilencio0`, por motivo, con las duplicadas que no cuentan aparte. No se ancla.
      silencio0: silencioPorMotivo(tabla, plan),
      // SCRUM-1956: el POR QUÉ de los puntos perdidos, sin 1 edición y aceptando la cinta. No se ancla
      // (va en `detalle`, no en `cifras`): lo que se ancla son los puntos; esto los explica.
      causas0: desglosa(esperado, tabla, plan),
      causasCinta: planCinta ? desglosa(esperado, tabla, planCinta) : { ok: 0, total: n0.total, perdidos: n0.total, causas: { 'cinta:mapeo_no_valido': n0.total } },
      // Ley ① del motor: con cerebro o sin él, el MAPEO y las FILAS son los mismos.
      mismoPlanConCinta: JSON.stringify({ m: conCinta.mapeo, f: conCinta.filas }) === JSON.stringify({ m: plan.mapeo, f: plan.filas }),
      // SCRUM-1956g: la métrica doble y QUÉ sugirió el modelo en cada columna que conservó el motor. No se ancla.
      puntosCintaSinDiscrepa: planSinDiscrepa ? corrige(esperado, clientesDe(planSinDiscrepa)).ok : 0,
      sugerenciasCinta: conCinta.columnas.filter((c) => c.sugerencia)
        .map((c) => ({ indice: c.indice, cabecera: c.cabecera, rol: c.rol, origen: c.origen, sugerido: c.sugerencia.rol, discrepa: c.sugerencia.discrepa })),
    },
  };
}

/** Todo el banco: juegos × variantes, con su población. */
export async function medirBanco() {
  const juegos = await cargarJuegos();
  const cintas = cargarCintas();
  const res = {};
  for (const v of VARIANTES) {
    res[v] = {};
    for (const j of juegos) res[v][j.id] = await medirJuego(j, v, cintas.juegos[j.id]);
  }
  return { juegos, cintas, res };
}

/**
 * La proporción del registro: puntos ACEPTANDO las sugerencias de la cinta sobre H4, tal cual, exacta.
 * SCRUM-1950 ④: es la métrica del umbral (`puntos_aceptando_sugerencias`). Hasta entonces eran los
 * puntos con 0 ediciones, que el modelo no puede mover (el plan es el mismo con y sin cerebro). Sin
 * redondeo: la válvula exige `acierto === aciertos / de`.
 */
export function aciertoDelRegistro(res) {
  const s = (k) => JUEGOS_DEL_REGISTRO.reduce((a, id) => a + res.talCual[id].cifras[k], 0);
  return s('puntosCinta') / s('total');
}
