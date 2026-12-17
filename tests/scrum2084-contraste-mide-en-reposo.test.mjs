// tests/scrum2084-contraste-mide-en-reposo.test.mjs — SCRUM-2084
//
// `guard-contraste` esperaba 600 ms fijos y a veces medía a mitad de un fundido: rojo falso en
// /consultoria (alfa 0,004, ratio 1,01). Ahora mide con la página en reposo (`_medir-en-reposo.mjs`).
//
// Aquí se usa el medidor DE VERDAD del guard, sacado de su fuente por AST: el guard arranca un
// navegador al importarlo, así que no se puede importar. Cada caso es una página sintética.
// Sin navegador donde mirar, los casos de navegador se SALTAN con su motivo; el de cableado corre siempre.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import puppeteer from 'puppeteer-core';
import { lanzarNavegador, resolverNavegador } from '../scripts/_navegador.mjs';
import { medirEnReposo } from '../scripts/_medir-en-reposo.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FUENTE = fs.readFileSync(path.join(RAIZ, 'scripts', 'guard-contraste.mjs'), 'utf8');

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // Vuelve el defecto: se mide sin mirar si algo se mueve.
    fichero: 'scripts/_medir-en-reposo.mjs',
    de: 'if (moviendose.length) quietaDesde = ahora;',
    a: 'if (moviendose.length < 0) quietaDesde = ahora;',
    cae: 'SCRUM-2084 · a mitad del fundido',
  },
  {
    // Una animación infinita vuelve a esperarse: la página no llega nunca al reposo.
    fichero: 'scripts/_medir-en-reposo.mjs',
    de: 'a.effect.getComputedTiming().endTime !== Infinity',
    a: 'a.effect.getComputedTiming().endTime !== -1',
    cae: 'SCRUM-2084 · una animación infinita no se espera',
  },
  {
    // Se deja de recorrer la página: lo que se revela al bajar se queda en opacidad 0 y no se mide.
    fichero: 'scripts/_medir-en-reposo.mjs',
    de: "scrollTo({ top: y, behavior: 'instant' });",
    a: "scrollTo({ top: 0, behavior: 'instant' });",
    cae: 'SCRUM-2084 · lo que sólo se ve al bajar hasta ello también se mide',
  },
  {
    // El guard vuelve a medir por su cuenta, sin esperar.
    fichero: 'scripts/guard-contraste.mjs',
    de: 'const filas = await medirEnReposo(page, medirEnPagina);',
    a: 'const filas = await page.evaluate(medirEnPagina);',
    cae: 'SCRUM-2084 · el guard mide SIEMPRE por `medirEnReposo`',
  },
];

const arbol = ts.createSourceFile('guard-contraste.mjs', FUENTE, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
function recorrer(n, ver) { ver(n); ts.forEachChild(n, (h) => recorrer(h, ver)); }

/** El medidor del guard, tal cual está escrito. */
function medidorDelGuard() {
  const f = arbol.statements.find((s) => ts.isFunctionDeclaration(s) && s.name?.text === 'medirEnPagina');
  assert.ok(f, 'CIEGO: `guard-contraste.mjs` ya no tiene una función `medirEnPagina`');
  return f.getText(arbol);
}
const bajoUmbral = (filas) => filas.filter((f) => f.ratio < f.umbral);

const navegador = resolverNavegador();
const SIN_NAVEGADOR = { skip: !navegador.ok && `sin navegador donde mirar (resolverNavegador): ${navegador.motivo}` };

async function conPagina(html, hacer) {
  const nav = await lanzarNavegador(puppeteer, { headless: true, args: ['--disable-gpu', '--no-first-run'] });
  try {
    const page = await nav.newPage();
    await page.setContent(`<!doctype html><html lang="es"><body style="background:rgb(8,9,10)">${html}</body></html>`);
    return await hacer(page);
  } finally {
    await nav.close();
  }
}

// La cifra de /consultoria, en pequeño: blanca → transparente (transición), quieta un momento, y de
// vuelta al blanco con otra transición. El hueco entre las dos (300 ms) es menor que la ventana de
// reposo: si el medidor se conformara con una sola comprobación, mediría ahí y no vería la cifra.
const CIFRA = `<b id="c" style="color:rgb(247,248,248);transition:color .7s">576</b>
<p style="color:rgb(247,248,248)">texto fijo</p>`;

test('SCRUM-2084 · a mitad del fundido la lectura directa da el rojo falso, y en reposo no', SIN_NAVEGADOR, async () => {
  const medir = medidorDelGuard();
  await conPagina(CIFRA, async (page) => {
    // La transición se clava casi al final, en vez de esperarla por reloj: el caso sale siempre igual.
    const directa = await page.evaluate(`(() => {
      const c = document.getElementById('c');
      getComputedStyle(c).color;
      c.style.color = 'transparent';
      const [a] = document.getAnimations();
      a.pause(); a.currentTime = 600;
      const filas = (${medir})();
      a.play();
      setTimeout(() => { c.style.color = 'rgb(247,248,248)'; }, 400);
      return filas;
    })()`);
    const falsos = bajoUmbral(directa);
    assert.equal(falsos.length, 1, `el caso tiene que morder: a mitad del fundido hay un rojo falso; hay ${falsos.length}`);
    assert.equal(falsos[0].muestra, '576');
    assert.match(falsos[0].texto, /^rgba\(/, 'el rojo falso viene de un color a medio fundir');

    const filas = await medirEnReposo(page, medir);
    assert.deepEqual(bajoUmbral(filas), [], 'en reposo no queda ningún rojo');
    // Y no está en verde por no mirarla: la cifra se ha MEDIDO, ya en blanco.
    assert.deepEqual(filas.map((f) => [f.muestra, f.texto]),
      [['576', 'rgb(247, 248, 248)'], ['texto fijo', 'rgb(247, 248, 248)']]);
  });
});

test('SCRUM-2084 · CONTROL POSITIVO: un texto con poco contraste de verdad sigue cayendo, también si entra con un fundido', SIN_NAVEGADOR, async () => {
  const medir = medidorDelGuard();
  await conPagina(`<p style="color:rgb(60,60,60)">quieto</p>
    <p id="c" style="color:rgb(247,248,248);transition:color .7s">entra</p>`, async (page) => {
    await page.evaluate(`(() => {
      const c = document.getElementById('c');
      getComputedStyle(c).color;
      c.style.color = 'rgb(60,60,60)';
    })()`);
    const malos = bajoUmbral(await medirEnReposo(page, medir));
    assert.deepEqual(malos.map((f) => [f.muestra, f.texto, f.umbral]),
      [['quieto', 'rgb(60, 60, 60)', 4.5], ['entra', 'rgb(60, 60, 60)', 4.5]]);
  });
});

test('SCRUM-2084 · lo que sólo se ve al bajar hasta ello también se mide', SIN_NAVEGADOR, async () => {
  const medir = medidorDelGuard();
  await conPagina(`<div style="height:4000px"></div>
    <p id="r" style="color:rgb(60,60,60);opacity:0;transition:opacity .7s">abajo</p>
    <script>
      new IntersectionObserver((es, o) => es.forEach((e) => {
        if (e.isIntersecting) { e.target.style.opacity = 1; o.unobserve(e.target); }
      })).observe(document.getElementById('r'));
    </script>`, async (page) => {
    assert.deepEqual(await page.evaluate(`(${medir})()`), [], 'el caso tiene que morder: sin bajar, no hay nada que medir');
    const malos = bajoUmbral(await medirEnReposo(page, medir));
    assert.deepEqual(malos.map((f) => [f.muestra, f.texto]), [['abajo', 'rgb(60, 60, 60)']]);
  });
});

test('SCRUM-2084 · si la página se va a otra mientras se espera, se mide la de destino', SIN_NAVEGADOR, async () => {
  const medir = medidorDelGuard();
  await conPagina('<p style="color:rgb(247,248,248)">origen</p>', async (page) => {
    // La página de destino la sirve el propio navegador: sin puerto y sin red.
    await page.setRequestInterception(true);
    page.on('request', (p) => p.respond({ contentType: 'text/html; charset=utf-8', body: '<!doctype html><p>destino</p>' }));
    await page.evaluate(`void setTimeout(() => { location.href = 'http://destino.invalid/'; }, 150)`);
    const filas = await medirEnReposo(page, medir);
    assert.deepEqual(filas.map((f) => f.muestra), ['destino']);
  });
});

test('SCRUM-2084 · una animación infinita no se espera, y lo que no para LANZA en vez de dar verde', SIN_NAVEGADOR, async () => {
  const medir = medidorDelGuard();
  await conPagina('<p id="c" style="color:rgb(247,248,248)">gira</p>', async (page) => {
    await page.evaluate(`void document.getElementById('c').animate([{ left: '0' }, { left: '9px' }], { duration: 300, iterations: Infinity })`);
    const filas = await medirEnReposo(page, medir, { ventanaMs: 200, topeMs: 3000 });
    assert.equal(filas.length, 1);

    await page.evaluate(`void document.getElementById('c').animate([{ left: '0' }, { left: '9px' }], { duration: 600000, id: 'eterna' })`);
    await assert.rejects(medirEnReposo(page, medir, { ventanaMs: 200, topeMs: 800 }),
      /no se quedó quieta en 800 ms \(en marcha: eterna\)/);
  });
});

// Sin navegador: páginas de mentira, para la parte que corre en Node.
test('SCRUM-2084 · con páginas fabricadas: devuelve lo medido, y sin reposo o con un error ajeno LANZA', async () => {
  const medir = () => [];
  assert.deepEqual(await medirEnReposo({ evaluate: async () => ({ medida: ['fila'] }) }, medir), ['fila']);
  await assert.rejects(medirEnReposo({ evaluate: async () => ({ sinReposo: ['color', 'color'] }) }, medir, { topeMs: 7 }),
    /no se quedó quieta en 7 ms \(en marcha: color\)/);

  let veces = 0;
  const seVa = (cuantas) => async () => {
    veces += 1;
    if (veces <= cuantas) throw new Error('Execution context was destroyed, most likely because of a navigation.');
    return { medida: ['destino'] };
  };
  // Una sola redirección puede tumbar varias lecturas seguidas, y /dashboard/products.html encadena dos:
  // con un cupo de intentos, una máquina lenta lo agotaba y la página salía ciega (CI del PR #3733).
  assert.deepEqual(await medirEnReposo({ evaluate: seVa(8) }, medir, { pasoMs: 1 }), ['destino']);
  assert.equal(veces, 9);
  veces = 0;
  await assert.rejects(medirEnReposo({ evaluate: seVa(Infinity) }, medir, { topeMs: 60, pasoMs: 5 }), /context was destroyed/,
    'una página que redirige sin parar no se reintenta para siempre: vence el tope');
  veces = 0;
  await assert.rejects(medirEnReposo({ evaluate: async () => { veces += 1; throw new Error('otra cosa'); } }, medir), /otra cosa/);
  assert.equal(veces, 1, 'un error que no es una redirección no se reintenta ni se calla');
});
test('SCRUM-2084 · el guard mide SIEMPRE por `medirEnReposo`, sin plazo fijo, y /consultoria sigue dentro', () => {
  const usos = [];
  let plazos = 0;
  recorrer(arbol, (n) => {
    if (ts.isIdentifier(n) && n.text === 'medirEnPagina' && !ts.isFunctionDeclaration(n.parent)) usos.push(n.parent.getText(arbol));
    if (ts.isCallExpression(n) && n.expression.getText(arbol) === 'setTimeout') plazos += 1;
  });
  assert.deepEqual(usos, ['medirEnReposo(page, medirEnPagina)']);
  assert.equal(plazos, 0, 'el guard no vuelve a esperar por reloj');
  assert.ok(fs.existsSync(path.join(RAIZ, 'public', 'consultoria', 'index.html')), 'CIEGO: /consultoria ya no está donde el guard la deriva');
  let nombrada = 0;
  recorrer(arbol, (n) => { if (ts.isStringLiteralLike(n) && n.text.includes('consultoria')) nombrada += 1; });
  assert.equal(nombrada, 0, 'el guard no nombra /consultoria en ningún literal: ni exenta ni conocida');
});
