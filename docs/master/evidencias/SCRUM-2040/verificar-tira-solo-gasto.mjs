// SCRUM-2040 (b) · verificación EN PANTALLA en yaqu.app, cuenta +qa (merchant 46), trabajo 77.
// «Factura del trabajo» → solo un gasto marcado → «Abrir factura» (monta el editor, NO emite) → la tira.
// TODA petición que no sea GET se ABORTA en el navegador: nada de POST /facturar ni de ningún otro.
// Uso: BANCO_OUT=<carpeta> node docs/master/evidencias/SCRUM-2040/verificar-tira-solo-gasto.mjs
import { abrir, ir, foto } from '../SCRUM-1658/banco/lib.mjs';
const JOB = Number(process.env.JOB || 77);
const s = await abrir(Number(process.env.ANCHO || 390), 844);
const bloqueadas = [];
try {
  await s.ctx.route('**/*', (route) => {
    const r = route.request();
    if (r.method() !== 'GET') { bloqueadas.push(r.method() + ' ' + r.url()); return route.abort(); }
    return route.continue();
  });
  await ir(s.page, '#jobs');
  await s.page.waitForTimeout(1500);
  await s.page.evaluate((id) => window.renderAppView('jobs-detail', { jobId: id }), JOB);
  await s.page.waitForTimeout(2500);
  // La pestaña «Facturas» del detalle y su «Factura del trabajo».
  const pestana = s.page.getByRole('tab', { name: /Facturas/ }).first();
  if (await pestana.count()) { await pestana.click(); await s.page.waitForTimeout(800); }
  await s.page.locator('[data-emision-de-todo-el-trabajo]').first().click();
  await s.page.waitForSelector('[data-factura-del-trabajo] [data-abrir-factura]', { timeout: 15000 });
  // Se desmarcan TODOS los partes y se marca SOLO el primer gasto elegible.
  const marcado = await s.page.evaluate(() => {
    const out = { partes: [], gastos: [] };
    document.querySelectorAll('[data-parte-elegible] input[type=checkbox]').forEach((c) => {
      if (c.checked) c.click();
      out.partes.push({ id: c.closest('[data-parte-elegible]').dataset.parteElegible, checked: c.checked });
    });
    let uno = false;
    document.querySelectorAll('[data-gasto-elegible] input[type=checkbox]').forEach((c) => {
      const id = c.closest('[data-gasto-elegible]').dataset.gastoElegible;
      if (!uno && !c.disabled) { if (!c.checked) c.click(); uno = true; } else if (c.checked) c.click();
      out.gastos.push({ id, checked: c.checked, disabled: c.disabled });
    });
    return out;
  });
  console.log('marcado:', JSON.stringify(marcado));
  // El gasto se elige con su precio al cliente (vacío de serie): se rellena en el navegador, no se guarda.
  const precio = s.page.getByLabel('Precio al cliente').first();
  if (await precio.count()) { await precio.fill('20'); await precio.blur(); await s.page.waitForTimeout(400); }
  await foto(s, 'scrum2040b-1-eleccion-solo-gasto', true);
  await s.page.locator('[data-abrir-factura]').first().click();
  await s.page.waitForTimeout(3000);
  const tira = await s.page.evaluate(() => {
    const cajas = [...document.querySelectorAll('[data-cambiar-lo-elegido]')].map((b) => b.parentElement);
    return cajas.map((f) => f.innerText.replace(/\s+/g, ' ').trim());
  });
  console.log('tira:', JSON.stringify(tira));
  const fila = s.page.locator('[data-cambiar-lo-elegido]').first();
  // Al centro: la cabecera fija de la app tapa lo que queda arriba del todo.
  if (await fila.count()) { await fila.evaluate((b) => b.parentElement.scrollIntoView({ block: 'center' })); await s.page.waitForTimeout(400); }
  console.log(await foto(s, 'scrum2040b-2-editor-tira', false));
  console.log(await foto(s, 'scrum2040b-3-editor-entero', true));
  console.log('bloqueadas:', bloqueadas.length ? bloqueadas.join(' ; ') : 'ninguna');
  if (s.log.length) console.log('log:', s.log.join('\n'));
} finally { await s.browser.close(); }
