#!/usr/bin/env node
// SCRUM-1987e (S5) · ¿La lectura de un ticket cuadra consigo misma? Lo que no cuadra sale «dudoso», no como bueno.
//
// NO es el lector, no sube su nota y nadie lo sirve. NUNCA corrige ni propone: devuelve lo leído tal cual y dice qué
// campos no se pueden dar por buenos. «cuadra» tampoco es «es verdad»: una fecha mal leída que existe, cuadra.
//
//   node scripts/examen-ticket/comprobar.mjs [--json]
//        Mide la comprobación con las respuestas guardadas de SCRUM-1987d, sin cargar ningún modelo. Necesita `dist/`.
//
// Salidas: 0 medido · 2 CIEGO (falta un banco, una pasada o una respuesta).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CAMPOS, leerBanco, normImporte, normNif } from './examen.mjs';
import { validarNifEspanol } from '../../dist/core/validation/nifEspanol.js';
import { TIPOS_IVA_ES_BP } from '../../dist/core/validation/fiscalInput.js';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const PASADAS = 'docs/master/evidencias/SCRUM-1987/1987d-pasadas.json';
const BANCOS = { viejos: 'docs/cerebro/examenes/gasto.leer_ticket', nuevos: 'docs/cerebro/examenes/gasto.leer_ticket-nuevos' };

/** Códigos, no textos de pantalla: lo que lea el profesional necesita su firma (regla 39). */
export const MOTIVOS = Object.freeze({
  FALTA: 'falta', NIF: 'nif_no_valido', FECHA: 'fecha_no_existe', FECHA_FUTURA: 'fecha_futura', TIPO: 'tipo_no_existe',
  CUOTA: 'cuota_no_sale_de_su_base', BASE_NO_ES_SUMA: 'base_no_es_la_suma', NO_SUMA_TOTAL: 'base_mas_cuotas_no_da_el_total',
});

function fechaReal(s) {
  const m = typeof s === 'string' && s.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return false;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.toISOString().slice(0, 10) === m[0];
}
/** 21 → 2100, '21' → 2100. `null` y '' no son un 0 %: son un tipo que falta. */
function enPuntosBasicos(tipo) {
  if (typeof tipo !== 'number' && (typeof tipo !== 'string' || tipo.trim() === '')) return null;
  const bp = Math.round(Number(tipo) * 100);
  return Number.isFinite(bp) ? bp : null;
}

/**
 * Comprueba UNA lectura. `hoy`: «AAAA-MM-DD», lo pone quien llama.
 * Devuelve { leido (el mismo objeto), campos: {campo: {estado: 'cuadra'|'dudoso'|'sin_comprobar', motivos}}, dudosos }.
 */
export function comprobar(leido, { hoy } = {}) {
  if (!fechaReal(hoy)) throw new Error('comprobar: falta `hoy` (AAAA-MM-DD)');
  const l = leido && typeof leido === 'object' ? leido : {};
  const porque = Object.fromEntries(CAMPOS.map((k) => [k, new Set()]));
  const dudar = (motivo, ...campos) => { for (const k of campos) porque[k].add(motivo); };

  if (typeof l.proveedor !== 'string' || l.proveedor.trim() === '') dudar(MOTIVOS.FALTA, 'proveedor');

  // El validador da por válido el NIF vacío (en el formulario es opcional). Aquí, vacío es que no se leyó.
  const nif = normNif(l.nif);
  if (nif === '') dudar(MOTIVOS.FALTA, 'nif');
  else if (!validarNifEspanol(nif).valido) dudar(MOTIVOS.NIF, 'nif');

  if (!fechaReal(l.fecha)) dudar(l.fecha ? MOTIVOS.FECHA : MOTIVOS.FALTA, 'fecha');
  else if (l.fecha.trim() > hoy) dudar(MOTIVOS.FECHA_FUTURA, 'fecha');

  // Importes en céntimos. Cuando una suma no sale no se sabe cuál de sus partes está mal: dudan todas.
  const base = normImporte(l.base);
  const total = normImporte(l.total);
  if (base === null) dudar(MOTIVOS.FALTA, 'base');
  if (!total) dudar(MOTIVOS.FALTA, 'total');
  let bases = 0;
  let cuotas = 0;
  const filas = Array.isArray(l.iva) ? l.iva : [];
  if (filas.length === 0) { bases = null; dudar(MOTIVOS.FALTA, 'iva'); }
  for (const f of filas) {
    const bp = enPuntosBasicos(f?.tipo);
    const b = normImporte(f?.base);
    const cuota = normImporte(f?.cuota);
    if (bp === null || b === null || cuota === null) { bases = null; dudar(MOTIVOS.FALTA, 'iva', 'base'); continue; }
    if (bases !== null) { bases += b; cuotas += cuota; }
    if (!TIPOS_IVA_ES_BP.has(bp)) dudar(MOTIVOS.TIPO, 'iva', 'base');
    // Un céntimo de margen: con el IVA dentro del precio, la cuota impresa es total − base, y redondea distinto.
    const esperada = Math.round((b * bp) / 10000);
    if (Math.abs(cuota - esperada) > 1) dudar(MOTIVOS.CUOTA, 'iva', 'base');
  }
  if (bases !== null && base !== null) {
    if (base !== bases) dudar(MOTIVOS.BASE_NO_ES_SUMA, 'base', 'iva');
    // Sin margen: el total impreso es esta suma exacta.
    if (total !== null) {
      if (base + cuotas !== total) dudar(MOTIVOS.NO_SUMA_TOTAL, 'base', 'iva', 'total');
    }
  }

  const campos = Object.fromEntries(CAMPOS.map((k) => [k, {
    estado: porque[k].size > 0 ? 'dudoso' : k === 'proveedor' ? 'sin_comprobar' : 'cuadra',
    motivos: [...porque[k]],
  }]));
  return { leido, campos, dudosos: CAMPOS.filter((k) => porque[k].size > 0) };
}

/**
 * Mide la comprobación con UNA pasada guardada. La pasada solo guarda la respuesta de los tickets FALLADOS (`dada`); la
 * de los acertados es la del banco, porque «entero» significa que los seis campos coinciden ya normalizados.
 */
export function medirPasada(pasada, casosDelBanco, { hoy }) {
  if (!pasada?.casos?.length) throw new Error('CIEGO: la pasada no tiene casos');
  const buenas = new Map(casosDelBanco.map((c) => [c.id, c.buena]));
  const m = { tickets: 0, malos: 0, malosAtrapados: 0, buenosMarcados: 0, camposMalos: 0, camposMalosMarcados: 0, camposBuenos: 0, camposBuenosMarcados: 0, escapan: [], falsas: [] };
  for (const c of pasada.casos) {
    if (!buenas.has(c.id)) throw new Error(`CIEGO: ${c.id} no está en el banco`);
    if (!c.entero && c.dada === undefined) throw new Error(`CIEGO: ${c.id} falló y no se guardó su respuesta`);
    const { dudosos } = comprobar(c.entero ? buenas.get(c.id) : c.dada, { hoy });
    m.tickets++;
    if (!c.entero) { m.malos++; if (dudosos.length) m.malosAtrapados++; else m.escapan.push({ id: c.id, fallan: c.fallan }); }
    else if (dudosos.length) { m.buenosMarcados++; m.falsas.push({ id: c.id, dudosos }); }
    for (const k of CAMPOS) {
      const [cuenta, marca] = c.fallan.includes(k) ? ['camposMalos', 'camposMalosMarcados'] : ['camposBuenos', 'camposBuenosMarcados'];
      m[cuenta]++;
      if (dudosos.includes(k)) m[marca]++;
    }
  }
  return m;
}

function principal() {
  const pasadas = JSON.parse(fs.readFileSync(path.join(RAIZ, PASADAS), 'utf8'));
  const bancos = Object.fromEntries(Object.entries(BANCOS).map(([k, d]) => [k, leerBanco(path.join(RAIZ, d))]));
  for (const [k, b] of Object.entries(bancos)) if (!b.ok) throw new Error(`CIEGO: banco ${k}: ${b.motivo}`);
  const filas = pasadas.map((p) => ({ que: p.que, banco: p.banco, ...medirPasada(p, bancos[p.banco].casos, { hoy: p.medidoEn.slice(0, 10) }) }));
  if (process.argv.includes('--json')) { console.log(JSON.stringify(filas, null, 2)); return; }
  console.log(`${filas.length} pasadas guardadas · mide la COMPROBACIÓN, no es nota del modelo`);
  for (const f of filas) {
    console.log(`${f.banco} · ${f.que}: tickets ${f.tickets} · malos atrapados ${f.malosAtrapados}/${f.malos} · buenos marcados ${f.buenosMarcados}/${f.tickets - f.malos}`
      + ` · campos malos marcados ${f.camposMalosMarcados}/${f.camposMalos} · campos buenos marcados ${f.camposBuenosMarcados}/${f.camposBuenos}`
      + (f.escapan.length ? ` · se escapan: ${f.escapan.map((x) => `${x.id} (${x.fallan.join(', ')})`).join(', ')}` : ''));
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { principal(); } catch (e) { console.error(e.message); process.exitCode = 2; }
}
