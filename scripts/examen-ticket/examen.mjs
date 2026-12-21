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

async function ollama(ruta, cuerpo, ms) {
  const r = await fetch(OLLAMA + ruta, cuerpo
    ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(ms) }
    : { signal: AbortSignal.timeout(ms) });
  const texto = await r.text();
  let json = null;
  try { json = JSON.parse(texto); } catch { /* lo dice el estado */ }
  return { estado: r.status, json, texto: texto.slice(0, 400) };
}

const extraerJson = (s) => { const m = String(s || '').match(/\{[\s\S]*\}/); try { return m ? JSON.parse(m[0]) : null; } catch { return null; } };

async function preguntar(modelo, imagen) {
  const t0 = Date.now();
  const r = await ollama('/api/generate', {
    model: modelo, prompt: PREGUNTA, images: [fs.readFileSync(imagen).toString('base64')], stream: false, format: 'json', options: { temperature: 0 },
  }, 300_000);
  return { ms: Date.now() - t0, estadoHttp: r.estado, error: r.json?.error ?? null, crudo: (r.json?.response ?? r.texto).slice(0, 400), respuesta: extraerJson(r.json?.response) };
}

export async function medirMaquina(banco, { sonda = true } = {}) {
  const out = { medidoEn: new Date().toISOString(), servidor: OLLAMA, version: null, poblacion: banco.casos.length, modelos: [] };
  let v;
  try { v = await ollama('/api/version', null, 5000); } catch (e) { return { ...out, ciego: `Ollama no contesta en ${OLLAMA}: ${e.message}` }; }
  out.version = v.json?.version ?? null;
  const tags = await ollama('/api/tags', null, 10_000);
  const lista = tags.json?.models;
  if (!Array.isArray(lista)) return { ...out, ciego: `/api/tags no devuelve la lista: ${tags.texto}` };
  for (const m of lista) {
    const s = await ollama('/api/show', { model: m.name }, 30_000);
    const capacidades = s.json?.capabilities ?? null;
    const fila = { modelo: m.name, tamanoGB: Math.round((m.size / 1e9) * 10) / 10, familia: s.json?.details?.family ?? null, capacidades, leeImagenes: Array.isArray(capacidades) ? capacidades.includes('vision') : null };
    if (fila.leeImagenes === null) fila.ciego = '/api/show no dice sus capacidades';
    if (fila.leeImagenes) {
      const respuestas = {};
      fila.ms = [];
      for (const c of banco.casos) {
        const p = await preguntar(m.name, c.imagen);
        fila.ms.push(p.ms);
        if (p.respuesta) respuestas[c.id] = p.respuesta;
      }
      const j = corregirJuego(banco.casos, respuestas);
      fila.nota = resumen(j);
      fila.juego = { enteros: j.enteros, poblacion: j.poblacion, porCampo: j.porCampo, sinRespuesta: j.sinRespuesta };
    } else if (fila.leeImagenes === false) {
      fila.nota = 'no lee imágenes';
      if (sonda) {
        const c = banco.casos[0];
        const p = await preguntar(m.name, c.imagen);
        fila.sonda = { caso: c.id, ms: p.ms, estadoHttp: p.estadoHttp, error: p.error, crudo: p.crudo, corregida: p.respuesta ? corregir(c.buena, p.respuesta) : null };
      }
    }
    out.modelos.push(fila);
  }
  return out;
}

// ── CLI ───────────────────────────────────────────────────────────────────────────────────────────────────────
async function main(argv) {
  const arg = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : null; };
  const banco = leerBanco();
  if (!banco.ok) { console.error(`🔴 CIEGO: ${banco.motivo}`); return 2; }
  console.log(`banco ${DIR_BANCO} · población ${banco.casos.length} casos · huella ✔ en ${banco.casos.length}/${banco.casos.length} imágenes`);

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
    const m = await medirMaquina(banco, { sonda: !argv.includes('--sin-sonda') });
    if (arg('--salida')) fs.writeFileSync(arg('--salida'), JSON.stringify(m, null, 2) + '\n');
    if (m.ciego) { console.error(`🔴 CIEGO: ${m.ciego}`); return 2; }
    console.log(`Ollama ${m.version} en ${m.servidor} · ${m.modelos.length} modelos`);
    for (const f of m.modelos) {
      console.log(`  ${f.modelo} (${f.tamanoGB} GB, ${f.familia}) · capacidades: ${(f.capacidades || []).join(',')} → ${f.nota ?? f.ciego}`);
      if (f.sonda) console.log(`    sonda ${f.sonda.caso}: HTTP ${f.sonda.estadoHttp}${f.sonda.error ? ` · error «${f.sonda.error}»` : ''} · ${f.sonda.ms} ms · contestó: ${f.sonda.crudo.replace(/\s+/g, ' ').slice(0, 160)}`);
    }
    if (m.modelos.length === 0) { console.error('🔴 CIEGO: Ollama contesta y no tiene ningún modelo'); return 2; }
    return m.modelos.some((f) => f.ciego) ? 2 : 0;
  }
  console.error('uso: examen.mjs --autoprueba | --respuestas <fichero.json> | --maquina [--salida f] [--sin-sonda]');
  return 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).then((c) => process.exit(c), (e) => { console.error('🔴 examen.mjs:', e && e.message); process.exit(1); });
}
