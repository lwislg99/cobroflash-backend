// tests/scrum1920-normas-de-los-agentes.test.mjs — SCRUM-1920 · las 4 fichas de .claude/agents/.
//
// Un subagente solo ve su ficha, así que las NORMAS DE LA CASA van copiadas en las 4. Una copia que
// diverge son dos reglas (regla 35). Este guard lo impide y además fija lo que hace de barrera de
// verdad: las HERRAMIENTAS de cada ficha y su hook de lista blanca.
// POBLACIÓN declarada: exactamente las 4 fichas, que se imprimen. CONTROL: dentro del propio test,
// una copia mutada tiene que caer, y una ficha sin bloque de normas da CIEGO, no «distinta».
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const DIR = process.env.SCRUM1920_AGENTES_DIR ?? fileURLToPath(new URL('../.claude/agents/', import.meta.url));
const ESPERADAS = {
  medidor: { tools: ['Read', 'Grep', 'Glob', 'PowerShell', 'Bash'], matcher: 'Bash|PowerShell' },
  ciego: { tools: ['Write'], matcher: 'Write' },
  'barrendero-ci': { tools: ['Read', 'Grep', 'Glob', 'PowerShell', 'Bash'], matcher: 'Bash|PowerShell' },
  regresor: { tools: ['Read', 'Grep', 'Glob', 'PowerShell', 'Bash'], matcher: 'Bash|PowerShell' },
};
const MARCA = '## NORMAS DE LA CASA';

// Las mutaciones que tienen que tumbar este guard (las ejecuta `npm run meta:mutaciones`).
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: '.claude/agents/medidor.md',
    de: '(`commit`, `push`, `checkout`,',
    a: '(`commit`, `checkout`,',
    cae: 'las 4 fichas cumplen: normas idénticas, tools, hook, modelo, «no dictas veredictos»',
  },
  {
    fichero: '.claude/agents/regresor.md',
    de: 'model: sonnet',
    a: 'model: opus',
    cae: 'las 4 fichas cumplen: normas idénticas, tools, hook, modelo, «no dictas veredictos»',
  },
  {
    fichero: '.claude/agents/ciego.md',
    de: 'tools: Write',
    a: 'tools: Write, Read',
    cae: 'las 4 fichas cumplen: normas idénticas, tools, hook, modelo, «no dictas veredictos»',
  },
];

export function revisa(fichas) { // fichas: { nombre: texto } → lista de fallos (vacía = bien)
  const fallos = [], bloques = {};
  for (const [nombre, t] of Object.entries(fichas)) {
    const i = t.indexOf(MARCA);
    if (i < 0) { fallos.push(`${nombre}: CIEGO, sin bloque «${MARCA}»`); continue; }
    bloques[nombre] = createHash('sha256').update(t.slice(i)).digest('hex');
    const fm = /^---\r?\n([\s\S]*?)\r?\n---/.exec(t)?.[1] ?? '';
    const campo = (k) => new RegExp(`^${k}:\\s*(.+)$`, 'm').exec(fm)?.[1].trim();
    if (campo('name') !== nombre) fallos.push(`${nombre}: name «${campo('name')}» ≠ nombre del fichero`);
    if (campo('model') !== 'sonnet') fallos.push(`${nombre}: model «${campo('model')}» (decidido: sonnet, SCRUM-1920)`);
    const tools = (campo('tools') ?? '').split(',').map((s) => s.trim()).filter(Boolean);
    const esp = ESPERADAS[nombre]?.tools;
    if (!esp) fallos.push(`${nombre}: ficha que no está en la lista de SCRUM-1920`);
    else if (tools.join(',') !== esp.join(',')) fallos.push(`${nombre}: tools «${tools.join(', ')}» ≠ «${esp.join(', ')}»`);
    if (tools.some((x) => /^(Edit|MultiEdit|NotebookEdit|mcp__)/.test(x))) fallos.push(`${nombre}: herramienta de escritura o MCP en tools`);
    if (!fm.includes(`matcher: "${ESPERADAS[nombre]?.matcher}"`) || !fm.includes(`lista-blanca-agentes.mjs ${nombre}"`))
      fallos.push(`${nombre}: falta su hook PreToolUse de lista blanca con su perfil`);
    if (!/No dictas veredictos/.test(t)) fallos.push(`${nombre}: falta «No dictas veredictos» (decisión del orquestador, 3-dic)`);
  }
  const distintos = new Set(Object.values(bloques));
  if (distintos.size > 1) fallos.push(`NORMAS distintas entre fichas: ${Object.entries(bloques).map(([n, h]) => `${n}=${h.slice(0, 12)}`).join(' · ')}`);
  return fallos;
}

const leer = () => Object.fromEntries(fs.readdirSync(DIR).filter((f) => f.endsWith('.md')).map((f) => [f.replace(/\.md$/, ''), fs.readFileSync(DIR + f, 'utf8')]));

test('población: exactamente las 4 fichas de SCRUM-1920', () => {
  const fichas = leer();
  console.log(`# población: ${DIR} → ${Object.keys(fichas).sort().join(', ')}`);
  assert.deepEqual(Object.keys(fichas).sort(), Object.keys(ESPERADAS).sort());
});
test('las 4 fichas cumplen: normas idénticas, tools, hook, modelo, «no dictas veredictos»', () => {
  assert.deepEqual(revisa(leer()), []);
});
test('CONTROL: una copia con UNA letra cambiada en las normas cae, y una sin bloque da CIEGO', () => {
  const f = leer(); const n = Object.keys(f)[0];
  const i = f[n].indexOf(MARCA) + MARCA.length + 5;
  const mutada = { ...f, [n]: f[n].slice(0, i) + (f[n][i] === 'x' ? 'y' : 'x') + f[n].slice(i + 1) };
  assert.ok(revisa(mutada).some((e) => e.startsWith('NORMAS distintas')), 'no vio una letra cambiada');
  const sin = { ...f, [n]: f[n].replace(MARCA, '## OTRA COSA') };
  assert.ok(revisa(sin).some((e) => e.includes('CIEGO')), 'una ficha sin normas no salió CIEGA');
  const sinHook = { ...f, [n]: f[n].replace(/lista-blanca-agentes\.mjs/, 'otro.mjs') };
  assert.ok(revisa(sinHook).some((e) => e.includes('hook')), 'no vio una ficha sin su hook');
});
