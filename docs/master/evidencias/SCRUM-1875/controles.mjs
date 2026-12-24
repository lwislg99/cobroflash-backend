// SCRUM-1875 · Controles de los 11 llamadores: ejecuta la llamada SACADA de cada test (AST), la de la base y la de
// este árbol, sobre tres hojas: (a) styles.css de hoy, (b) con una regla que lleva url(https://…), (c) la misma sin `//`.
// Uso, desde la raíz:  node docs/master/evidencias/SCRUM-1875/controles.mjs [base]      Sale 1 si algo no cuadra.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import ts from 'typescript';
import { ejecutableDe, leerFuente } from '../../../../tests/_guard-texto.mjs';

const BASE = process.argv[2] ?? '1223511b4719bef0e345ec744604ab5d352cf972';
const HOJA = 'public/dashboard/css/styles.css';
const TESTS = ['scrum1681-modales-trabajo-con-relleno', 'scrum1692-parte-abierta-se-marca', 'scrum1699-partes-n-lineas-y-cabeceras',
  'scrum1722c-la-hoja-del-parte-pide-su-ancho', 'scrum1725-ficha-lenguaje-del-parte', 'scrum1752-avisos-desplazamientos-plural',
  'scrum1762b-hallmark-ficha', 'scrum1762c-hallmark-inicio', 'scrum1762d-parte-ancho-y-hallmark',
  'scrum1768-ficha-aprovecha-el-ancho', 'scrum1768b-ficha-pestanas'];

const hoy = fs.readFileSync(HOJA, 'utf8');
const regla = (u) => `\n.sembrada-1875 { background: url(${u}); }\n.vecina-1875 { color: red; }\n`;
const HOJAS = { a: hoy, b: hoy + regla('https://x/y.png'), c: hoy + regla('x/y.png') };
const RAICES = {};
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'scrum1875-'));
let mal = 0;
try {
  for (const [k, css] of Object.entries(HOJAS)) {
    RAICES[k] = path.join(tmp, k);
    fs.mkdirSync(path.dirname(path.join(RAICES[k], HOJA)), { recursive: true });
    fs.writeFileSync(path.join(RAICES[k], HOJA), css);
  }
  const llamada = (fuente, nombre) => {
    const sf = ts.createSourceFile(nombre, fuente, ts.ScriptTarget.Latest, true);
    const hay = [];
    const baja = (n) => {
      if (ts.isCallExpression(n) && ['ejecutableDe', 'leerFuente'].includes(n.expression.getText(sf))) hay.push(n.getText(sf));
      ts.forEachChild(n, baja);
    };
    baja(sf);
    if (hay.length !== 1) throw new Error(`${nombre}: ${hay.length} llamadas al filtro, esperaba 1`);
    return hay[0];
  };
  const corre = (texto, k) => new Function('ejecutableDe', 'leerFuente', 'fs', 'path', 'RAIZ', 'CSS_RUTA', 'css', `return ${texto};`)(
    ejecutableDe, leerFuente, fs, path, RAICES[k], HOJA, HOJAS[k]);
  const sha = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 12);
  const vecina = (s) => /\}\s*\.vecina-1875 \{ color: red; \}/.test(s);
  for (const t of TESTS) {
    const f = `tests/${t}.test.mjs`;
    let antes = llamada(execFileSync('git', ['show', `${BASE}:${f}`], { encoding: 'utf8', maxBuffer: 1e8 }), f);
    // A scrum1681 le faltaba además decir que `#` no comenta. Se le da a la llamada de antes para medir solo la barra
    // doble; lo que cambia por la almohadilla está medido aparte en docs/master/SCRUM-1875.md.
    if (!/almohadilla|leerFuente/.test(antes)) {
      console.log(`    ${t}: a la de antes le faltaba almohadillaEsComentario: false; se compara con ella puesta`);
      antes = antes.replace(/ \}\)$/, ', almohadillaEsComentario: false })');
    }
    const ahora = llamada(fs.readFileSync(f, 'utf8'), f);
    const [a0, a1, b0, b1, c0, c1] = ['a', 'b', 'c'].flatMap((k) => [corre(antes, k), corre(ahora, k)]);
    const fallos = [
      a0 !== a1 && '(a) la salida de hoy cambia',
      vecina(b0) && '(b) la de antes NO se comía la llave: el sembrado no caza',
      !vecina(b1) && '(b) la de ahora se come la llave',
      c0 !== c1 && '(c) sin // también cambia',
      !vecina(c1) && '(c) ciego',
    ].filter(Boolean);
    if (fallos.length) mal++;
    console.log(`${fallos.length ? 'MAL' : 'ok '} ${t} · (a) ${sha(a0)} ${sha(a1)} ${a1.length} car. · (b) antes rota=${!vecina(b0)} ahora rota=${!vecina(b1)} · (c) igual=${c0 === c1}${fallos.length ? ' · ' + fallos.join(' · ') : ''}`);
  }
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
console.log(`${TESTS.length} llamadores mirados · ${mal} mal`);
process.exit(mal ? 1 : 0);
