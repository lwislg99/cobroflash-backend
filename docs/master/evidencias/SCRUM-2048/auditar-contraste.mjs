// docs/master/evidencias/SCRUM-2048/auditar-contraste.mjs — SCRUM-2048 · contraste AA de la portada, medido en la página PINTADA
// node docs/master/evidencias/SCRUM-2048/auditar-contraste.mjs [salida.json]
// El FONDO sale de los píxeles (foto con el texto transparente): entran el degradado, los puntos, los botones y la
// opacidad. El color del TEXTO sale del estilo calculado, mezclado con ese fondo por su alfa y la opacidad de sus padres.
// De cada texto se guarda el fondo típico (mediana) y el PEOR píxel que le pasa por debajo, y manda el peor.
// Umbrales: 4,5 el cuerpo; 3 el grande (≥24 px, o ≥18,66 px y peso ≥700); 3 el anillo de foco (WCAG 1.4.3 y 1.4.11).
// Salidas: 0 todo pasa · 1 algo no llega · 2 no supe medir.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ARBOL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const { lanzarNavegador } = await import(new URL('file:///' + path.join(ARBOL, 'scripts/_navegador.mjs').replace(/\\/g, '/')).href);
const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (u === '/public/founding-status') { r.writeHead(200, { 'Content-Type': 'application/json' }); r.end('{"seatsLeft":20,"seatsTotal":20,"taken":0}'); return; }
  const f = path.join(ARBOL, 'public', u === '/' ? 'index.html' : u);
  if (!f.startsWith(path.join(ARBOL, 'public')) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
});
await new Promise((x) => srv.listen(0, '127.0.0.1', x));
const espera = (ms) => new Promise((x) => setTimeout(x, ms));
const nav = await lanzarNavegador(puppeteer, { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const filas = [];

// Dentro de la página: los textos a la vista, con su color, su opacidad y sus cajas.
const RECOGER = (soloSel) => {
  const alfa = (el) => { let o = 1; for (let e = el; e; e = e.parentElement) o *= Number(getComputedStyle(e).opacity); return o; };
  const out = []; const raiz = soloSel ? document.querySelector('[data-aud]') : document.body; if (!raiz) return out;
  const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT); let n;
  while ((n = w.nextNode())) {
    const t = n.nodeValue.replace(/\s+/g, ' ').trim(); const el = n.parentElement;
    if (!t || el.closest('script,style,noscript,.oculto')) continue; // .oculto: solo para el lector de pantalla
    const s = getComputedStyle(el); const o = alfa(el); if (s.visibility === 'hidden' || o < 0.05) continue;
    const r = document.createRange(); r.selectNodeContents(n);
    const cajas = [...r.getClientRects()].filter((c) => c.width > 2 && c.height > 4 && c.bottom > 0 && c.top < innerHeight && c.right > 0 && c.left < innerWidth);
    if (!cajas.length) continue;
    // fuera las cajas a medias o tapadas por la cabecera: ya salen enteras en otro paso del recorrido
    const libre = (x, y) => { const a = document.elementFromPoint(x, y); return a && (a === el || el.contains(a) || a.contains(el)); };
    const enteras = cajas.filter((c) => c.top >= 0 && c.bottom <= innerHeight && libre(c.left + c.width / 2, c.top + 0.5) && libre(c.left + c.width / 2, c.bottom - 0.5));
    if (!enteras.length) continue; cajas.splice(0, cajas.length, ...enteras);
    const px = parseFloat(s.fontSize); const peso = Number(s.fontWeight);
    const zona = el.closest('section,header,footer,nav,#announce,.nav');
    out.push({ t: t.slice(0, 60), color: s.color, o, px, peso, zona: zona ? (zona.id || zona.className || zona.tagName).split(' ')[0] : '-', boton: Boolean(el.closest('.btn,button')),
      cajas: cajas.map((c) => [c.left, c.top, c.width, c.height]) });
  }
  return out;
};
const TRANSPARENTE = '*,*::before,*::after{color:transparent!important;-webkit-text-fill-color:transparent!important;caret-color:transparent!important;transition:none!important}';

const mesa = await nav.newPage();
await mesa.setContent('<canvas id="c"></canvas>');
const medir = async (foto, textos, w, h) => mesa.evaluate(async (b64, ts, W, H) => {
  const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode();
  const c = document.getElementById('c'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, W, H);
  const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const lum = (p) => 0.2126 * lin(p[0]) + 0.7152 * lin(p[1]) + 0.0722 * lin(p[2]);
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  return ts.map((t) => {
    const m = t.color.match(/[\d.]+/g).map(Number); const a = (m[3] ?? 1) * t.o; const rs = []; const fondos = [];
    for (const [x, y, an, al] of t.cajas) {
      const X = Math.max(0, Math.floor(x)), Y = Math.max(0, Math.floor(y)); const A = Math.min(W - X, Math.ceil(an)), L = Math.min(H - Y, Math.ceil(al)); if (A < 1 || L < 1) continue;
      const d = g.getImageData(X, Y, A, L).data;
      for (let i = 0; i < d.length; i += 4) { const f = [d[i], d[i + 1], d[i + 2]]; rs.push(ratio([0, 1, 2].map((k) => m[k] * a + f[k] * (1 - a)), f)); fondos.push(f); }
    }
    if (!rs.length) return null;
    const orden = rs.map((r, i) => [r, i]).sort((p, q) => p[0] - q[0]);
    return { peor: orden[0][0], tipico: orden[orden.length >> 1][0], fondoPeor: fondos[orden[0][1]] };
  });
}, foto, textos, w, h);

const apuntar = (ancho, estado, textos, res) => textos.forEach((t, i) => {
  if (!res[i]) return; const grande = t.px >= 24 || (t.px >= 18.66 && t.peso >= 700); const pide = grande ? 3 : 4.5;
  filas.push({ ancho, estado, zona: t.zona, texto: t.t, px: Math.round(t.px * 10) / 10, peso: t.peso, color: t.color, op: Math.round(t.o * 100) / 100, boton: t.boton, pide, ...res[i], pasa: res[i].peor >= pide });
});
let focos = [];
try {
  for (const [ancho, alto] of [[390, 844], [1440, 900]]) {
    const page = await nav.newPage(); await page.setViewport({ width: ancho, height: alto });
    await page.goto(`http://127.0.0.1:${srv.address().port}/?puntos=todos`, { waitUntil: 'networkidle0' });
    await page.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; })); await espera(6000);
    const foto = async (estado, sel) => {
      const textos = await page.evaluate(RECOGER, sel ?? null); if (!textos.length) return 0;
      const st = await page.addStyleTag({ content: TRANSPARENTE }); const f = await page.screenshot({ encoding: 'base64' }); await st.evaluate((e) => e.remove());
      apuntar(ancho, estado, textos, await medir(f, textos, ancho, alto)); return textos.length;
    };
    const medirFoco = async (i) => {
      await page.evaluate((k) => document.querySelector(`[data-aud-id="${k}"]`).focus({ focusVisible: true }), i); await espera(450); // que acabe la transición
      const anillo = await page.evaluate((k) => { const e = document.querySelector(`[data-aud-id="${k}"]`); const s = getComputedStyle(e); const c = e.getBoundingClientRect();
        return { t: (e.innerText || e.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 40), ...(() => { // el anillo es un outline o la ÚLTIMA sombra sin desenfoque (la primera es el hueco)
          const so = [...s.boxShadow.matchAll(/(rgba?\([^)]*\)) 0px 0px 0px ([\d.]+)px/g)]; if (so.length > 1) { const u = so[so.length - 1], p = so[so.length - 2]; return { tipo: 'sombra doble', color: u[1], grosor: u[2] - p[2], fuera: Number(u[2]) }; }
          return s.outlineStyle === 'none' ? { tipo: 'ninguno', color: s.outlineColor, grosor: 0, fuera: 0 } : { tipo: 'outline', color: s.outlineColor, grosor: parseFloat(s.outlineWidth), fuera: parseFloat(s.outlineWidth) + parseFloat(s.outlineOffset) }; })(), c: [c.left, c.top, c.width, c.height] }; }, i);
      await espera(250); await foto('foco', true);
      // fondo del anillo: una franja justo por fuera
      const g = anillo.fuera + 4; const st = await page.addStyleTag({ content: '*{outline:none!important;box-shadow:none!important}' }); const f = await page.screenshot({ encoding: 'base64' }); await st.evaluate((e) => e.remove());
      const [x, y, w, h] = anillo.c; const [r] = await medir(f, [{ color: anillo.color, o: 1, cajas: [[x, y - g, w, 2], [x, y + h + g - 2, w, 2]] }], ancho, alto);
      focos.push({ ancho, texto: anillo.t, tipo: anillo.tipo, grosor: anillo.grosor, color: anillo.color, ratio: r ? r.tipico : null, pasa: anillo.tipo !== 'ninguno' && anillo.grosor >= 2 && Boolean(r) && r.tipico >= 3 }); // el típico: en la franja cae también la letra del vecino, que no es fondo
    };
    const total = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < total; y += Math.round(alto * 0.6)) { await page.evaluate((v) => scrollTo(0, v), y); await espera(1500); await foto('reposo'); }
    // la demo, paso a paso
    for (let k = 1; k <= 3; k++) {
      const hay = await page.evaluate(() => { const b = [...document.querySelectorAll('#probar button')].find((x) => { if (!x.offsetParent || /volver/i.test(x.textContent)) return false; x.scrollIntoView({ block: 'center' }); const c = x.getBoundingClientRect(); const a = document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2); return a && x.contains(a); }); if (!b) return false; document.querySelectorAll('[data-aud],[data-aud-id]').forEach((e) => { e.removeAttribute('data-aud'); delete e.dataset.audId; }); b.dataset.audId = 'demo'; b.setAttribute('data-aud', ''); return true; });
      if (!hay) break;
      await medirFoco('demo'); await page.evaluate(() => { const b = document.activeElement; b.blur(); b.click(); }); await espera(2200); await foto(`demo, pulsación ${k}`);
    }
    // ratón encima y foco de teclado, en todo lo pulsable que se ve
    const n = await page.evaluate(() => { const l = [...document.querySelectorAll('a[href],button,summary')].filter((e) => e.offsetParent && e.getBoundingClientRect().height > 4 && getComputedStyle(e).visibility !== 'hidden'); l.forEach((e, i) => { e.dataset.audId = i; }); return l.length; });
    await page.keyboard.press('Tab');
    for (let i = 0; i < n; i++) {
      const caja = await page.evaluate((k) => { document.querySelectorAll('[data-aud]').forEach((e) => e.removeAttribute('data-aud')); const e = document.querySelector(`[data-aud-id="${k}"]`); e.setAttribute('data-aud', ''); e.scrollIntoView({ block: 'center' }); const c = e.getBoundingClientRect(); return { x: c.left + c.width / 2, y: c.top + c.height / 2 }; }, i);
      await page.mouse.move(caja.x, caja.y); await espera(380); await foto('ratón encima', true); await page.mouse.move(1, 1);
      await medirFoco(i);
      await page.evaluate(() => document.activeElement.blur());
    }
    await page.close();
  }
} finally { await nav.close(); srv.close(); }
// un renglón por texto y estado: su peor medida
const mapa = new Map(); for (const f of filas) { const k = [f.ancho, f.estado, f.zona, f.texto, f.op].join('|'); if (!mapa.has(k) || mapa.get(k).peor > f.peor) mapa.set(k, f); }
const unicas = [...mapa.values()]; const mal = unicas.filter((f) => !f.pasa); const focoMal = focos.filter((f) => !f.pasa);
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify({ textos: unicas, focos }, null, 1));
if (unicas.length < 150 || focos.length < 30) { console.log(`🔴 CIEGO: ${unicas.length} textos y ${focos.length} focos son muy pocos`); process.exit(2); }
for (const a of [390, 1440]) for (const e of [...new Set(unicas.map((f) => f.estado))]) {
  const l = unicas.filter((f) => f.ancho === a && f.estado === e); if (!l.length) continue;
  const m = (b) => { const x = l.filter((f) => (f.pide === 3) === b).sort((p, q) => p.peor - q.peor)[0]; return x ? `${x.peor.toFixed(2)} «${x.texto.slice(0, 34)}»` : '—'; };
  console.log(`${a} · ${e} · ${l.length} textos · cuerpo, el peor ${m(false)} · grande, el peor ${m(true)} · no llegan ${l.filter((f) => !f.pasa).length}`);
}
for (const f of mal) console.log(`  ✖ ${f.ancho} ${f.estado} · ${f.zona} · «${f.texto}» ${f.px}px/${f.peso} op ${f.op} ${f.color} · peor ${f.peor.toFixed(2)} (típico ${f.tipico.toFixed(2)}, fondo ${f.fondoPeor}) · pide ${f.pide}`);
for (const a of [390, 1440]) { const l = focos.filter((f) => f.ancho === a); console.log(`${a} · anillo de foco · ${l.length} pulsables · el peor ${Math.min(...l.map((f) => f.ratio ?? 0)).toFixed(2)} · no llegan ${l.filter((f) => !f.pasa).length}`); }
for (const f of focoMal) console.log(`  ✖ foco ${f.ancho} «${f.texto}» ${f.tipo} ${f.grosor}px ${f.color} ratio ${f.ratio?.toFixed(2)}`);
console.log(`⟦veredicto⟧ ${mal.length} textos y ${focoMal.length} focos por debajo de AA`); process.exit(mal.length || focoMal.length ? 1 : 0);
