// SCRUM-1757 · ¿cabe el filtro de técnico en su barra, en yaqu.app? Solo lee (cuenta +qa).
//   node docs/master/evidencias/SCRUM-1757/medir-en-vivo.mjs      EXIT 0 cabe · 1 se sale · 2 no supe medir
import * as h from '../SCRUM-1658/banco/lib.mjs';

let mal = 0;
let ciego = 0;
for (const [w, alto] of [[320, 700], [390, 844], [1280, 900]]) {
  const s = await h.abrir(w, alto);
  try {
    await h.ir(s.page, '#jobs');
    await s.page.waitForSelector('#jobs-filtro-tecnico-select', { timeout: 15000 });
    const m = await s.page.evaluate(() => {
      const b = document.querySelector('.jobs-pantalla .jobs-barra');
      const fin = b.getBoundingClientRect().right - parseFloat(getComputedStyle(b).paddingRight);
      const sel = [...b.querySelectorAll('select, input')].map((e) => {
        const r = e.getBoundingClientRect();
        return { id: e.id || 'cobro', fin: r.right, alto: r.height };
      });
      return { vp: innerWidth, fin, sel };
    });
    const fuera = m.sel.filter((e) => e.fin > m.fin + 0.5);
    if (fuera.length) mal++;
    const cotas = m.sel.map((e) => `${e.id} acaba en ${e.fin.toFixed(1)} (alto ${e.alto.toFixed(0)})`).join(' · ');
    console.log(`${w}: ${fuera.length ? 'SE SALE' : 'cabe'} · ventana ${m.vp} · la barra acaba en ${m.fin.toFixed(1)} · ${cotas}`);
    await h.foto(s, `1757-vivo-${w}`, false);
  } catch (e) {
    ciego++;
    console.log(`${w}: NO SUPE MEDIR · ${String(e).slice(0, 200)}`);
  }
  await s.browser.close();
}
process.exit(mal ? 1 : ciego ? 2 : 0);
