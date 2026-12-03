// SCRUM-1918 (hotfix del piloto, SCRUM-1893) · EL GASTO PINTABA «—» EN LA FICHA DEL TRABAJO.
//
// La sección «Gastos» de la ficha (`jobDetailView.js`, SCRUM-370) pide `GET /admin/jobs/:id/gastos`,
// que responde con `listExpenses` (`expenses.service.ts`). El servicio devuelve el campo `concept`,
// y la vista leía `g.description || g.concepto || '—'`: ninguno de los dos existe en la respuesta,
// así que el profesional veía «—» en lugar del concepto que había tecleado.
//
// La fila del banco NO está escrita a mano: sus claves son las del `select` REAL de la lista
// (`CAMPOS_DE_LA_LISTA`, leído por AST). Si mañana el servicio renombra `concept`, cae el primer
// test, no un falso verde con un dato inventado.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const ts = require('typescript');

// ═══ LO QUE LA RUTA DEVUELVE DE VERDAD ═════════════════════════════════════════════════════════
function camposDeLaLista() {
  const ruta = path.join(RAIZ, 'src/modules/expenses/domain/expenses.service.ts');
  const sf = ts.createSourceFile(ruta, fs.readFileSync(ruta, 'utf8'), ts.ScriptTarget.Latest, true);
  let claves = null;
  const visitar = (n) => {
    if (ts.isVariableDeclaration(n) && n.name.getText(sf) === 'CAMPOS_DE_LA_LISTA') {
      let ini = n.initializer;
      while (ini && (ts.isAsExpression(ini) || ts.isParenthesizedExpression(ini))) ini = ini.expression;
      if (ini && ts.isObjectLiteralExpression(ini)) {
        claves = ini.properties.filter(ts.isPropertyAssignment).map((p) => p.name.getText(sf));
      }
    }
    ts.forEachChild(n, visitar);
  };
  visitar(sf);
  return claves;
}

test('SCRUM-1918 · la lista de gastos devuelve el concepto como `concept` (ni `description` ni `concepto`)', () => {
  const claves = camposDeLaLista();
  assert.ok(Array.isArray(claves) && claves.length > 5,
    `🔴 CIEGO: no encuentro CAMPOS_DE_LA_LISTA en expenses.service.ts (${JSON.stringify(claves)})`);
  assert.ok(claves.includes('concept'), '🔴 el servicio ya no devuelve `concept`: revisa la vista');
  assert.ok(!claves.includes('description') && !claves.includes('concepto'),
    '🔴 el servicio devuelve otro nombre para el concepto: este banco hay que rehacerlo');
});

// ═══ LA FICHA MONTADA, CON UNA FILA DE LA FORMA REAL ══════════════════════════════════════════
function filaReal(extra) {
  const fila = {};
  for (const k of camposDeLaLista()) fila[k] = null;
  return Object.assign(fila, { quote: { id: 40 }, provider: null, trabajo: null }, extra);
}

async function montar(gastos) {
  const banco = cargarDashboard(RAIZ);
  const job = {
    id: 7, status: 'en_curso', createdAt: '2026-09-01T09:00:00Z', titulo: 'Cambio de caldera',
    customer: { id: 3, name: 'Comunidad' }, asignados: [], operario: null, quoteId: 40,
    albaranes: [], gastos: [], partes: [], notes: '', quote: { currency: 'EUR' }, direccion: null,
  };
  banco.ctx.apiRequest = async (u) => {
    if (/\/admin\/team/.test(u)) return [];
    if (/\/admin\/merchant/.test(u)) return { name: 'Taller', timezone: 'UTC' };
    if (/\/admin\/partes/.test(u)) return { partes: [] };
    if (/\/gastos$/.test(u)) return { gastos };
    return job;
  };
  banco.ctx.appUserRole = 'admin';
  const r = await pintarVista(banco, 'renderJobDetailView');
  assert.equal(r.error, null, `🔴 SUELO: la vista no monta (${r.error && r.error.message})`);
  await new Promise((res) => setTimeout(res, 0));
  return r;
}

const texto = (n) => String(n.textContent || '').trim();
const filasDeGasto = (cont) => todos(cont).filter((n) =>
  (n.dataset && n.dataset.gasto) || (n.getAttribute && n.getAttribute('data-gasto')));

test('SCRUM-1918 · 🔴 la fila del gasto enseña el CONCEPTO guardado, no «—»', async () => {
  const r = await montar([
    filaReal({ id: 501, concept: 'Tubo de cobre 22 mm', amount: 18.4, currency: 'EUR', date: '2026-12-01T10:00:00Z' }),
  ]);
  const filas = filasDeGasto(r.contenedor);
  assert.equal(filas.length, 1, `🔴 CIEGO: no se pintó la fila del gasto (${filas.length})`);
  const primera = texto(filas[0].children ? filas[0].children[0] : filas[0].firstChild);
  assert.equal(primera, 'Tubo de cobre 22 mm', `🔴 el concepto real no se pinta: sale «${primera}»`);
});

test('SCRUM-1918 · sin concepto (dato viejo vacío) sigue saliendo «—», no «undefined» ni vacío', async () => {
  const r = await montar([
    filaReal({ id: 502, concept: '', amount: 5, currency: 'EUR', date: '2026-12-01T10:00:00Z' }),
  ]);
  const filas = filasDeGasto(r.contenedor);
  assert.equal(filas.length, 1, '🔴 CIEGO: no se pintó la fila del gasto');
  const primera = texto(filas[0].children ? filas[0].children[0] : filas[0].firstChild);
  assert.equal(primera, '—');
});
