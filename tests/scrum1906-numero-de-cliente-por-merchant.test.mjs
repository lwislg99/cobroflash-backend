// tests/scrum1906-numero-de-cliente-por-merchant.test.mjs — SCRUM-1906 (Hotfix del piloto, carril S1)
//
// 🔴 EL DEFECTO (lo vieron el fundador y el PILOTO-1): la lista de clientes pintaba `"#" + c.id`, el id
// GLOBAL de la tabla. El primer cliente de una empresa nueva salía como «#812»: la numeración parecía
// de toda la plataforma, y delataba su volumen (el mismo defecto que SCRUM-592 quitó a los presupuestos).
//
// LA CURA: `Customer.numero`, correlativo POR MERCHANT, reservado con el contador `Merchant.nextCustomerNumber`
// en la MISMA transacción que crea la fila. Contador y no `ROW_NUMBER` en la consulta: los clientes se
// borran de verdad, y numerar al leer correría los números — el «cliente 12» apuntado en papel pasaría a
// ser otro. El `id` no se toca: de él viven las FKs y la API.
//
// Tres capas:
//   A · la lista MONTADA en el banco de vistas: pinta `#numero`, nunca el id; sin número, «—».
//   B · el censo, por AST: todo `customer.create` de `src/` reserva su número (un camino nuevo que se lo
//       salte crearía clientes sin número, que la lista enseñaría como «—» sin que nada se queje).
//   C · contra el banco desechable, con DOS merchants: cada uno empieza en 1, un borrado no devuelve su
//       número, y diez altas a la vez no repiten.
import './_staging-db.mjs';
import { URL_BANCO } from './_banco-libro.mjs'; // SCRUM-1599f: segundo destino (LIBRO_PG_URL), inerte con el gate de staging
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { withMerchant } from './_merchant-fixture.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ENABLED = process.env.QA_DB_TEST === '1' || URL_BANCO !== '';

// ── A · la lista ─────────────────────────────────────────────────────────────────────────────────
const ticks = async () => { for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 0)); };
const filasDe = (c) => todos(c).filter((n) => n.tagName === 'TR' && todos(n).some((h) => h.tagName === 'TD'));
const celdas = (fila) => todos(fila).filter((n) => n.tagName === 'TD');

test('SCRUM-1906 · A · la lista de clientes pinta el número POR EMPRESA (#1, #2), nunca el id de la tabla', async () => {
  const lote = [
    { id: 812, numero: 1, name: 'Primera del piloto' },
    { id: 4377, numero: 2, name: 'Segunda del piloto' },
    { id: 905, numero: null, name: 'Anterior a la columna' },
  ];
  const banco = cargarDashboard(RAIZ, { rol: 'admin', datos: (ruta) => (ruta.startsWith('/admin/customers') ? lote.map((c) => ({ ...c })) : {}) });
  const r = await pintarVista(banco, 'renderCustomersView');
  assert.equal(r.error, null, `SUELO: la lista no se monta: ${r.error}`);
  await ticks();
  const filas = filasDe(r.contenedor);
  assert.equal(filas.length, 3, 'SUELO: tres filas');
  const numeros = filas.map((f) => celdas(f).map((td) => String(td.textContent || '').trim()).find((t) => /^#\d+$|^—$/.test(t)) ?? null);
  assert.deepEqual(numeros, ['#1', '#2', '—'], '🔴 la lista no pinta el número por empresa (o pinta el id global)');
  const todoElTexto = filas.map((f) => String(f.textContent || '')).join(' ');
  for (const id of ['812', '4377', '905']) assert.ok(!todoElTexto.includes(`#${id}`), `🔴 la lista enseña el id global #${id}`);
});

// ── B · el censo de los caminos que crean clientes ───────────────────────────────────────────────
const ts = createRequire(path.join(RAIZ, 'package.json'))('typescript');
function ficherosTs(dir) {
  const salida = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) salida.push(...ficherosTs(p));
    else if (e.name.endsWith('.ts')) salida.push(p);
  }
  return salida;
}

test('SCRUM-1906 · B · todo `customer.create` de src/ escribe `numero`, y su fichero lo reserva con reservarNumeroDeCliente', () => {
  const ficheros = ficherosTs(path.join(RAIZ, 'src'));
  const altas = [];
  const fallos = [];
  for (const f of ficheros) {
    const fuente = fs.readFileSync(f, 'utf8');
    const sf = ts.createSourceFile(f, fuente, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
    let reserva = false;
    const enFichero = [];
    const ver = (n) => {
      if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'reservarNumeroDeCliente') reserva = true;
      if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && n.expression.name.text === 'create'
        && ts.isPropertyAccessExpression(n.expression.expression) && n.expression.expression.name.text === 'customer') {
        const arg = n.arguments[0];
        const data = arg && ts.isObjectLiteralExpression(arg)
          ? arg.properties.find((p) => p.name && p.name.getText(sf) === 'data') : null;
        const conNumero = !!(data && ts.isPropertyAssignment(data) && ts.isObjectLiteralExpression(data.initializer)
          && data.initializer.properties.some((p) => p.name && p.name.getText(sf) === 'numero'));
        const donde = `${path.relative(RAIZ, f).replace(/\\/g, '/')}:${sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1}`;
        enFichero.push(donde);
        if (!conNumero) fallos.push(`${donde}: el \`data\` no lleva \`numero\``);
      }
      ts.forEachChild(n, ver);
    };
    ver(sf);
    altas.push(...enFichero);
    if (enFichero.length && !reserva) fallos.push(`${enFichero.join(', ')}: el fichero no llama a reservarNumeroDeCliente`);
  }
  // SUELO: los tres caminos medidos el 2-dic-2026 (alta del panel, alta por cobro y alta por el bot).
  assert.ok(ficheros.length > 200, `CIEGO: sólo ${ficheros.length} ficheros .ts en src/`);
  assert.ok(altas.length >= 3, `CIEGO: sólo ${altas.length} \`customer.create\` en src/ (se midieron 3): ${altas.join(' · ')}`);
  assert.deepEqual(fallos, [], `🔴 hay altas de cliente sin número por empresa (población: ${altas.length} altas en ${ficheros.length} ficheros)`);
});

// ── C · contra el banco, con DOS merchants ──────────────────────────────────────────────────────
test('SCRUM-1906 · C · cada empresa empieza en 1, un borrado no devuelve su número y diez altas a la vez no repiten',
  { skip: !ENABLED && 'sin QA_DB_TEST=1 ni LIBRO_PG_URL · npm run test:staging:gated' }, async () => {
    const { prisma } = await import('../dist/core/db/prisma.js');
    const { createCustomer, listCustomers } = await import('../dist/modules/system/customerAdmin.js');
    const s = `${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
    await withMerchant(prisma, { name: 'QA 1906 A', email: `qa-1906a-${s}@test.local` }, async (a) => {
      await withMerchant(prisma, { name: 'QA 1906 B', email: `qa-1906b-${s}@test.local` }, async (b) => {
        const a1 = await createCustomer(a.id, { name: 'A uno' });
        const b1 = await createCustomer(b.id, { name: 'B uno' });
        const a2 = await createCustomer(a.id, { name: 'A dos' });
        assert.deepEqual([a1.numero, b1.numero, a2.numero], [1, 1, 2], '🔴 la numeración no es por empresa');
        assert.notEqual(a1.id, a1.numero, 'SUELO: el id global y el número no coinciden por casualidad');

        await prisma.customer.delete({ where: { id: a2.id } });
        const a3 = await createCustomer(a.id, { name: 'A tres' });
        assert.equal(a3.numero, 3, '🔴 un cliente borrado devolvió su número: el «2» apuntado en papel sería otro');

        const diez = await Promise.all(Array.from({ length: 10 }, (_, i) => createCustomer(b.id, { name: `B simultáneo ${i}` })));
        const nums = diez.map((c) => c.numero).sort((x, y) => x - y);
        assert.deepEqual(nums, [2, 3, 4, 5, 6, 7, 8, 9, 10, 11], `🔴 altas simultáneas repiten o saltan número: ${nums.join(',')}`);

        const lista = await listCustomers(a.id);
        const filas = Array.isArray(lista) ? lista : (lista.items || lista.clientes || []);
        assert.deepEqual(filas.map((c) => c.numero).sort(), [1, 3], '🔴 la API de la lista no sirve el número');
      });
    });
  });
