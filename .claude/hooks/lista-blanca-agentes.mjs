// .claude/hooks/lista-blanca-agentes.mjs — SCRUM-1920 · LISTA BLANCA de los agentes de la casa.
//
// Lo llama el frontmatter de cada ficha de `.claude/agents/` (hook PreToolUse con alcance de agente):
//     node .claude/hooks/lista-blanca-agentes.mjs <perfil>            ← el JSON del tool call por stdin
//     node .claude/hooks/lista-blanca-agentes.mjs <perfil> '<json>'   ← para probarlo a mano
// Perfiles: medidor · barrendero-ci · regresor (shell) · ciego (Write).
// Salida 0 = deja pasar. Salida 2 + motivo por stderr = BLOQUEA (lo mismo que guard-dangerous.mjs).
//
// POR QUÉ: un mandato de «solo lectura» en el texto de un subagente NO es una barrera. Dos forks lo
// incumplieron y escribieron en Jira y en memoria (feedback_subagente_ignora_mandato_solo_lectura).
// Las herramientas sí lo son, pero la shell que necesitan el medidor, el barrendero y el regresor
// también escribe. Esto cierra la shell a una lista blanca POR PERFIL.
//
// DOS CAPAS, y las dos tienen que dejar pasar:
//   1. PROHIBIDO en cualquier sitio del comando (escrituras de git, gh, ficheros, procesos, red).
//   2. CABEZA de cada tramo (separado por ; && || | { } y saltos de línea) en la lista del perfil.
//   Las redirecciones (> >>) y los destinos de reporter solo pueden ir a una ruta con `yaqu-agentes`
//   (`$env:TEMP\yaqu-agentes\<perfil>\`), nunca dentro del árbol.
//
// ⚠️ LO QUE NO ES: un sandbox. Una lista de texto se puede rodear con ingenio, y lo que intente un
// agente fuera de su lista sale en su lista COMANDOS, que sigue auditando quien lo llama. Esto
// convierte el error honesto, y el «solo esta vez», en un bloqueo con motivo.
// ⚠️ FAIL-CLOSED: perfil desconocido, JSON ilegible, comando vacío o herramienta inesperada → BLOQUEA.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const PERFILES = ['medidor', 'barrendero-ci', 'regresor', 'ciego'];
const bloquea = (perfil, motivo) => {
  process.stderr.write(`lista-blanca-agentes (${perfil}): ${motivo}\n`
    + 'Si lo necesitas, NO lo rodees: devuélveselo a quien te llamó como «NO PUDE MIRAR: <qué y por qué>».\n');
  process.exit(2);
};

// ── 1. lo prohibido en cualquier parte (no depende del perfil, salvo dos excepciones marcadas) ──
const PROHIBIDO = [
  // `(?=\s|$)` y no `\b`: con `\b`, `merge` casaba dentro de `merge-base` y el medidor no podía
  // medir (lo cazó el control positivo de los comandos reales, 3-dic).
  [/\bgit(\.exe)?["']?\s+(commit|push|checkout|switch|reset|stash|clean|merge|rebase|cherry-pick|revert|tag|am|apply|worktree|update-ref|config|gc|prune|restore|rm|mv|add|notes|filter-branch|replace)(?=\s|$|["';|&])/i, 'git que escribe'],
  [/\bgit(\.exe)?["']?\s+branch\s+.*-[dDmMcCf]\b/i, 'git branch que escribe'],
  [/\bgit(\.exe)?["']?\s+remote\s+(add|remove|rm|rename|set-url|prune)\b/i, 'git remote que escribe'],
  [/\bgh(\.exe)?["']?\s+(pr\s+(create|edit|merge|close|reopen|comment|review|ready|lock)|run\s+(rerun|cancel|delete)|workflow\s+(run|enable|disable)|issue\s+(create|edit|close|reopen|comment|delete|transfer|lock)|release|repo\s+(create|delete|edit|fork|rename|archive)|secret|variable|label|ruleset|cache\s+delete|auth|extension|codespace|gist)\b/i, 'gh que escribe'],
  [/\bgh(\.exe)?["']?\s+api\b.*(\s(-X|--method)\s*["']?(POST|PUT|PATCH|DELETE)|\s-[fF]\s|\s--(field|raw-field|input)\b)/i, 'gh api que no es GET'],
  [/\b(Set-Content|Add-Content|Clear-Content|Out-File|Copy-Item|Move-Item|Rename-Item|Set-Item|Start-Process|Stop-Process|Invoke-Expression|Invoke-WebRequest|Invoke-RestMethod|Set-ItemProperty|New-ItemProperty|Remove-ItemProperty|Export-\w+|Start-Job)\b/i, 'cmdlet que escribe o ejecuta'],
  [/\biex\b|\[(System\.)?IO\.(File|Directory)\]|\bWriteAll(Text|Bytes|Lines)\b|\bAppendAll(Text|Lines)\b/i, 'escritura por .NET o iex'],
  [/(^|[\s;&|({])(rm|del|erase|rd|rmdir|mv|move|cp|copy|chmod|chown|touch|ln|dd|truncate|shred)(\s|$)/i, 'orden de shell que escribe'],
  [/\bsed\s+(-[a-z]*i|--in-place)|\bperl\s+-[a-z]*i/i, 'edición en sitio'],
  [/\b(powershell|pwsh)(\.exe)?\b|\bcmd(\.exe)?\s+\/[ck]\b|\b(bash|sh|zsh)(\.exe)?\s+-c\b|\bnode(\.exe)?\s+(-e|--eval|-p|--print)\b|\bpython\d*(\.exe)?\s+-c\b/i, 'otra shell o código en línea'],
  [/\bnpx\b|\bnpm\s+(i|install|ci|uninstall|un|rm|publish|update|up|link|exec|x|audit\s+fix|pkg|set-script)\b|\bprisma\b|\bpsql\b|\brailway\b|\bcurl\b|\bwget\b/i, 'instalación, base de datos o red'],
];
const PROHIBIDO_EXCEPTO = [ // [regla, a quién se le permite, cómo tiene que ser]
  [/\bRemove-Item\b/i, 'regresor', /^\s*Remove-Item\s+Env:FORCE_COLOR\b/i, 'Remove-Item (al regresor solo se le permite `Remove-Item Env:FORCE_COLOR`)'],
  // En posición de ORDEN: con `\b`, `md` casaba con la extensión de `docs/BUGS.md` (control positivo, 3-dic).
  [/(^|[\s;&|({])(New-Item|mkdir|md)(?=\s|$)/i, '*', /yaqu-agentes/i, 'crear carpetas fuera de `yaqu-agentes`'],
];

// ── 2. las cabezas permitidas por perfil ──
const LECTURA = ['git', 'gh', 'get-content', 'gc', 'cat', 'type', 'select-string', 'sls', 'select-object', 'select', 'where-object', 'where', '?',
  'foreach-object', 'foreach', '%', 'for', 'if', 'else', 'elseif', 'measure-object', 'measure', 'sort-object', 'sort', 'group-object', 'format-table', 'ft',
  'format-list', 'fl', 'out-string', 'convertfrom-json', 'convertto-json', 'test-path', 'get-item', 'gi', 'get-childitem', 'gci', 'ls', 'dir',
  'get-date', 'write-output', 'write-host', 'echo', 'head', 'tail', 'grep', 'findstr', 'wc', 'uniq', 'resolve-path', 'split-path', 'join-path', 'get-filehash'];
const CABEZAS = {
  medidor: new Set([...LECTURA, 'node']), // node: solo `--version` (FORMA)
  'barrendero-ci': new Set([...LECTURA, 'node', 'new-item', 'mkdir', 'md']),
  regresor: new Set([...LECTURA, 'new-item', 'mkdir', 'md', 'npm', 'node', 'remove-item', 'get-ciminstance', 'get-process', 'tasklist']),
};
// cabezas con forma obligatoria (la cabeza sola no basta)
const FORMA = {
  node: { medidor: /^node\s+(--version|-v)\s*$/i, 'barrendero-ci': /^node\s+(--version|-v)\s*$/i,
    regresor: /^node\s+(--version|-v\s*$|scripts[\\/](tests-que-cubren|tanda-con-veredicto)\.mjs\b|--test\b)/i },
  npm: { regresor: /^npm\s+(run\s+(build|tanda:dirigida)|test)\s*$/i },
};

// Partir en tramos respetando comillas simples y dobles.
function tramos(cmd) {
  const out = []; let cur = '', q = null;
  for (let i = 0; i < cmd.length; i++) {
    const ch = cmd[i], dos = cmd.slice(i, i + 2);
    if (q) { cur += ch; if (ch === q) q = null; continue; }
    if (ch === '"' || ch === "'") { q = ch; cur += ch; continue; }
    if (dos === '&&' || dos === '||') { out.push(cur); cur = ''; i++; continue; }
    if (ch === ';' || ch === '|' || ch === '\n' || ch === '\r' || ch === '{' || ch === '}') { out.push(cur); cur = ''; continue; }
    cur += ch;
  }
  out.push(cur);
  return out.map((t) => t.trim()).filter(Boolean);
}
function cabeza(tramo) {
  let t = tramo.replace(/^\$[\w:]+(\.\w+)*\s*[+\-]?=\s*/, '').replace(/^[(\s]+/, '').replace(/^&\s*/, '');
  if (!t) return { c: '', t };
  // Expresiones, no órdenes: variables, literales, números y operadores de PowerShell (`-not (…)`).
  // Lo que vaya dentro de sus paréntesis no pasa por la capa 2, pero SÍ por la capa 1 (PROHIBIDO).
  if (/^\$/.test(t) || /^["'][^"']*["']\s*$/.test(t) || /^-?\d/.test(t) || /^\)/.test(t) || /^(-(not|and|or|join|split|f|eq|ne)\b|!)/i.test(t)) return { c: '(expresión)', t };
  const m = /^(?:"([^"]+)"|'([^']+)'|(\S+))/.exec(t);
  let c = (m[1] ?? m[2] ?? m[3]).replace(/\)+$/, '');
  c = path.basename(c.replace(/\\/g, '/')).replace(/\.(exe|cmd|bat)$/i, '').toLowerCase();
  return { c, t: t.replace(/^(?:"[^"]+"|'[^']+')/, c) };
}
function redireccionesYDestinos(cmd) {
  const malas = [];
  for (const m of cmd.matchAll(/(?<![\w-])(\d?>>?)(?!&)\s*("[^"]*"|'[^']*'|[^\s;|&]+)/g)) {
    const destino = m[2].replace(/^["']|["']$/g, '');
    if (!/yaqu-agentes/i.test(destino) && !/^(\$null|nul|\/dev\/null)$/i.test(destino)) malas.push(`${m[1]} ${destino}`);
  }
  for (const m of cmd.matchAll(/--test-reporter-destination[=\s]("[^"]*"|'[^']*'|\S+)/g)) {
    const destino = m[1].replace(/^["']|["']$/g, '');
    if (!/^(stdout|stderr)$/i.test(destino) && !/yaqu-agentes/i.test(destino)) malas.push(`reporter → ${destino}`);
  }
  return malas;
}

export function decide(perfil, entrada, cwd = process.cwd()) {
  if (!PERFILES.includes(perfil)) return `perfil desconocido «${perfil}»`;
  const herramienta = entrada?.tool_name;
  if (perfil === 'ciego') {
    if (herramienta !== 'Write') return `el ciego solo escribe con Write (llega «${herramienta}»)`;
    const f = entrada?.tool_input?.file_path;
    // Las rutas de Windows (`C:\…`) se juzgan con las reglas de Windows también si esto corre en Linux
    // (el CI): con `path` a secas, en Linux `C:\x` no es absoluta y el ciego quedaba bloqueado siempre.
    const conUnidad = (p) => typeof p === 'string' && /^[A-Za-z]:[\\/]/.test(p);
    const P = conUnidad(f) || conUnidad(cwd) ? path.win32 : path;
    if (typeof f !== 'string' || !P.isAbsolute(f)) return 'el ciego escribe solo con una ruta ABSOLUTA';
    const rel = P.relative(P.resolve(cwd), P.resolve(f));
    if (!rel.startsWith('..') && !P.isAbsolute(rel)) return `el ciego no escribe dentro del árbol (${f})`;
    if (/[\\/]\.claude[\\/]/i.test(f)) return `el ciego no escribe en .claude (${f})`;
    return null;
  }
  if (herramienta !== 'Bash' && herramienta !== 'PowerShell') return null; // las otras herramientas las limita la ficha (tools:)
  const cmd = entrada?.tool_input?.command;
  if (typeof cmd !== 'string' || !cmd.trim()) return 'comando vacío o ilegible';
  for (const [re, motivo] of PROHIBIDO) if (re.test(cmd)) return `${motivo}: «${cmd.slice(0, 160)}»`;
  for (const [re, quien, forma, motivo] of PROHIBIDO_EXCEPTO) {
    if (!re.test(cmd)) continue;
    const ok = (quien === '*' || quien === perfil) && tramos(cmd).filter((t) => re.test(t)).every((t) => forma.test(t));
    if (!ok) return motivo;
  }
  const malas = redireccionesYDestinos(cmd);
  if (malas.length) return `escritura fuera de $env:TEMP\\yaqu-agentes: ${malas.join(' · ')}`;
  for (const tr of tramos(cmd)) {
    const { c, t } = cabeza(tr);
    if (c === '' || c === '(expresión)') continue;
    if (!CABEZAS[perfil].has(c)) return `«${c}» no está en la lista de ${perfil} (tramo: «${tr.slice(0, 120)}»)`;
    const forma = FORMA[c]?.[perfil];
    if (FORMA[c] && !forma) return `«${c}» no está permitido a ${perfil}`;
    if (forma && !forma.test(t)) return `«${c}» solo con su forma permitida para ${perfil} (tramo: «${tr.slice(0, 120)}»)`;
  }
  return null;
}

// La puerta: `pathToFileURL(argv[1]).href`, como `meta-guard-mutaciones` desde SCRUM-765. Comparar
// con `'file:///' + argv[1]` NO casa en Windows (barras, `%20`) y solo abría por un respaldo por
// NOMBRE de fichero; si la puerta no abre, el proceso sale 0 sin decidir nada = FAIL-OPEN.
// `realpathSync`: `import.meta.url` sale de la ruta REAL, y un árbol bajo junction da otra en argv.
// Lo vigila el caso «por la puerta de verdad (CLI)» del test: con la puerta cerrada, sale 0 y cae.
const rutaReal = (p) => { try { return fs.realpathSync(p); } catch { return path.resolve(p); } };
if (process.argv[1] && import.meta.url === pathToFileURL(rutaReal(process.argv[1])).href) {
  const perfil = process.argv[2];
  let crudo = process.argv[3];
  if (crudo == null) { try { crudo = fs.readFileSync(0, 'utf8'); } catch { bloquea(perfil, 'no pude leer el JSON de stdin'); } }
  let entrada; try { entrada = JSON.parse(crudo); } catch { bloquea(perfil, 'JSON del tool call ilegible'); }
  const motivo = decide(perfil, entrada);
  if (motivo) bloquea(perfil, motivo);
  process.exit(0);
}
