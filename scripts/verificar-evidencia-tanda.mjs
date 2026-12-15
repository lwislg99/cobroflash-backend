// scripts/verificar-evidencia-tanda.mjs — SCRUM-161
//
// ¿Hay evidencia de que la tanda gateada corrió contra ESTE árbol, hace poco y en verde?
//
//   node scripts/verificar-evidencia-tanda.mjs
//
// SALIDA: 0 = adelante · 1 = no hay evidencia válida **y el guard está encendido**.
//
// 🔵 HOY EL GUARD ESTÁ ENCENDIDO (`ACTIVO = true` en `_evidencia-tanda.mjs`): sin evidencia válida
// sale 1. Este párrafo decía «APAGADO, SIEMPRE sale 0» y estaba caducado: lo vio SCRUM-2070 al
// correrlo en un árbol sin recibo (salida 1). Con `ACTIVO = false` imprime el veredicto y dice en
// la misma pantalla que no bloquea y por qué; `YAQU_EVIDENCIA_TANDA=1` lo enciende para UNA ejecución.
//
// DÓNDE SE ENGANCHA: en `/yaqu-release-check` (AA1.7), que es el momento en que una tarea se
// declara terminada. NO en `npm test`: exigir evidencia en cada ejecución bloquearía el bucle
// normal de desarrollo y el guard duraría una tarde.
//
// ⚠️ La LÓGICA sí vive bajo `npm test` — `tests/scrum161-evidencia-tanda.test.mjs` la ejercita
// entera sin BD ni disco. La distinción importa: lo que corre en el CI es el validador, no la
// exigencia. Comprobar que HUBO evidencia no necesita staging; solo generarla.
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  RUTA_RECIBO,
  AISLADOS, // SCRUM-199: fuente única (derivada de HIJOS_SPEC), ya no una copia a mano aquí
  estaActivo,
  validarEvidencia,
  huellaDeCodigo, // SCRUM-239: el criterio de contenido, calculado igual aqui y en el runner
  mensajeVeredicto,
  mensajeApagado,
  AVISO_ALCANCE,
} from './_evidencia-tanda.mjs';
// SCRUM-2070 · los márgenes del recibo: hasta este ticket nadie los volvía a leer.
import { informeDeMargenes } from './_margen-tanda.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const rutaRecibo = path.join(RAIZ, RUTA_RECIBO);

// SCRUM-199: `AISLADOS` se IMPORTA de _evidencia-tanda.mjs (fuente única, derivada de HIJOS_SPEC).
// Ya no es una copia a mano que pudiera divergir del runner: era el «lado seguro» (rechazar una
// tanda buena), pero seguía siendo toil. El guard de texto scrum199 impide que reaparezca aquí.
const ficherosEsperados = existsSync(path.join(RAIZ, 'tests'))
  ? readdirSync(path.join(RAIZ, 'tests')).filter((f) => f.endsWith('.test.mjs') && !AISLADOS.includes(f)).length
  : 0;

const commitActual = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: RAIZ, encoding: 'utf8' }).stdout?.trim() || '';
const texto = existsSync(rutaRecibo) ? readFileSync(rutaRecibo, 'utf8') : null;

// SCRUM-239 · EL CRITERIO. El `git` se INYECTA y el cálculo vive en la hoja: esta punta y el
// runner no pueden divergir (lección de SCRUM-199). Devuelve `null` si git falla o si el listado
// no llega al suelo — y `null` NO se lee como «igual»: el validador falla cerrado.
const git = (args, stdin) => {
  const r = spawnSync('git', args, { cwd: RAIZ, encoding: 'utf8', input: stdin, maxBuffer: 64 * 1024 * 1024 });
  return r.status === 0 ? (r.stdout ?? '') : null;
};
const huellaActual = huellaDeCodigo(git);

/**
 * SCRUM-736 · cuántos tests DECLARA el árbol. Es al recuento de tests lo que `ficherosEsperados`
 * es al de ficheros, y sale del censo por AST de SCRUM-708 — no de un segundo censo propio.
 *
 * 🔴 `null` si no se puede contar, y el validador lo dice: un censo que revienta no es un árbol de
 * cero tests, y confundirlos bajaría el suelo a nada.
 */
let testsEsperados = null;
try {
  const m = await import('../tests/_poblacion-de-tests.mjs');
  const n = m.testsDeclaradosEn(RAIZ);
  if (Number.isFinite(n) && n > 0) testsEsperados = n;
} catch { /* sin censo: rige el declarado, y el validador lo dice */ }

const activo = estaActivo(process.env);
const res = validarEvidencia({
  texto, commitActual, huellaActual, ahoraMs: Date.now(), ficherosEsperados, testsEsperados,
});

process.stdout.write(mensajeVeredicto(res, { activo }));
// SCRUM-2070 · por hijo, el % del límite efectivo y el del límite por defecto, y un AVISO si la
// duración superó el defecto aunque el override la cubriera. Es aviso, no rojo: no cambia la
// salida. Un recibo ilegible se lee como «sin recibo» aquí; el veredicto de arriba ya dice por qué.
let reciboLeido = null;
try { reciboLeido = texto ? JSON.parse(texto) : null; } catch { reciboLeido = null; }
process.stdout.write(informeDeMargenes(reciboLeido));
process.stdout.write(AVISO_ALCANCE);
if (!activo) process.stdout.write(mensajeApagado());

// El `exit` va DESPUÉS de imprimirlo todo, y solo aprieta si el guard está encendido.
process.exit(activo && !res.ok ? 1 : 0);


