#!/usr/bin/env node
// SCRUM-1987 (S5) · El examen de `gasto.leer_ticket`: corrector, autoprueba y la medida de lo que hay en la máquina.
//
// NO es el lector. Corrige lo que devuelva un lector, sea cual sea, contra docs/cerebro/examenes/gasto.leer_ticket/.
//
//   node scripts/examen-ticket/examen.mjs --autoprueba
//        El corrector, contra sí mismo: respuestas perfectas → 24/24; cada campo estropeado → ese caso cae; sin
//        respuesta → cuenta como fallo, no se salta. Sale 0 si el corrector distingue todo, 1 si no.
//   node scripts/examen-ticket/examen.mjs --respuestas <fichero.json>
//        Corrige un fichero { "caso-01": {proveedor, nif, fecha, base, iva:[{tipo,base,cuota}], total}, … }.
//   node scripts/examen-ticket/examen.mjs --maquina [--salida <fichero.json>] [--sin-sonda]
//        Pregunta a Ollama (SOLO en 127.0.0.1; nada de fuera) qué modelos hay y si leen imágenes. Al que lee
//        imágenes le pasa el banco entero; al que no, UNA sonda con caso-01 para dejar escrito qué hace (no la
//        corrige como nota: un modelo que no recibe la imagen no tiene nota, tiene «no lee imágenes»).
//   … --maquina --modelo <nombre> [--think true|false]        (SCRUM-1987c)
//        Solo ese modelo (los demás no reciben nada) y descargado al acabar. `--think` lo pasa en cada pregunta; sin
//        él, el modo por defecto del modelo. Cada caso deja su tiempo y los campos que falla en --salida.
//   … --maquina --modelo <nombre> [--sin-razonar] [--ctx N] [--max-salida N] [--hilos N (por defecto 3)] [--pregunta v1…v6]        (SCRUM-1987d)
//        Un ajuste cada uno; sin ninguno, la pregunta es la de siempre. --sin-razonar es SOLO para qwen3-vl.
//   … [--banco <dir>] [--solo caso-07,caso-15]
//        Otro banco (pintar.mjs --semilla), o solo unos casos: entonces la población es la de esos casos, y lo dice.
//
// Salidas: 0 medido · 1 corrector roto (autoprueba) · 2 CIEGO (banco incompleto o huella distinta, o Ollama no
// contesta): «no pude mirar» nunca sale como un 0.
//
// Un caso está BIEN solo si los seis campos están bien («ticket entero bien, sin editar»: la métrica
// `tickets_leidos_sin_editar` del registro). Se informa también campo a campo, porque el dato útil para mejorar el
// lector es cuál falla.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const DIR_BANCO = 'docs/cerebro/examenes/gasto.leer_ticket';
export const CAMPOS = ['proveedor', 'nif', 'fecha', 'base', 'iva', 'total'];
const OLLAMA = 'http://127.0.0.1:11434';

// ── normalizar ──────────────────────────────────────────────────────────────────────────────────────────────
const sinAcentos = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
/** «Ferretería La Bisagra, S.L.» y «FERRETERIA LA BISAGRA SL» son el mismo proveedor. */
export function normProveedor(s) {
  return sinAcentos(s).toUpperCase().replace(/[^A-Z0-9Ñ ]+/g, ' ')
    .replace(/\b(S ?L ?U?|S ?A|S ?COOP)\s*$/, ' ').replace(/\s+/g, ' ').trim();
}
/** «ES-B12345674», «b 1234567 4» → «B12345674». */
export function normNif(s) {
  return String(s ?? '').toUpperCase().replace(/[\s.\-/]/g, '').replace(/^ES(?=[A-Z0-9]{9}$)/, '');
}
/** Importe: número o texto español («1.234,56»). null si no es un importe. */
export function normImporte(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v * 100) : null;
  if (typeof v !== 'string') return null;
  let s = v.replace(/[€\s]/g, '');
  if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  const n = Number(s);
  return s !== '' && Number.isFinite(n) ? Math.round(n * 100) : null;
}
const normIva = (iva) => Array.isArray(iva)
  ? iva.map((x) => `${Number(x?.tipo)}|${normImporte(x?.base)}|${normImporte(x?.cuota)}`).sort().join(';')
  : null;

/** Corrige UNA respuesta contra la buena. Devuelve { campos: {campo: bool}, entero: bool }. */
export function corregir(buena, dada) {
  const d = dada && typeof dada === 'object' ? dada : {};
  const campos = {
    proveedor: normProveedor(d.proveedor) !== '' && normProveedor(d.proveedor) === normProveedor(buena.proveedor),
    nif: normNif(d.nif) === normNif(buena.nif),
    fecha: typeof d.fecha === 'string' && d.fecha.trim() === buena.fecha,
    base: normImporte(d.base) !== null && normImporte(d.base) === normImporte(buena.base),
    iva: normIva(d.iva) !== null && normIva(d.iva) === normIva(buena.iva),
    total: normImporte(d.total) !== null && normImporte(d.total) === normImporte(buena.total),
  };
  return { campos, entero: CAMPOS.every((k) => campos[k]) };
}

// ── el banco ────────────────────────────────────────────────────────────────────────────────────────────────
/** Lee el banco y comprueba su huella. { ok, motivo?, casos:[{id, imagen, buena, clase, estado}] } */
export function leerBanco(dir = path.join(RAIZ, DIR_BANCO)) {
  const leer = (f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  let man;
  let resp;
  try { man = leer('manifiesto.json'); resp = leer('respuestas.json'); } catch (e) { return { ok: false, motivo: `no se puede leer el banco: ${e.message}`, casos: [] }; }
  const ids = Object.keys(resp).sort();
  const idsMan = man.casos.map((c) => c.id).sort();
  if (ids.join() !== idsMan.join()) return { ok: false, motivo: 'respuestas.json y manifiesto.json no tienen los mismos casos', casos: [] };
  if (man.poblacion !== ids.length) return { ok: false, motivo: `el manifiesto declara ${man.poblacion} casos y hay ${ids.length}`, casos: [] };
  const casos = [];
  for (const m of man.casos) {
    const f = path.join(dir, m.imagen);
    if (!fs.existsSync(f)) return { ok: false, motivo: `falta ${m.imagen}`, casos: [] };
    const h = crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
    if (h !== m.sha256) return { ok: false, motivo: `${m.imagen}: huella distinta de la del manifiesto`, casos: [] };
    casos.push({ id: m.id, imagen: f, buena: resp[m.id].respuesta, clase: resp[m.id].clase, estado: resp[m.id].estado });
  }
  return { ok: true, casos };
}

/** Corrige un juego entero. Un caso sin respuesta es un FALLO, y se cuenta. */
export function corregirJuego(casos, respuestas) {
  const porCampo = Object.fromEntries(CAMPOS.map((k) => [k, 0]));
  const filas = casos.map((c) => {
    const r = corregir(c.buena, respuestas?.[c.id]);
    for (const k of CAMPOS) if (r.campos[k]) porCampo[k]++;
    return { id: c.id, clase: c.clase, estado: c.estado, respondido: respuestas?.[c.id] != null, ...r };
  });
  return { poblacion: casos.length, enteros: filas.filter((f) => f.entero).length, sinRespuesta: filas.filter((f) => !f.respondido).length, porCampo, filas };
}

export function resumen(j) {
  const campos = CAMPOS.map((k) => `${k} ${j.porCampo[k]}/${j.poblacion}`).join(' · ');
  return `ENTEROS ${j.enteros}/${j.poblacion} (${((100 * j.enteros) / j.poblacion).toFixed(1)} %) · sin respuesta ${j.sinRespuesta} · ${campos}`;
}

// ── autoprueba: el corrector tiene que ver lo que sabemos que está ─────────────────────────────────────────────
const ESTROPEAR = {
  proveedor: (r) => ({ ...r, proveedor: r.proveedor + ' NORTE' }),
  nif: (r) => ({ ...r, nif: r.nif.slice(0, -1) + (r.nif.endsWith('0') ? '1' : '0') }),
  fecha: (r) => ({ ...r, fecha: r.fecha.slice(0, 8) + (r.fecha.endsWith('01') ? '02' : '01') }),
  base: (r) => ({ ...r, base: Math.round((r.base + 0.01) * 100) / 100 }),
  iva: (r) => ({ ...r, iva: r.iva.map((x, i) => (i === 0 ? { ...x, cuota: Math.round((x.cuota + 0.01) * 100) / 100 } : x)) }),
  total: (r) => ({ ...r, total: Math.round((r.total + 1) * 100) / 100 }),
};

export function autoprueba(casos) {
  const fallos = [];
  const perfectas = Object.fromEntries(casos.map((c) => [c.id, c.buena]));
  const j = corregirJuego(casos, perfectas);
  if (j.enteros !== casos.length) fallos.push(`perfectas → ${j.enteros}/${casos.length}, no ${casos.length}/${casos.length}`);
  // La misma respuesta escrita como la escribiría un lector: texto español, NIF con ES-, sufijo «S.L.».
  const c0 = casos[0];
  const comoTexto = { ...c0.buena, proveedor: c0.buena.proveedor.replace(/ SL$/, ', S.L.'), nif: `ES-${c0.buena.nif}`, total: c0.buena.total.toFixed(2).replace('.', ','), base: String(c0.buena.base) };
  if (!corregir(c0.buena, comoTexto).entero) fallos.push('la misma respuesta con formato español no se da por buena');
  for (const [campo, estropear] of Object.entries(ESTROPEAR)) {
    let vistos = 0;
    for (const c of casos) {
      const r = corregir(c.buena, estropear(c.buena));
      if (!r.entero && !r.campos[campo] && CAMPOS.filter((k) => k !== campo).every((k) => r.campos[k])) vistos++;
    }
    if (vistos !== casos.length) fallos.push(`campo ${campo} estropeado: el corrector lo ve en ${vistos}/${casos.length}`);
  }
  const vacio = corregirJuego(casos, {});
  if (vacio.enteros !== 0 || vacio.sinRespuesta !== casos.length) fallos.push('sin respuestas no da 0 enteros y N sin respuesta');
  return { ok: fallos.length === 0, fallos, controles: 3 + Object.keys(ESTROPEAR).length };
}

// ── la máquina: Ollama en 127.0.0.1 y nada más ─────────────────────────────────────────────────────────────────
const PREGUNTA = 'Eres un lector de tickets de gasto españoles. Lee la imagen del ticket y responde SOLO con un JSON: '
  + '{"proveedor": string, "nif": string, "fecha": "AAAA-MM-DD", "base": number, '
  + '"iva": [{"tipo": number, "base": number, "cuota": number}], "total": number}. Si no ves la imagen, responde {"sin_imagen": true}.';
// SCRUM-1987d · Cada versión añade UNA aclaración a la anterior, para saber qué arregla cada una. v1 es la de la primera
// nota y no se toca.
const SOBRE_PROVEEDOR = ' "proveedor" es el titular del NIF: su nombre COMPLETO tal como está impreso, aunque ocupe dos líneas. '
  + 'Si el ticket trae un nombre comercial arriba y más abajo una línea «Titular:», el proveedor es el titular, no el nombre comercial.';
const SOBRE_FECHA = ' La fecha del ticket va impresa como día-mes-año, y el año puede tener dos cifras: «09-04-25» es 2025-04-09.';
const SOBRE_BASE = ' "iva" lleva una entrada por cada tipo del desglose, y "tipo" es el porcentaje como número entero (21, 10, 4). '
  + '"base" es la SUMA de las bases de todos los tipos.';
const COPIAR = 'Eres un lector de tickets de gasto españoles. Lee la imagen del ticket y responde SOLO con un JSON: '
  + '{"proveedor": string, "nif": string, "fecha": string, "iva": [{"tipo": number, "base": number, "cuota": number}], "total": number}. '
  + 'Si no ves la imagen, responde {"sin_imagen": true}.' + SOBRE_PROVEEDOR
  + ' "fecha" se copia EXACTAMENTE como está impresa detrás de «FECHA:», sin cambiar el orden ni el año.'
  + ' "iva" lleva una entrada por cada tipo del desglose, y "tipo" es el porcentaje como número entero (21, 10, 4).';
export const PREGUNTAS = {
  v1: PREGUNTA,
  v2: PREGUNTA + SOBRE_PROVEEDOR,
  v3: PREGUNTA + SOBRE_PROVEEDOR + SOBRE_FECHA,
  v4: PREGUNTA + SOBRE_PROVEEDOR + SOBRE_FECHA + SOBRE_BASE,
  // v5 le quita al modelo lo que hacía mal (medido con v3 y v4: ve los números y los convierte mal). Copia la fecha como
  // está impresa y el desglose; la fecha en ISO y la suma de las bases las hace `interpretar`.
  v5: COPIAR,
  // v6: con v5, un «DTO. 10%» entre los artículos salía como una fila de IVA al 10 % (caso-05).
  v6: COPIAR + ' Solo cuentan los tipos impresos en ese desglose, con su base y su cuota: un descuento con porcentaje NO es un tipo de IVA.',
};

/** «25-11-26» → «2026-11-25». Lo que no es una fecha que exista vuelve como vino: no se arregla a ojo. */
function fechaIso(s) {
  const m = typeof s === 'string' && s.trim().match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})$/);
  if (!m) return s;
  const anio = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
  const real = new Date(Date.UTC(anio, Number(m[2]) - 1, Number(m[1])));
  if (real.getUTCMonth() !== Number(m[2]) - 1) return s;
  return real.toISOString().slice(0, 10);
}
function sumaDeBases(iva) {
  const bases = (Array.isArray(iva) ? iva : []).map((x) => normImporte(x?.base));
  if (bases.length === 0 || bases.some((b) => b === null)) return null;
  return bases.reduce((s, b) => s + b, 0) / 100;
}
/** Las preguntas que piden copiar y dejan las cuentas al código. */
const SE_INTERPRETA = new Set(['v5', 'v6']);
/** De lo que el modelo COPIA (v5, v6) a la respuesta del examen: la fecha en ISO y la base sumada del desglose. */
export function interpretar(r) {
  return r && typeof r === 'object' ? { ...r, fecha: fechaIso(r.fecha), base: sumaDeBases(r.iva) } : r;
}

async function ollama(servidor, ruta, cuerpo, ms) {
  const r = await fetch(servidor + ruta, cuerpo
    ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(ms) }
    : { signal: AbortSignal.timeout(ms) });
  const texto = await r.text();
  let json = null;
  try { json = JSON.parse(texto); } catch { /* lo dice el estado */ }
  return { estado: r.status, json, texto: texto.slice(0, 400) };
}

const extraerJson = (s) => { const m = String(s || '').match(/\{[\s\S]*\}/); try { return m ? JSON.parse(m[0]) : null; } catch { return null; } };

/** SCRUM-1987c · El cuerpo de UNA pregunta. `think` va SOLO si se pide (booleano); sin él, decide el modelo. */
export function cuerpoDePregunta(modelo, imagenB64, { think, sinRazonar, ctx, maxSalida, hilos, pregunta = 'v1' } = {}) {
  const texto = PREGUNTAS[pregunta];
  if (!texto) throw new Error(`no hay pregunta «${pregunta}» (hay: ${Object.keys(PREGUNTAS).join(', ')})`);
  const cuerpo = { model: modelo, prompt: texto, images: [imagenB64], stream: false, format: 'json', options: { temperature: 0 } };
  if (typeof think === 'boolean') cuerpo.think = think;
  if (ctx) cuerpo.options.num_ctx = ctx;
  if (maxSalida) cuerpo.options.num_predict = maxSalida;
  if (hilos) cuerpo.options.num_thread = hilos;
  if (sinRazonar) {
    // La plantilla de qwen3-vl en Ollama abre `<think>` siempre, y `think: false` solo esconde lo pensado (medido el
    // 23-dic: 24 de 24 tickets con razonamiento). En crudo la escribimos nosotros, con el bloque ya cerrado.
    cuerpo.raw = true;
    cuerpo.prompt = `<|im_start|>user\n[img-0]${texto}<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n`;
  }
  return cuerpo;
}

/** Un ticket que da error o no contesta en `plazoMs` vuelve SIN respuesta (fallo contado), no tumba el examen. */
async function preguntar(servidor, modelo, imagen, { think, lectura = {}, plazoMs = 300_000 } = {}) {
  const t0 = Date.now();
  let r;
  try {
    r = await ollama(servidor, '/api/generate', cuerpoDePregunta(modelo, fs.readFileSync(imagen).toString('base64'), { ...lectura, think }), plazoMs);
  } catch (e) {
    const error = e?.name === 'TimeoutError' ? `sin respuesta en ${plazoMs} ms` : String(e?.message ?? e);
    return { ms: Date.now() - t0, estadoHttp: null, error, crudo: '', respuesta: null, pensamiento: 0 };
  }
  const leida = extraerJson(r.json?.response);
  return {
    ms: Date.now() - t0, estadoHttp: r.estado, error: r.json?.error ?? null, crudo: String(r.json?.response ?? r.texto).slice(0, 400),
    respuesta: SE_INTERPRETA.has(lectura.pregunta) ? interpretar(leida) : leida, pensamiento: String(r.json?.thinking ?? '').length,
    fin: r.json?.done_reason ?? null, entrada: r.json?.prompt_eval_count ?? null, salida: r.json?.eval_count ?? null,
  };
}

/** Ollama SOLO en 127.0.0.1: un servidor de fuera no es la máquina, y el ticket no sale de ella. */
const esLocal = (s) => /^http:\/\/127\.0\.0\.1:\d{1,5}$/.test(String(s));

/**
 * Mide lo que hay en Ollama. Con `modelo`, examina SOLO ese (los demás no reciben ni /api/show) y lo descarga al
 * acabar (keep_alive 0: una pasada cada vez, en una máquina de 16 GB). `think` (booleano) va en cada pregunta; sin
 * él, el modo por defecto del modelo. `plazoMs`: lo que se espera a un ticket antes de darlo por no contestado.
 */
export async function medirMaquina(banco, { sonda = true, modelo = null, think, lectura = {}, servidor = OLLAMA, plazoMs = 300_000 } = {}) {
  const out = { medidoEn: new Date().toISOString(), servidor, version: null, poblacion: banco.casos.length, modelos: [] };
  if (!esLocal(servidor)) return { ...out, ciego: `el examen solo pregunta a Ollama en 127.0.0.1, no a ${servidor}` };
  let v;
  try { v = await ollama(servidor, '/api/version', null, 5000); } catch (e) { return { ...out, ciego: `Ollama no contesta en ${servidor}: ${e.message}` }; }
  out.version = v.json?.version ?? null;
  const tags = await ollama(servidor, '/api/tags', null, 10_000);
  const todos = tags.json?.models;
  if (!Array.isArray(todos)) return { ...out, ciego: `/api/tags no devuelve la lista: ${tags.texto}` };
  const lista = modelo ? todos.filter((m) => m.name === modelo) : todos;
  if (modelo && lista.length === 0) return { ...out, ciego: `el modelo ${modelo} no está en Ollama (hay: ${todos.map((m) => m.name).join(', ')})` };
  for (const m of lista) {
    const s = await ollama(servidor, '/api/show', { model: m.name }, 30_000);
    const capacidades = s.json?.capabilities ?? null;
    const fila = { modelo: m.name, tamanoGB: Math.round((m.size / 1e9) * 10) / 10, familia: s.json?.details?.family ?? null, capacidades, leeImagenes: Array.isArray(capacidades) ? capacidades.includes('vision') : null };
    if (fila.leeImagenes === null) fila.ciego = '/api/show no dice sus capacidades';
    if (fila.leeImagenes) {
      fila.think = typeof think === 'boolean' ? think : 'por defecto';
      fila.lectura = lectura;
      const respuestas = {};
      const pasos = [];
      for (const c of banco.casos) {
        const p = await preguntar(servidor, m.name, c.imagen, { think, lectura, plazoMs });
        pasos.push(p);
        if (p.respuesta) respuestas[c.id] = p.respuesta;
      }
      fila.ms = pasos.map((p) => p.ms);
      const j = corregirJuego(banco.casos, respuestas);
      fila.nota = resumen(j);
      fila.juego = { enteros: j.enteros, poblacion: j.poblacion, porCampo: j.porCampo, sinRespuesta: j.sinRespuesta };
      fila.casos = j.filas.map((f, i) => ({
        id: f.id, clase: f.clase, estado: f.estado, ms: pasos[i].ms, entero: f.entero, fallan: CAMPOS.filter((k) => !f.campos[k]),
        error: pasos[i].error, pensamiento: pasos[i].pensamiento,
        fin: pasos[i].fin, entrada: pasos[i].entrada, salida: pasos[i].salida, dada: f.entero ? undefined : (respuestas[f.id] ?? pasos[i].crudo),
      }));
    } else if (fila.leeImagenes === false) {
      fila.nota = 'no lee imágenes';
      if (sonda) {
        const c = banco.casos[0];
        const p = await preguntar(servidor, m.name, c.imagen, { think, plazoMs });
        fila.sonda = { caso: c.id, ms: p.ms, estadoHttp: p.estadoHttp, error: p.error, crudo: p.crudo, corregida: p.respuesta ? corregir(c.buena, p.respuesta) : null };
      }
    }
    if (modelo) {
      try { fila.descargado = (await ollama(servidor, '/api/generate', { model: m.name, keep_alive: 0 }, 30_000)).estado === 200; } catch { fila.descargado = false; }
    }
    out.modelos.push(fila);
  }
  return out;
}

// ── CLI ───────────────────────────────────────────────────────────────────────────────────────────────────────
/** Hilos de procesador por defecto: 3 de 8. Es el ordenador en el que trabaja el fundador, y con todos se quedaba al 100 %. */
const HILOS = 3;
async function main(argv) {
  const arg = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : null; };
  const dirBanco = arg('--banco');
  const banco = dirBanco ? leerBanco(path.resolve(dirBanco)) : leerBanco();
  if (!banco.ok) { console.error(`🔴 CIEGO: ${banco.motivo}`); return 2; }
  console.log(`banco ${dirBanco ?? DIR_BANCO} · población ${banco.casos.length} casos · huella ✔ en ${banco.casos.length}/${banco.casos.length} imágenes`);

  if (arg('--solo')) {
    const pedidos = arg('--solo').split(',');
    const faltan = pedidos.filter((id) => !banco.casos.some((c) => c.id === id));
    if (faltan.length) { console.error(`🔴 CIEGO: el banco no tiene ${faltan.join(', ')}`); return 2; }
    banco.casos = banco.casos.filter((c) => pedidos.includes(c.id));
    console.log(`⚠️ solo ${banco.casos.length} casos: esto NO es la nota del examen`);
  }
  if (argv.includes('--autoprueba')) {
    const a = autoprueba(banco.casos);
    console.log(a.ok ? `autoprueba ✔ ${a.controles}/${a.controles} controles sobre ${banco.casos.length} casos` : `🔴 autoprueba: ${a.fallos.join(' | ')}`);
    return a.ok ? 0 : 1;
  }
  if (arg('--respuestas')) {
    const j = corregirJuego(banco.casos, JSON.parse(fs.readFileSync(arg('--respuestas'), 'utf8')));
    console.log(resumen(j));
    for (const f of j.filas) if (!f.entero) console.log(`  ✗ ${f.id} ${f.clase}/${f.estado}: ${CAMPOS.filter((k) => !f.campos[k]).join(', ')}${f.respondido ? '' : ' (sin respuesta)'}`);
    return 0;
  }
  if (argv.includes('--maquina')) {
    const thinkArg = arg('--think');
    if (thinkArg !== null && thinkArg !== 'true' && thinkArg !== 'false') { console.error('--think va con true o false (sin --think: el modo por defecto del modelo)'); return 1; }
    const m = await medirMaquina(banco, {
      sonda: !argv.includes('--sin-sonda'), modelo: arg('--modelo'), think: thinkArg === null ? undefined : thinkArg === 'true',
      lectura: {
        hilos: Number(arg('--hilos') ?? HILOS),
        ...(argv.includes('--sin-razonar') ? { sinRazonar: true } : {}), ...(arg('--ctx') ? { ctx: Number(arg('--ctx')) } : {}),
        ...(arg('--max-salida') ? { maxSalida: Number(arg('--max-salida')) } : {}), pregunta: arg('--pregunta') ?? 'v1',
      },
    });
    if (arg('--salida')) fs.writeFileSync(arg('--salida'), JSON.stringify(m, null, 2) + '\n');
    if (m.ciego) { console.error(`🔴 CIEGO: ${m.ciego}`); return 2; }
    console.log(`Ollama ${m.version} en ${m.servidor} · ${m.modelos.length} modelos`);
    for (const f of m.modelos) {
      console.log(`  ${f.modelo} (${f.tamanoGB} GB, ${f.familia}) · capacidades: ${(f.capacidades || []).join(',')} → ${f.nota ?? f.ciego}`);
      if (f.sonda) console.log(`    sonda ${f.sonda.caso}: HTTP ${f.sonda.estadoHttp}${f.sonda.error ? ` · error «${f.sonda.error}»` : ''} · ${f.sonda.ms} ms · contestó: ${f.sonda.crudo.replace(/\s+/g, ' ').slice(0, 160)}`);
      if (f.casos) {
        const ms = [...f.ms].sort((a, b) => a - b);
        console.log(`    think ${f.think} · ms por ticket: mín ${ms[0]} · mediana ${ms[Math.floor(ms.length / 2)]} · máx ${ms[ms.length - 1]}${'descargado' in f ? ` · descargado ${f.descargado}` : ''}`);
        for (const c of f.casos) if (!c.entero) console.log(`    ✗ ${c.id} ${c.clase}/${c.estado} · ${c.ms} ms: ${c.fallan.join(', ')}${c.error ? ` · error «${c.error}»` : ''}${c.fin === 'length' ? ' · CORTADA por longitud' : ''}`);
      }
    }
    if (m.modelos.length === 0) { console.error('🔴 CIEGO: Ollama contesta y no tiene ningún modelo'); return 2; }
    return m.modelos.some((f) => f.ciego) ? 2 : 0;
  }
  console.error('uso: examen.mjs --autoprueba | --respuestas <fichero.json> | --maquina [--modelo m] [--think true|false] [--salida f] [--sin-sonda]');
  return 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).then((c) => process.exit(c), (e) => { console.error('🔴 examen.mjs:', e && e.message); process.exit(1); });
}
