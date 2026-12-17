// SCRUM-2016b (punto 2) · verificación EN PANTALLA en yaqu.app, cuenta +qa (merchant 46), trabajo 77.
// Lee la franja del dinero de la ficha y el eje que manda el servidor (`importeReferencia`, `estadoCobro`).
// TODA petición que no sea GET se ABORTA en el navegador: no emite, no cobra, no envía nada. La app hace un POST
// propio al cargar (/admin/entorno): sale en «bloqueadas» y no cuenta para el veredicto.
// Se lee textContent, no innerText: el rótulo lleva text-transform y innerText lo devuelve en mayúsculas.
// Uso: BANCO_OUT=<carpeta> node docs/master/evidencias/SCRUM-2016/verificar-ficha-77.mjs
// Esperado con el arreglo desplegado: «Cobrado del todo» con 72,60 € (no 1,21 €), sin el aviso de cobro de más,
// y el servidor con importeReferencia 72.6 y estadoCobro «Pagado».
import { abrir, ir, foto } from '../SCRUM-1658/banco/lib.mjs';
const JOB = Number(process.env.JOB || 77);
const s = await abrir(Number(process.env.ANCHO || 390), 844);
const bloqueadas = [];
let salida = 1;
try {
  await s.ctx.route('**/*', (route) => {
    const r = route.request();
    if (r.method() !== 'GET') { bloqueadas.push(r.method() + ' ' + r.url()); return route.abort(); }
    return route.continue();
  });
  const version = await (await s.page.request.get('https://yaqu.app/version')).text();
  await ir(s.page, '#jobs');
  await s.page.waitForTimeout(1500);
  // El eje del servidor, por la misma ruta que lee la pantalla.
  const api = await s.page.evaluate(async (id) => {
    const r = await fetch('/admin/jobs/' + id, { credentials: 'same-origin' });
    const j = await r.json().catch(() => null);
    const job = j && (j.job || j);
    return { status: r.status, merchantId: job?.merchantId ?? null, totalAceptado: job?.totalAceptado ?? null,
      totalCobrado: job?.totalCobrado ?? null, importeReferencia: job?.importeReferencia ?? null,
      estadoCobro: job?.estadoCobro ?? null,
      facturas: Array.isArray(job?.invoices) ? job.invoices.map((i) => ({ total: i.total, status: i.status })) : null };
  }, JOB);
  await s.page.evaluate((id) => window.renderAppView('jobs-detail', { jobId: id }), JOB);
  await s.page.waitForTimeout(2500);
  const ficha = await s.page.evaluate(() => {
    const t = (sel) => [...document.querySelectorAll(sel)].map((e) => e.textContent.trim()).filter(Boolean);
    const barra = document.querySelector('[role="progressbar"]');
    return {
      grande: t('.detail-dinero__grande'),
      foco: t('.detail-dinero__foco, .detail-dinero__rotulo').slice(0, 4),
      barra: barra ? barra.getAttribute('aria-label') : null,
      avisoDeMas: /más de lo aceptado/.test(document.body.textContent),
      cobradoDelTodo: /Cobrado del todo/.test(document.body.textContent),
      teFalta: /Te falta por cobrar/.test(document.body.textContent),
    };
  });
  const f = await foto(s, `scrum2016b-ficha-trabajo-${JOB}`, false);
  console.log(JSON.stringify({ version: version.slice(0, 120), job: JOB, api, ficha, captura: f, bloqueadas, log: s.log }, null, 2));
  const ok = api.status === 200 && api.merchantId !== 47 && Number(api.importeReferencia) === 72.6
    && api.estadoCobro === 'Pagado' && ficha.cobradoDelTodo && !ficha.teFalta && !ficha.avisoDeMas
    && ficha.grande.some((g) => g.includes('72,60'));
  console.log(ok ? 'VEREDICTO: ✔ el trabajo 77 mide contra lo facturado (72,60 €) y no avisa de cobro de más'
    : 'VEREDICTO: ✗ no casa con lo esperado (ver arriba)');
  salida = ok ? 0 : 1;
} finally {
  await s.browser.close();
}
process.exit(salida);
