// SCRUM-2053 · sonda SOLO LECTURA de https://yaqu.app/version, una petición por segundo.
// Una línea JSON por petición: t (ISO, reloj local), ms, st (código HTTP o "ERR:<código>"), v (commit o null).
// Uso: node sonda-version.mjs <fichero.jsonl> <horas>
import { appendFileSync } from 'node:fs';
const salida = process.argv[2];
const horas = Number(process.argv[3] || 6);
const fin = Date.now() + horas * 3600e3;
const URL_V = 'https://yaqu.app/version';
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
while (Date.now() < fin) {
  const t0 = Date.now();
  let st, v = null, det, d;
  try {
    const r = await fetch(URL_V, { cache: 'no-store', signal: AbortSignal.timeout(5000), headers: { 'user-agent': 'yaqu-sonda-2053' } });
    st = r.status;
    d = r.headers.get('date') || undefined;
    const txt = await r.text();
    try { v = JSON.parse(txt).version ?? null; } catch { det = txt.slice(0, 80); }
  } catch (e) {
    st = 'ERR:' + (e?.cause?.code || e?.name || 'desconocido');
  }
  const ms = Date.now() - t0;
  appendFileSync(salida, JSON.stringify({ t: new Date(t0).toISOString(), ms, st, v, ...(d ? { d } : {}), ...(det ? { det } : {}) }) + '\n');
  const resto = 1000 - ms;
  if (resto > 0) await espera(resto);
}
