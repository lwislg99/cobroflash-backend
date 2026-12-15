// tests/scrum2020-la-mesa-acepta-los-puestos-de-carriles.test.mjs — SCRUM-2020 (J6)
//
// Sin gate, sin BD, sin red. La sonda de la MESA de la cerradura de carril (`.claude/hooks/carril.mjs`,
// función `identidad`) aceptaba sólo `/^(S[0-5]|J[1-6]|ORQ)$/`: una mesa de S6 o S7 —los dos puestos que
// nacieron el 11-dic-2026 (SCRUM-2019)— salía «puesto no válido» y la cerradura PARABA (salida 2) toda
// edición del repo. La lista que acepta la mesa sale ahora de `PUESTOS` (`scripts/_carriles.mjs`), más
// `ORQ`, que no es un puesto de carril. Este test tampoco escribe la lista: la importa de ahí, para que el
// día que S0 añada un puesto la mesa y el test lo acepten sin que nadie los toque.
//
//   ① cada puesto de PUESTOS, y ORQ, en una mesa → `identidad` lo acepta (carpeta = puesto, sin rotura);
//   ② lo que no es un puesto EXACTO sale «no válido» (S8, J7, X1, s7, '', S70, JS1, un número, sin campo);
//   ③ la ayuda que imprime el hook sin identidad nombra el primer y el último puesto S y J de PUESTOS;
//   ④ de punta a punta, como lo midió el ticket: el hook lanzado como proceso, con mesa S7 editando su carril
//      (`public/consultoria/index.html`) sale 0, y con mesa S9 sale 2. El hook es PreToolUse: decide y no
//      escribe, así que la «edición» es sólo la ruta que se le pasa; el fichero no se abre.
// Población: la de ① se imprime y se cuadra con PUESTOS; ④ imprime sus casos.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { PUESTOS, reglaDe } from '../scripts/_carriles.mjs';
import { identidad } from '../.claude/hooks/carril.mjs';

// El catálogo del meta-guard (`scripts/meta-guard-mutaciones.mjs`, SCRUM-1387).
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // Vuelve la lista escrita a mano del defecto: S6 y S7 dejan de ser puestos para la mesa.
    fichero: '.claude/hooks/carril.mjs',
    de: '      if (!PUESTOS_DE_MESA.has(p)) carpetaRota',
    a: '      if (!/^(S[0-5]|J[1-6]|ORQ)$/.test(p)) carpetaRota',
    cae: 'SCRUM-2020 ① ·',
  },
  {
    // La mesa deja de exigir el puesto EXACTO: una minúscula o un hueco pasan por puesto.
    fichero: '.claude/hooks/carril.mjs',
    de: '      if (!PUESTOS_DE_MESA.has(p)) carpetaRota',
    a: '      if (!PUESTOS_DE_MESA.has(String(p).trim().toUpperCase())) carpetaRota',
    cae: 'SCRUM-2020 ② ·',
  },
  {
    // La ayuda vuelve a escribir el rango de S a mano.
    fichero: '.claude/hooks/carril.mjs',
    de: "const RANGO_S = rango('S');",
    a: "const RANGO_S = 'S0…S5';",
    cae: 'SCRUM-2020 ③ ·',
  },
];

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HOOK = path.join(RAIZ, '.claude', 'hooks', 'carril.mjs');
const MAPA = JSON.parse(fs.readFileSync(path.join(RAIZ, '.claude', 'carriles.json'), 'utf8'));
const DE_S7 = path.join(RAIZ, 'public/consultoria/index.html');
const DE_J1 = path.join(RAIZ, 'public/dashboard/js/invoicesView.js');
const ESTE = path.join(RAIZ, 'tests/scrum2020-la-mesa-acepta-los-puestos-de-carriles.test.mjs');

// Los `node` hijos NO heredan el entorno de la tanda (SCRUM-1349).
const entorno = { ...process.env };
delete entorno.FORCE_COLOR; delete entorno.NODE_OPTIONS; delete entorno.NODE_TEST_CONTEXT;

const tmp = (t) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'yaqu-2020-')); t.after(() => fs.rmSync(d, { recursive: true, force: true })); return d; };
const nombreDe = (p) => (p === 'ORQ' ? 'orquestador' : p.startsWith('S') ? `sesion-${p.slice(1)}` : `jv-j${p.slice(1)}`);

/** Carpeta de arranque de juguete: mesa (`.yaqu-puesto.json`, o `crudo`) y transcript con el nombre. */
function sesion(t, { nombre = null, mesa = undefined, crudo = undefined } = {}) {
  const dir = tmp(t);
  if (crudo !== undefined) fs.writeFileSync(path.join(dir, '.yaqu-puesto.json'), crudo);
  else if (mesa !== undefined) fs.writeFileSync(path.join(dir, '.yaqu-puesto.json'), JSON.stringify(mesa));
  const transcript = path.join(dir, 't.jsonl');
  fs.writeFileSync(transcript, nombre ? JSON.stringify({ type: 'agent-name', agentName: nombre }) + '\n' : '');
  return { dir, transcript };
}

function cerradura(s, fichero) {
  const r = spawnSync(process.execPath, [HOOK], {
    input: JSON.stringify({ tool_name: 'Edit', tool_input: { file_path: fichero }, transcript_path: s.transcript, cwd: s.dir }),
    env: { ...entorno, CLAUDE_PROJECT_DIR: s.dir },
    encoding: 'utf8',
  });
  return { codigo: r.status, err: r.stderr };
}

/** `S0…S7` / `J1…J6`, sacado de PUESTOS: el primero y el último de cada equipo. */
function rangoDe(letra) {
  const de = PUESTOS.filter((p) => p.startsWith(letra));
  return `${de[0]}…${de[de.length - 1]}`;
}

test('SCRUM-2020 ① · cada puesto de PUESTOS, y ORQ, es una mesa válida', (t) => {
  // Suelo: la población viene de PUESTOS; si el import llegara vacío, el bucle pasaría sin mirar nada.
  assert.ok(PUESTOS.some((p) => p.startsWith('S')) && PUESTOS.some((p) => p.startsWith('J')), `PUESTOS sin S o sin J: ${PUESTOS.join(' ')}`);
  // El caso del ticket está en la población (si no, este test no lo mide).
  assert.ok(PUESTOS.includes('S6') && PUESTOS.includes('S7'), `PUESTOS sin S6/S7: ${PUESTOS.join(' ')}`);
  const vistos = [];
  for (const p of [...PUESTOS, 'ORQ']) {
    for (const mesa of [{ puesto: p, nombre: nombreDe(p) }, { puesto: p }]) {
      const id = identidad({ proyecto: sesion(t, { mesa }).dir });
      assert.equal(id.carpetaRota, null, `mesa ${JSON.stringify(mesa)}: ${id.carpetaRota}`);
      assert.equal(id.carpeta, p, `mesa ${JSON.stringify(mesa)}`);
      assert.equal(id.puesto, p);
    }
    // Con la mesa Y su nombre de sesión: dicen lo mismo, no hay discrepancia.
    const s = sesion(t, { mesa: { puesto: p, nombre: nombreDe(p) } });
    const id = identidad({ proyecto: s.dir, nombre: nombreDe(p) });
    assert.equal(id.discrepa, false, `${p} con «${nombreDe(p)}»: carpeta ${id.carpeta}, nombre ${id.porNombre}`);
    vistos.push(p);
  }
  assert.equal(vistos.length, PUESTOS.length + 1, 'cada puesto de PUESTOS, más ORQ');
  console.log(`# población ①: ${vistos.length} mesas válidas (${vistos.join(' ')}), de PUESTOS (${PUESTOS.length}) + ORQ`);
});

test('SCRUM-2020 ② · lo que no es un puesto exacto sigue siendo una mesa rota', (t) => {
  // Positivo con el MISMO molde: S7 bien escrito pasa (sin él, estos negativos pasarían con una mesa que nunca lee).
  assert.equal(identidad({ proyecto: sesion(t, { mesa: { puesto: 'S7' } }).dir }).carpetaRota, null);
  const casos = ['S8', 'J7', 'J0', 'X1', 's7', ' S7', 'S7 ', '', 'S70', 'JS1', 'S', 'ORQS', 7, null];
  for (const p of casos) {
    const id = identidad({ proyecto: sesion(t, { mesa: { puesto: p } }).dir });
    assert.match(String(id.carpetaRota), /no válido/, `puesto ${JSON.stringify(p)} aceptado como mesa`);
    assert.equal(id.carpeta, null);
  }
  // Sin el campo «puesto».
  const sinCampo = identidad({ proyecto: sesion(t, { mesa: { nombre: 'sesion-7' } }).dir });
  assert.match(String(sinCampo.carpetaRota), /no válido/);
  console.log(`# población ②: ${casos.length + 1} mesas rotas, todas «no válido»`);
});

test('SCRUM-2020 ③ · la ayuda sin identidad nombra los puestos de PUESTOS, no una lista escrita', (t) => {
  const r = cerradura(sesion(t, { nombre: 'cobroflash-backend-41' }), DE_J1);
  assert.equal(r.codigo, 2, `sin identidad debe parar: ${r.err}`);
  assert.match(r.err, /SIN IDENTIDAD/);
  for (const letra of ['S', 'J']) {
    const rango = rangoDe(letra);
    assert.ok(r.err.includes(`(${rango})`), `la ayuda no dice (${rango}):\n${r.err}`);
  }
  // Y la mesa rota de un puesto que no existe también lleva la ayuda con el rango derivado.
  const rota = cerradura(sesion(t, { nombre: 'sesion-7', mesa: { puesto: 'S9', nombre: 'sesion-7' } }), DE_S7);
  assert.ok(rota.err.includes(`(${rangoDe('S')})`), rota.err);
});

test('SCRUM-2020 ④ · de punta a punta: mesa S7 edita su carril (0); mesa S9 para (2)', (t) => {
  // El destino es de S7 en el mapa; si no, un 0 no diría nada.
  assert.equal(reglaDe('public/consultoria/index.html', MAPA)?.puesto, 'S7', 'public/consultoria/** ya no es de S7 en .claude/carriles.json');
  const s7 = cerradura(sesion(t, { nombre: 'sesion-7', mesa: { puesto: 'S7', nombre: 'sesion-7' } }), DE_S7);
  assert.equal(s7.codigo, 0, `mesa S7 editando lo suyo: ${s7.err}`);
  // La misma mesa sigue parándose en lo ajeno: el 0 de arriba es la cerradura funcionando, no apagada.
  const ajeno = cerradura(sesion(t, { nombre: 'sesion-7', mesa: { puesto: 'S7', nombre: 'sesion-7' } }), DE_J1);
  assert.equal(ajeno.codigo, 2);
  assert.match(ajeno.err, /es de J1\b.*tú eres S7/);
  // S6 no tiene fila en el mapa todavía: con su mesa, un fichero sin dueño pasa (antes paraba: «S6 no válido»).
  assert.equal(reglaDe('tests/scrum2020-la-mesa-acepta-los-puestos-de-carriles.test.mjs', MAPA)?.puesto ?? null, null, 'este test tiene dueño en el mapa: el caso S6 ya no mide lo que dice');
  const s6 = cerradura(sesion(t, { nombre: 'sesion-6', mesa: { puesto: 'S6', nombre: 'sesion-6' } }), ESTE);
  assert.equal(s6.codigo, 0, `mesa S6 en un fichero sin dueño: ${s6.err}`);
  // Un puesto que no existe sigue parando, con su motivo.
  const s9 = cerradura(sesion(t, { nombre: 'sesion-7', mesa: { puesto: 'S9', nombre: 'sesion-7' } }), DE_S7);
  assert.equal(s9.codigo, 2);
  assert.match(s9.err, /puesto «S9» no válido/);
  console.log('# población ④: 4 lanzamientos del hook (S7 suyo → 0 · S7 ajeno → 2 · S6 sin dueño → 0 · S9 → 2)');
});
