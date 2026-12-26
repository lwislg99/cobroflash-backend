#!/usr/bin/env node
// SCRUM-1987 (S5) · Pinta los tickets INVENTADOS de casos.mjs como imagen, y escribe al lado su respuesta correcta.
//
// Con lo que ya hay en el repo: HTML + el navegador de los guards (puppeteer-core sobre Edge, scripts/_navegador.mjs).
// Sin dependencias nuevas. Sale a docs/cerebro/examenes/gasto.leer_ticket/:
//   caso-NN.jpg       la «foto» del ticket
//   respuestas.json   lo que el lector debe devolver de cada caso (sale de casos.mjs, no de la imagen)
//   manifiesto.json   población, y la huella SHA-256 de cada imagen (el test la compara con lo que hay en disco)
//
// Uso:  node scripts/examen-ticket/pintar.mjs [--salida <dir>] [--semilla N]   (otra semilla = otro banco, y pide --salida)
// Salidas: 0 pintado · 2 no hay navegador · 3 no arranca (las de _navegador.mjs) · 1 otro fallo.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { lanzarNavegador } from '../_navegador.mjs';
import { CASOS, SEMILLA_BANCO, construir, importeDe } from './casos.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const DIR_BANCO = 'docs/cerebro/examenes/gasto.leer_ticket';

/** 1234.5 → «1.234,50» (como lo imprime un TPV español). */
export function euros(n, miles = true) {
  const neg = n < 0;
  const [ent, dec] = Math.abs(n).toFixed(2).split('.');
  const e = miles ? ent.replace(/\B(?=(\d{3})+(?!\d))/g, '.') : ent;
  return (neg ? '-' : '') + e + ',' + dec;
}
const num = (n, d) => n.toFixed(d).replace('.', ',');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function fila(izq, der, clase = '') {
  return `<div class="f ${clase}"><span>${esc(izq)}</span><span>${esc(der)}</span></div>`;
}

/** El HTML de un caso. Todo lo que es dato sale del caso; lo demás es decorado y trampas. */
export function htmlDe(c) {
  const r = c.respuesta;
  const p = c.proveedor;
  const t = c.estado === 'trampa';
  const nifImpreso = t && c.clase === 'ferreteria' ? `ES-${p.nif}` : p.nif;
  const cab = [];
  if (p.comercial) {
    cab.push(`<div class="grande">${esc(p.comercial.toUpperCase())}</div>`, `<div class="c">${esc(p.direccion)}</div>`);
  } else {
    cab.push(`<div class="grande">${esc(p.nombre.toUpperCase())}</div>`, `<div class="c">NIF: ${esc(nifImpreso)}</div>`, `<div class="c">${esc(p.direccion)}</div>`);
  }
  cab.push('<div class="c">FACTURA SIMPLIFICADA</div>');
  if (t && c.clase === 'almacen_material') cab.push(`<div class="c">ALBARAN ${esc(c.numero.replace(/\D/g, '').slice(0, 4))},${esc(c.numero.slice(-2))}</div>`);
  cab.push(fila(`Nº ${c.numero}`, ''), fila(`FECHA: ${c.fechaImpresa}`, `HORA: ${c.hora}`));
  if (t && c.clase === 'restaurante') cab.push(fila('MESA 7', 'COMENSALES: 2'));

  const cuerpo = [];
  for (const l of c.lineas) {
    if (l.unidad === 'L') {
      cuerpo.push(`<div class="f"><span>${esc(l.txt)}</span><span></span></div>`);
      cuerpo.push(fila(`  ${num(l.cant, 2)} L x ${num(l.pu, 3)} €/L`, euros(importeDe(l))));
    } else if (l.unidad === 'min') {
      cuerpo.push(fila(l.txt, euros(importeDe(l))));
      cuerpo.push(fila(`  TARIFA ${num(l.pu, 3)} €/min`, ''));
    } else {
      cuerpo.push(fila(`${l.cant} ${l.txt}`, euros(importeDe(l))));
      if (l.cant > 1 && l.pu > 0) cuerpo.push(fila(`   a ${euros(l.pu)}`, '', 'peq'));
    }
  }
  if (t && c.clase === 'almacen_material') cuerpo.push(fila('SUMA ARTICULOS', String(c.lineas.reduce((s, l) => s + l.cant, 0))));

  const pie = [fila('TOTAL', `${euros(r.total)} €`, 'total')];
  if (t && c.clase === 'parking') pie.push(fila('IMPORTE MAX. DIARIO', `${euros(24)} €`));
  pie.push('<div class="f"><span>TIPO</span><span>BASE</span><span>CUOTA</span></div>');
  for (const x of r.iva) pie.push(`<div class="f"><span>IVA ${x.tipo}%</span><span>${euros(x.base)}</span><span>${euros(x.cuota)}</span></div>`);
  pie.push('<div class="c">IVA INCLUIDO</div>');
  if (t && c.clase === 'gasolinera') {
    const ent = Math.ceil(r.total / 50) * 50 + 50;
    pie.push(fila('EFECTIVO ENTREGADO', euros(ent)), fila('CAMBIO', euros(ent - r.total)), fila('PUNTOS CLUB +37', `(${euros(1.85)} €)`));
  } else if (t && c.clase === 'supermercado') {
    pie.push(fila('AHORRO EN ESTA COMPRA', `${euros(3.15)} €`), fila('TARJETA ****4417', euros(r.total)));
  } else if (t && c.clase === 'papeleria') {
    pie.push(fila('ENTREGADO A CUENTA', euros(50)), fila('PENDIENTE', euros(r.total - 50)));
  } else if (t && c.clase === 'restaurante') {
    pie.push(fila('TARJETA', euros(r.total)), '<div class="c">PROPINA SUGERIDA (NO INCLUIDA)</div>',
      fila('  5%', euros(Math.round(r.total * 5) / 100)), fila('  10%', euros(Math.round(r.total * 10) / 100)));
  } else {
    pie.push(fila(c.estado === 'limpio' ? 'TARJETA' : 'EFECTIVO', euros(r.total)));
  }
  if (p.comercial) pie.push(`<div class="c">Titular: ${esc(p.nombre)}</div>`, `<div class="c">NIF: ${esc(p.nif)}</div>`);
  pie.push('<div class="c">GRACIAS POR SU VISITA</div>');

  const a = c.aspecto;
  const semilla = Number(c.id.slice(-2));
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  *{box-sizing:border-box}
  body{margin:0;background:${a.foto ? 'linear-gradient(135deg,#8d7b68,#6f5f50 60%,#7d6c5b)' : '#fff'}}
  #lienzo{display:inline-block;padding:${a.foto ? '46px 40px' : '10px'}}
  .ticket{position:relative;width:310px;padding:16px 14px 22px;background:#fbfaf6;color:${a.gastado ? '#6d6d6d' : '#151515'};
    font:13px/1.35 'Courier New',Consolas,monospace;transform:rotate(${a.rotar}deg);
    ${a.foto ? 'box-shadow:0 6px 18px rgba(0,0,0,.45);' : ''}
    ${a.arrugas ? 'filter:url(#arruga) blur(.35px);' : ''}}
  ${a.arrugas ? `.ticket::after{content:'';position:absolute;inset:0;pointer-events:none;
    background:linear-gradient(172deg,transparent 18%,rgba(0,0,0,.10) 19%,transparent 23%),
      linear-gradient(8deg,transparent 52%,rgba(255,255,255,.55) 53%,rgba(0,0,0,.08) 56%,transparent 60%),
      linear-gradient(95deg,transparent 30%,rgba(0,0,0,.07) 31%,transparent 36%);}` : ''}
  ${a.gastado ? `.ticket::before{content:'';position:absolute;left:0;right:0;top:57%;height:7%;pointer-events:none;
    background:rgba(251,250,246,.55)}` : ''}
  .grande{font-weight:700;font-size:15px;text-align:center;margin-bottom:2px}
  .c{text-align:center}
  .f{display:flex;justify-content:space-between;gap:8px;white-space:pre}
  .f span:last-child{text-align:right}
  .peq{font-size:11px}
  .total{font-weight:700;font-size:16px;border-top:1px dashed currentColor;margin-top:6px;padding-top:4px}
  hr{border:0;border-top:1px dashed currentColor;margin:6px 0}
  </style></head><body>
  <svg width="0" height="0" style="position:absolute"><filter id="arruga"><feTurbulence type="fractalNoise" baseFrequency="0.011" numOctaves="2" seed="${semilla}"/><feDisplacementMap in="SourceGraphic" scale="5"/></filter></svg>
  <div id="lienzo"><div class="ticket">${cab.join('')}<hr>${cuerpo.join('')}<hr>${pie.join('')}</div></div>
  </body></html>`;
}

export const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

/** Lo que va a respuestas.json: SOLO de casos.mjs. */
export function respuestasDelBanco(casos = CASOS) {
  return Object.fromEntries(casos.map((c) => [c.id, { clase: c.clase, estado: c.estado, trampa: c.trampa, respuesta: c.respuesta }]));
}

async function main() {
  const i = process.argv.indexOf('--salida');
  const s = process.argv.indexOf('--semilla');
  const semilla = s > 0 ? Number(process.argv[s + 1]) : SEMILLA_BANCO;
  if (!Number.isInteger(semilla)) throw new Error('--semilla va con un número entero');
  if (semilla !== SEMILLA_BANCO && i < 0) throw new Error('otra semilla pide --salida: el banco de siempre no se pisa');
  const casos = construir(semilla);
  const dir = path.resolve(RAIZ, i > 0 ? process.argv[i + 1] : DIR_BANCO);
  fs.mkdirSync(dir, { recursive: true });
  const nav = await lanzarNavegador(puppeteer, { headless: true });
  const manifiesto = { ticket: 'SCRUM-1987', tarea: 'gasto.leer_ticket', generador: 'scripts/examen-ticket/pintar.mjs', ...(semilla === SEMILLA_BANCO ? {} : { semilla }), poblacion: casos.length, casos: [] };
  try {
    const pag = await nav.newPage();
    await pag.setViewport({ width: 520, height: 900, deviceScaleFactor: 1.5 });
    for (const c of casos) {
      await pag.setContent(htmlDe(c), { waitUntil: 'load' });
      await pag.evaluate(() => document.fonts.ready);
      const el = await pag.$('#lienzo');
      const buf = Buffer.from(await el.screenshot({ type: 'jpeg', quality: 80 }));
      const nombre = `${c.id}.jpg`;
      fs.writeFileSync(path.join(dir, nombre), buf);
      manifiesto.casos.push({ id: c.id, imagen: nombre, bytes: buf.length, sha256: sha256(buf) });
    }
  } finally {
    await nav.close();
  }
  fs.writeFileSync(path.join(dir, 'respuestas.json'), JSON.stringify(respuestasDelBanco(casos), null, 2) + '\n');
  fs.writeFileSync(path.join(dir, 'manifiesto.json'), JSON.stringify(manifiesto, null, 2) + '\n');
  const total = manifiesto.casos.reduce((s, x) => s + x.bytes, 0);
  console.log(`pintados ${manifiesto.casos.length}/${casos.length} casos en ${path.relative(RAIZ, dir)} · ${Math.round(total / 1024)} KB`);
  if (manifiesto.casos.length !== casos.length) process.exit(1);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error('🔴 pintar.mjs:', e && e.message); process.exit(1); });
}
