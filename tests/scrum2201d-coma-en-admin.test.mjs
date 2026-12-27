// tests/scrum2201d-coma-en-admin.test.mjs — SCRUM-2201 (d)
//
// EN `admin.html`, «12,50» Y «1.234,56» VIAJAN COMO LO QUE DICEN. Sus dos casillas eran `type="number"`:
// con el navegador en inglés, 12,50 se mandaba como 1250. Ahora son de texto y la página lee el número.
//
// Se ejecuta el script de verdad de la página, con el envío recogido aquí. El IVA lo para el navegador con
// el `pattern` de la casilla, así que se comprueba con la expresión tal y como la compila el navegador.
//
// 🔴 LO QUE NO PRUEBA: un navegador. Se midió aparte: `docs/master/SCRUM-2201.md`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HTML = fs.readFileSync(path.join(RAIZ, 'public/admin.html'), 'utf8');

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // La casilla vuelve a comerse la coma antes de que nadie la lea.
    fichero: 'public/admin.html',
    de: 'id="qq-amount"\n                      type="text"',
    a: 'id="qq-amount"\n                      type="number"',
    cae: 'SCRUM-2201d · las dos casillas son de texto, con teclado de decimales',
  },
  {
    // Se vuelve a leer hasta donde se entienda: «12,50» son 12.
    fichero: 'public/admin.html',
    de: 'const amount = leerDecimal(amountStr);',
    a: 'const amount = parseFloat(amountStr);',
    cae: 'SCRUM-2201d · el importe viaja como se escribió, con coma, con punto y con miles',
  },
  {
    // El IVA con coma pierde los decimales.
    fichero: 'public/admin.html',
    de: "const taxPercent = leerDecimal(taxStr.trim() || '0');",
    a: "const taxPercent = parseFloat(taxStr.trim() || '0');",
    cae: 'SCRUM-2201d · el IVA también, y vacío sigue siendo 0',
  },
  {
    // «1.234» elige una de sus dos lecturas.
    fichero: 'public/admin.html',
    de: '((\\.\\d{3}){2,}|(,\\d{3}){2,})$/.test(s)',
    a: '((\\.\\d{3})+|(,\\d{3})+)$/.test(s)',
    cae: 'SCRUM-2201d · un importe que no se entiende no se envía: sale el aviso que ya había',
  },
  {
    // Un IVA que no es un número llega al envío.
    fichero: 'public/admin.html',
    de: 'if (Number.isNaN(taxPercent)) return;',
    a: '',
    cae: 'SCRUM-2201d · un IVA que no se entiende no se envía, ni como 0',
  },
  {
    // El navegador deja de parar un IVA de más de 100.
    fichero: 'public/admin.html',
    de: '|[0-9]{1,2}([.,][0-9]?)?|',
    a: '|[0-9]{1,3}([.,][0-9]?)?|',
    cae: 'SCRUM-2201d · un IVA que no se entiende no se envía, ni como 0',
  },
];

/** La etiqueta `<input>` de esa casilla, tal como está en la página. */
function etiqueta(id) {
  const m = new RegExp(`<input\\s+id="${id}"[^>]*>`).exec(HTML);
  assert.ok(m, `SUELO: la página no tiene la casilla ${id}`);
  return m[0];
}
const atributo = (id, a) => (new RegExp(`\\s${a}="([^"]*)"`).exec(etiqueta(id)) || [])[1];

/** Rellena y envía: devuelve la línea que viaja (o `null`) y el aviso de la página. */
async function enviar(importe, iva = '21') {
  const trozos = [...HTML.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)];
  assert.equal(trozos.length, 1, 'SUELO: la página ya no tiene un solo script suyo');
  const cosas = {};
  const el = (id) => (cosas[id] ||= {
    hijo: { textContent: '' }, querySelector() { return this.hijo; }, appendChild() {},
    value: '', textContent: '', innerHTML: '', className: '', disabled: false, classList: { add() {}, remove() {}, toggle() {} },
  });
  Object.assign(el('qq-customer'), { value: '7' });
  Object.assign(el('qq-concept'), { value: 'Grifo' });
  Object.assign(el('qq-amount'), { value: importe });
  Object.assign(el('qq-tax'), { value: iva });
  let linea = null;
  const ctx = vm.createContext({
    console,
    document: { getElementById: el, addEventListener() {} },
    fetch: async (url, o) => {
      assert.equal(url, '/quote/create', 'SUELO: un envío que este banco no conoce');
      linea = JSON.parse(o.body).lines[0];
      return { ok: true, json: async () => ({ id: 1 }) };
    },
  });
  vm.runInContext(trozos[0][1], ctx);
  await vm.runInContext('handleQuickQuote({ preventDefault() {} })', ctx);
  return { linea, aviso: el('qq-status').hijo.textContent };
}

test('SCRUM-2201d · las dos casillas son de texto, con teclado de decimales', () => {
  for (const id of ['qq-amount', 'qq-tax']) {
    assert.equal(atributo(id, 'type'), 'text', `🔴 ${id} puede volver a comerse la coma`);
    assert.equal(atributo(id, 'inputmode'), 'decimal');
  }
});

test('SCRUM-2201d · el importe viaja como se escribió, con coma, con punto y con miles', async () => {
  for (const [t, sale] of [
    ['12,50', 12.5],
    ['12.50', 12.5],
    [',5', 0.5],
    ['12', 12],
    ['12,', 12],
    [' 12,50 € ', 12.5],
    ['1234,56', 1234.56],
    ['1.234,56', 1234.56],
    ['1,234.56', 1234.56],
    ['1.234.567,8', 1234567.8],
    ['1.234.567', 1234567],
    ['1,234,567', 1234567],
  ]) assert.equal((await enviar(t)).linea?.price, sale, `🔴 «${t}»`);
});

test('SCRUM-2201d · un importe que no se entiende no se envía: sale el aviso que ya había', async () => {
  for (const t of ['1.234', '1,234', 'unos 12', '12,5,3', '12 50', '12,505', '1.23,4', '0.123,4', '1.234,567', '-5', '0', '.', 'abc', '1e3']) {
    const r = await enviar(t);
    assert.equal(r.linea, null, `🔴 «${t}» se envía como ${r.linea?.price}`);
    assert.equal(r.aviso, 'El importe debe ser un número mayor que 0.', `🔴 «${t}» no avisa`);
  }
});

test('SCRUM-2201d · el IVA también, y vacío sigue siendo 0', async () => {
  for (const [t, sale] of [
    ['21', 0.21],
    ['5,2', 0.052],
    ['5.2', 0.052],
    ['21 %', 0.21],
    ['100', 1],
    ['0', 0],
    ['', 0],
    [' ', 0],
  ]) {
    const { linea } = await enviar('10', t);
    assert.ok(linea && Math.abs(linea.tax - sale) < 1e-9, `🔴 «${t}» viaja como ${linea?.tax}`);
  }
});

test('SCRUM-2201d · un IVA que no se entiende no se envía, ni como 0', async () => {
  // Como lo compila el navegador: entero y con la bandera `v`.
  const deja = new RegExp(`^(?:${atributo('qq-tax', 'pattern')})$`, 'v');
  for (const t of ['', ' ', '21', '5,2', '5.2', ',5', '5,', '100', '100,0', '21 %']) assert.ok(deja.test(t), `🔴 el navegador no deja escribir «${t}»`);
  for (const t of ['abc', '101', '100,5', '5,25', '-5', '%', '.', '2 1', '1.234,5']) assert.ok(!deja.test(t), `🔴 el navegador deja pasar «${t}»`);
  for (const t of ['abc', '2 1', '%', '5,2,1']) assert.equal((await enviar('10', t)).linea, null, `🔴 «${t}» se envía`);
});
