#!/usr/bin/env node
// guard-dangerous — hook PreToolUse (master Parte AA2, reglas 3 y AA1.8).
// Bloquea: `prisma migrate dev` · `db push` sin preview confirmado · `--force` · `rm -rf`
// fuera del workspace. Recibe por stdin el JSON del tool call; salir con código 2 bloquea
// la ejecución y el mensaje de stderr vuelve a Claude.
//
// ─────────────────────────────────────────────────────────────────────────────────────────
// SCRUM-176 — POR QUÉ ESTO YA NO ES UN `grep` SOBRE EL JSON ENTERO
//
// La versión anterior hacía `grep` sobre TODO el blob de stdin. Eso casa con cualquier sitio
// donde aparezca el literal, no solo con lo que se va a ejecutar. Dos falsos positivos
// reproducidos el 27-jul-2026, los dos con el comando real siendo inofensivo:
//
//   1. `git commit -m "...nunca se ejecuta prisma db push a mano"` → BLOQUEADO por el TEXTO
//      del mensaje. Reescribiendo el mensaje, el mismo commit pasaba.
//   2. `git log --oneline -5` con description "Revisar el commit que usaba git push --force"
//      → BLOQUEADO por el campo `description`, que es prosa que Claude escribe para la UI y
//      que NO SE EJECUTA NUNCA.
//
// La propiedad, que es lo que hay que corregir y no los dos casos: un guard que inspecciona
// TEXTO en vez de la ACCIÓN falla justo en los documentos que describen la acción peligrosa.
// Cuanto mejor documentas la regla, más te bloquea el guard que la defiende.
//
// Y el daño no es el minuto perdido: un guard ruidoso empuja a `--no-verify`, y `--no-verify`
// no desactiva el falso positivo — desactiva el guard ENTERO, verdaderos positivos incluidos.
//
// EL CRITERIO: se mira solo `tool_input.command` (lo que se ejecuta), y de ahí se descuentan
// las regiones que son CARGA DE TEXTO y no invocación: cuerpos de heredoc, here-strings de
// PowerShell y el argumento de `-m`/`--message`. Todo lo demás se sigue mirando igual — un
// `bash -c "npx prisma db push"` lleva el comando entre comillas y sigue bloqueado, porque
// `-c` no es un flag de mensaje.
//
// LO QUE SE SIGUE SIN CUBRIR — ver la lista completa al final del fichero (HUECOS).
// ─────────────────────────────────────────────────────────────────────────────────────────
// SCRUM-454 (a) — LAS TRES EXCEPCIONES DE SCRUM-176 ERAN TRES FORMAS, NO EL HECHO
//
// SCRUM-176 dejó de mirar el blob entero y pasó a descontar heredoc, here-string y `-m`. Son
// tres FORMAS concretas de escribir texto. El hecho —«el literal está dentro de un argumento,
// no es lo que se invoca»— tiene infinitas formas más, y tres de ellas se midieron bloqueando
// el 11-ago-2026 con el hook real:
//
//   · `node medir.mjs "git push --force origin main"`      ← medir el propio guard
//   · `node hook.mjs '{"tool_input":{"command":"…db push"}}'` ← probar el propio guard
//   · `grep -n "rm -rf /" docs/RUNBOOKS.md`                 ← BUSCAR LA REGLA EN EL RUNBOOK
//
// El tercero es el que define el problema: **la barrera impide leer la documentación de la
// barrera**. Y es peor que un incordio — es un prerrequisito de SCRUM-454: cada patrón nuevo
// que se añada multiplica los sitios donde verificarla queda bloqueado, y lo que se abandona
// entonces no es el patrón nuevo, es la verificación entera.
//
// EL CRITERIO NUEVO, que sí es el hecho: **una coincidencia solo cuenta si toca al menos un
// carácter que NO venía de dentro de unas comillas.** La línea se tokeniza como la tokenizaría
// un shell y se lleva una máscara de «esto venía entrecomillado»; los cuatro patrones son los
// mismos de siempre y se aplican al mismo texto de siempre — lo único que cambia es que un
// acierto enteramente dentro de un argumento entrecomillado ya no cuenta.
//
// Y NO abre un agujero, porque el argumento entrecomillado que SÍ se ejecuta se sigue mirando,
// por dos caminos que son mecanismo y no lista:
//   · ENVOLTORIOS (`bash -c "…"`, `cmd /c "…"`, `eval`): su argumento se vuelve a analizar
//     como línea de comando (recursión), así que `bash -c "npx prisma db push"` sigue cayendo.
//   · SUSTITUCIÓN (`$(…)`, backticks): se extrae de la línea ORIGINAL y se analiza aparte, así
//     que `git commit -m "$(npx prisma db push)"` sigue cayendo.
// Los dos casos son exactamente los que SCRUM-176 puso en verde, y siguen en verde por
// construcción, no por suerte.
// ─────────────────────────────────────────────────────────────────────────────────────────

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
export const SENTINEL_POR_DEFECTO = path.join(AQUI, '..', 'allow-db-push');

// Marcas de sustitución/expansión de shell. Si aparecen dentro de una región que íbamos a
// descontar por ser "texto", la región DEJA de ser inerte: `git commit -m "$(npx prisma db
// push)"` ejecuta de verdad. En la duda, no se descuenta (y por tanto se sigue mirando).
const SUSTITUCION = /\$\(|`|\$\{/;

const inerte = (texto) => !SUSTITUCION.test(texto);

/**
 * Saca el comando que se va a ejecutar del JSON del tool call.
 * Devuelve `null` si no se puede extraer con certeza — el llamante debe entonces caer al
 * comportamiento antiguo (mirar el blob crudo): ruidoso, pero cerrado.
 */
export function extraerComando(crudo) {
  let json;
  try {
    json = JSON.parse(crudo);
  } catch {
    return null;
  }
  const cmd = json?.tool_input?.command;
  return typeof cmd === 'string' ? cmd : null;
}

/** SCRUM-1648b · Qué herramienta lanza el comando (`Bash`, `PowerShell`), o `null` si no se sabe. */
export function extraerHerramienta(crudo) {
  try {
    const nombre = JSON.parse(crudo)?.tool_name;
    return typeof nombre === 'string' ? nombre : null;
  } catch {
    return null;
  }
}

/** SCRUM-2064 · La carpeta de la sesión que manda el arnés (`cwd`), o `null` si no llega. */
function extraerCwd(crudo) {
  try {
    const cwd = JSON.parse(crudo)?.cwd;
    return typeof cwd === 'string' && cwd ? cwd : null;
  } catch {
    return null;
  }
}

/**
 * Descuenta del comando las regiones que son carga de texto y no invocación.
 * El orden importa: primero los bloques (heredoc, here-string), que pueden contener a su vez
 * comillas y flags, y solo después el argumento de `-m`.
 */
export function descontarTexto(comando) {
  let s = comando;

  // 1) Cuerpos de heredoc de bash: `<<EOF … EOF`, `<<'EOF' … EOF`, `<<-EOF … EOF`.
  //    Con delimitador ENTRECOMILLADO (`<<'EOF'`) el shell no expande nada: inerte siempre.
  //    Sin comillas, el shell SÍ expande → solo se descuenta si no hay sustitución dentro.
  s = s.replace(
    /<<-?[ \t]*(['"]?)([A-Za-z_][A-Za-z0-9_]*)\1[\s\S]*?\n[ \t]*\2[ \t]*(?=\n|$)/g,
    (bloque, comilla) => (comilla || inerte(bloque) ? ' <<TEXTO ' : bloque),
  );

  // 2) Here-strings de PowerShell. `@'…'@` es literal (inerte por definición del lenguaje);
  //    `@"…"@` interpola → mismo criterio que el heredoc sin comillas.
  s = s.replace(/@'[\s\S]*?'@/g, " <TEXTO> ");
  s = s.replace(/@"[\s\S]*?"@/g, (bloque) => (inerte(bloque) ? ' <TEXTO> ' : bloque));

  // 3) Argumento de los flags de MENSAJE. Es la excepción estrecha a propósito: se descuenta
  //    el argumento de `-m`/`--message` (que es prosa para un humano), NO todo lo que vaya
  //    entre comillas — por eso `bash -c "…"` no entra aquí y sigue vigilado.
  s = s.replace(
    /(^|\s)(--message|-am|-ma|-m)(?:=|[ \t]+)("(?:[^"\\]|\\.)*"|'[^']*'|\S+)/g,
    (todo, previo, flag, arg) => (inerte(arg) ? `${previo}${flag} <MENSAJE>` : todo),
  );

  return s;
}

// ── SCRUM-454 · TOKENIZADO: separar lo que se INVOCA de lo que se ARRASTRA como argumento ──

/** Programas cuyo argumento entrecomillado ES una línea de comando y se vuelve a analizar. */
// Ampliar esta lista solo puede hacer que el guard bloquee MÁS, nunca menos: por eso se puede
// ampliar sin ceremonia. Es lo contrario de una lista blanca.
const ENVOLTORIOS = new Set(['bash', 'sh', 'zsh', 'dash', 'cmd', 'cmd.exe', 'powershell', 'powershell.exe', 'pwsh', 'eval']);

// ── SCRUM-744 · EL ENVOLTORIO QUE FALTABA, Y POR QUÉ NO ES `node` A SECAS ───────────────────
//
// `node -e "…"` ejecuta su argumento igual que `bash -c "…"`, y no estaba en la lista. Medido
// con el hook real el 4-sep-2026: la invocación que ESTA CASA USA —el CLI de Prisma resuelto por
// `require.resolve('prisma/build/index.js')` y lanzado con `spawnSync`— **pasaba sin saltar**,
// también con `db push` y con `--force-reset` dentro.
//
// 🔴 Y NO SE PUEDE METER `node` EN `ENVOLTORIOS` A SECAS: entonces el argumento entrecomillado de
// CUALQUIER `node script.mjs "…"` se volvería a analizar como línea de comando, y eso reabre
// exactamente el falso positivo que SCRUM-454 midió y cerró —`node medir.mjs "git push --force
// origin main"`—. La diferencia no es el programa: es LA BANDERA. `-e` lleva código; un argumento
// posicional lleva datos.
//
// Por eso esto es un mapa programa → banderas cuyo argumento ES CÓDIGO, y se recursa sólo por ahí.
const BANDERAS_DE_CODIGO = new Map([
  ['node', new Set(['-e', '--eval', '-p', '--print'])],
]);

const SEPARADORES = new Set([';', '|', '&', '&&', '||', '\n']);
/** Redirecciones que TRUNCAN el destino. `>>` (añadir) y `>&` (duplicar descriptor) no. */
const TRUNCANTES = new Set(['>', '>|', '&>']);

// ── SCRUM-1966 · EL DESTINO QUE NO SE PUEDE LEER SIN EJECUTAR EL SHELL ───────────────────────
//
// La regla 5 pregunta al disco por el destino de la redirección. Con `> "$f"` el destino es el
// NOMBRE de la variable: no existe, y «no existe» se leía como «no hay nada que perder». Medido por
// jv-j2gb el 4-dic-2026: `for f in …; do git show origin/main:"$f" > "$f"; done` sobrescribió 12
// ficheros del árbol sin parar. Aquí no se evalúa el shell ni se resuelve la variable: se mira la
// FORMA. Opaco = lleva `$` (variable o `$(…)`), acentos graves o un glob SIN comillas.
// Con `$` entre comillas SIMPLES el shell no expande; la máscara no distingue simples de dobles, y
// se trata como opaco: el guard yerra cerrado.
function destinoOpaco(token) {
  if (/[$`]/.test(token.texto)) return true;
  for (let k = 0; k < token.texto.length; k++) {
    if ('*?['.includes(token.texto[k]) && !token.mascara[k]) return true;
  }
  return false;
}

/**
 * Parte una línea en tokens como lo haría un shell, guardando por cada carácter si venía de
 * dentro de unas comillas. Esa máscara es todo el mecanismo: sin ella no hay forma de
 * distinguir ejecutar de mencionar.
 */
export function tokenizar(linea, herramienta) {
  // SCRUM-1648b · En PowerShell `\` NO escapa nada: es el separador de ruta. Leerla como escape de
  // POSIX dejaba `cd D:\a\b` en `D:ab`, una ruta que no existe, y «no existe» se leía como «nada
  // que perder». En Bash sigue siendo escape, que es lo que hace bash.
  const barraLiteral = herramienta === 'PowerShell';
  const tokens = [];
  let palabra = null;
  const cerrar = () => {
    if (palabra) tokens.push(palabra);
    palabra = null;
  };
  const anadir = (texto, entrecomillado) => {
    if (!palabra) palabra = { texto: '', mascara: [], entrecomillado: false };
    palabra.texto += texto;
    for (let k = 0; k < texto.length; k++) palabra.mascara.push(entrecomillado);
    if (entrecomillado) palabra.entrecomillado = true;
  };
  // Un descriptor pegado a la redirección (`2>`) es parte del operador, no una palabra suelta.
  const soltarDescriptor = () => {
    if (palabra && /^\d+$/.test(palabra.texto)) palabra = null;
    else cerrar();
  };

  let i = 0;
  while (i < linea.length) {
    const c = linea[i];
    if (c === '\\' && i + 1 < linea.length && !barraLiteral) { anadir(linea[i + 1], false); i += 2; continue; }
    if (c === '"' || c === "'") {
      const fin = linea.indexOf(c, i + 1);
      const corte = fin === -1 ? linea.length : fin;
      anadir(linea.slice(i + 1, corte), true);
      i = corte + 1;
      continue;
    }
    if (c === '\n') { cerrar(); tokens.push({ operador: '\n' }); i++; continue; }
    // Un comentario no se ejecuta. Solo cuenta si abre palabra (`x #y` es comentario, `a#b` no).
    if (c === '#' && !palabra) { const fin = linea.indexOf('\n', i); i = fin === -1 ? linea.length : fin; continue; }
    if (/\s/.test(c)) { cerrar(); i++; continue; }

    const dos = linea.slice(i, i + 2);
    if (dos === '&&' || dos === '||') { cerrar(); tokens.push({ operador: dos }); i += 2; continue; }
    if (dos === '&>') { cerrar(); tokens.push({ operador: dos }); i += 2; continue; }
    if (dos === '>&') {
      // Duplicar descriptor (`2>&1`): ni trunca nada ni deja un `1` suelto haciendo de argumento.
      soltarDescriptor();
      tokens.push({ operador: dos });
      i += 2;
      while (i < linea.length && /[\d-]/.test(linea[i])) i++;
      continue;
    }
    if (dos === '>>' || dos === '>|') { soltarDescriptor(); tokens.push({ operador: dos }); i += 2; continue; }
    if (c === '>') { soltarDescriptor(); tokens.push({ operador: '>' }); i++; continue; }
    if (c === '<') { cerrar(); tokens.push({ operador: '<' }); i++; continue; }
    if (c === ';' || c === '|' || c === '&') { cerrar(); tokens.push({ operador: c }); i++; continue; }

    anadir(c, false);
    i++;
  }
  cerrar();
  return tokens;
}

/** Reconstruye una acción (un comando simple) a partir de sus tokens. */
function construir(tokens) {
  const palabras = [];
  const redirecciones = [];
  const opacas = [];
  let texto = '';
  let mascara = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.operador) {
      const destino = tokens[i + 1];
      if (TRUNCANTES.has(t.operador) && destino && !destino.operador) redirecciones.push(destino.texto);
      // SCRUM-1966 · Se SUMA, no sustituye: la regla 5 sigue leyendo `redirecciones` como siempre.
      if (TRUNCANTES.has(t.operador) && destino && !destino.operador && destinoOpaco(destino)) opacas.push(destino.texto);
      continue;
    }
    if (texto.length) { texto += ' '; mascara.push(false); }
    texto += t.texto;
    mascara = mascara.concat(t.mascara);
    palabras.push(t);
  }
  // El programa: la primera palabra que no sea una asignación de entorno (`VAR=x cmd`).
  const util = palabras.filter((p) => !/^[A-Za-z_][A-Za-z0-9_]*=/.test(p.texto));
  const programa = util.length ? path.basename(util[0].texto).toLowerCase() : '';
  // SCRUM-1966 · Las asignaciones de la acción, delante del programa (`f=a cmd`, `f=a`) o detrás
  // (`export f=a`): de aquí sale de dónde viene la ruta de una variable SIN evaluar el shell.
  const asignaciones = palabras
    .map((p) => /^([A-Za-z_][A-Za-z0-9_]*)=([\s\S]*)$/.exec(p.texto))
    .filter(Boolean)
    .map((m) => ({ nombre: m[1], valor: m[2] }));
  return { texto, mascara, palabras: util, redirecciones, programa, opacas, asignaciones };
}

/**
 * Todas las acciones que una línea llega a EJECUTAR: cada comando simple, más lo que se
 * ejecuta dentro de un envoltorio o de una sustitución de comando.
 */
export function acciones(comando, profundidad = 0, herramienta) {
  const salida = [];
  if (profundidad > 3) return salida; // cota: una línea no se anida sola hasta el infinito
  let actual = [];
  const cerrar = () => {
    if (actual.length) salida.push(construir(actual));
    actual = [];
  };
  for (const t of tokenizar(comando, herramienta)) {
    if (t.operador && SEPARADORES.has(t.operador)) cerrar();
    else actual.push(t);
  }
  cerrar();

  // 1) Envoltorios: su argumento entrecomillado es una línea de comando de verdad.
  for (const a of [...salida]) {
    if (!ENVOLTORIOS.has(a.programa)) continue;
    for (const p of a.palabras) if (p.entrecomillado) salida.push(...acciones(p.texto, profundidad + 1, herramienta));
  }
  // 1-bis) SCRUM-744 · Banderas que llevan CÓDIGO (`node -e "…"`).
  //
  // 🔴 EL PAYLOAD VA CON LA MÁSCARA A CERO, y ésa es la decisión del ticket. Dentro de `-e` NO
  // HAY «mención»: todo lo que hay ahí se ejecuta, comillas incluidas — `['db','push']` son
  // comillas de JavaScript, no de un shell, y tratarlas como si escondieran texto inerte es
  // justo lo que dejaba pasar la invocación real. Se recursa ADEMÁS como línea de comando, por
  // si dentro hay un `bash -c` anidado.
  //
  // El precio, medido y declarado: `node -e "console.log('prisma db push')"` queda BLOQUEADO
  // aunque sólo imprima. Es la dirección segura —el guard yerra cerrado— y el rodeo es escribirlo
  // en un fichero, que además es lo que uno hace con cualquier cosa que no sea de usar y tirar.
  for (const a of [...salida]) {
    const banderas = BANDERAS_DE_CODIGO.get(a.programa);
    if (!banderas) continue;
    for (let i = 0; i < a.palabras.length; i++) {
      const t = a.palabras[i].texto;
      const conIgual = t.match(/^(--?[A-Za-z-]+)=([\s\S]*)$/);
      const payload = conIgual && banderas.has(conIgual[1]) ? conIgual[2]
        : (banderas.has(t) && a.palabras[i + 1] ? a.palabras[i + 1].texto : null);
      if (payload == null || payload === '') continue;
      salida.push({
        texto: payload,
        mascara: new Array(payload.length).fill(false), // todo ejecutable: nada es mención
        palabras: [],
        redirecciones: [],
        programa: '',
      });
      salida.push(...acciones(payload, profundidad + 1, herramienta));
    }
  }
  // 2) Sustitución de comando: se ejecuta esté donde esté, también dentro de comillas.
  for (const m of comando.matchAll(/\$\(([\s\S]*?)\)|`([\s\S]*?)`/g)) {
    salida.push(...acciones(m[1] ?? m[2] ?? '', profundidad + 1, herramienta));
  }
  return salida;
}

/**
 * ¿El patrón acierta sobre ALGO QUE SE INVOCA? Un acierto que cae entero dentro de un argumento
 * entrecomillado no cuenta: eso es mencionar, no ejecutar.
 */
export function coincide(re, accion) {
  const g = new RegExp(re.source, re.flags.includes('g') ? re.flags : `${re.flags}g`);
  for (const m of accion.texto.matchAll(g)) {
    for (let k = m.index; k < m.index + m[0].length; k++) {
      if (!accion.mascara[k]) return true;
    }
  }
  return false;
}

// ── SCRUM-454 (b) · LA FAMILIA QUE LA BARRERA NO MIRABA ─────────────────────────────────────
//
// Medido con el hook real el 11-ago-2026: `git checkout --`, `git restore`, `git clean`,
// `git reset --hard` y `>` sobre una ruta existente PASABAN los cinco. Es decir, los cuatro
// trabajos perdidos ese día se perdieron por mecanismos que la barrera no miraba. No faltaba
// una barrera: faltaba ESTA FAMILIA dentro de la que ya existía.
//
// EL DIAGNÓSTICO QUE MANDA, de la sesión que perdió el cuarto: «la comprobación estaba en el
// propio comando y me llegó DESPUÉS de haber escrito — el orden era el error». Eso descarta la
// solución que parece obvia (encadenar `git status &&` delante): el fallo no es que falte la
// comprobación, es que llega tarde. Por eso vive aquí, en un PreToolUse, que es el único sitio
// donde llega antes por construcción y no por disciplina.
//
// EL CRITERIO: **no se bloquea el comando, se bloquea la pérdida.** Cada regla comprueba el
// estado ANTES y solo bloquea si hay algo que perder. Un `>` sobre un fichero nuevo, un
// `git checkout --` con el árbol limpio o un `git restore --staged` no caen — y eso no es un
// detalle: una barrera que bloquea lo legítimo la desactiva entera alguien con prisa, y entonces
// protege menos que ninguna.
//
// JURISDICCIÓN, declarada: lo que git considera suyo y no ignora. Un fichero fuera del repo, o
// uno que el `.gitignore` cubre (`dist/`, salidas de scripts), NO se protege — desde aquí no hay
// forma de distinguir un borrador de un artefacto, y equivocarse por exceso ahí es lo que
// convierte la barrera en ruido.

export const SENTINEL_DESTRUCTIVO_POR_DEFECTO = path.join(AQUI, '..', 'allow-destructivo');

// ── SCRUM-176b · `--force` SE COMPARA POR IDENTIDAD DE BANDERA, NO POR SUBCADENA ─────────────
//
// El patrón viejo era `/(^|[^A-Za-z-])--force(-with-lease)?\b/`. El ancla de la izquierda estaba
// bien; la de la derecha no: `\b` entre la `e` y el guion de `-device` EXISTE, así que
// `--force-device-scale-factor` —calibrado de Chrome, que no borra nada— salía bloqueado igual
// que `git push --force`. Y este guard es el que sostiene AA2: uno que estorba es uno que alguien
// acaba apagando, y ese día se apaga también lo que sí protegía. Es el mismo criterio que ya está
// escrito veinte líneas más abajo para la familia de SCRUM-454.
//
// SE NIEGA POR DEFECTO. Cualquier `--force-loquesea` sigue bloqueada mientras no esté AQUÍ, con
// su motivo. Eximir por lista visible es la única manera de aflojar un guard de seguridad sin
// abrir un agujero que nadie vea: cada línea de esta lista es un agujero, y se ve.
export const FORCE_EXENTAS = new Set([
  '--force-device-scale-factor',    // escala del navegador headless: hace falta para MEDIR (SCRUM-720d)
  '--force-color-profile',          // fija el perfil de color, para que la captura no dependa del monitor
  '--force-prefers-reduced-motion', // mide la pantalla con las animaciones apagadas (AB6)
]);

/**
 * La bandera peligrosa de la familia `--force` que se va a EJECUTAR, o `null`.
 *
 * Compara PALABRAS y no mira comillas, y esto se midió antes de escribirlo:
 *
 *   git push "--force" origin main    →  palabras: [git, push, --force, origin, main]   ← se EJECUTA
 *   git commit -m "…push --force"     →  palabras: [git, commit, -m, MENSAJE]           ← ya no está
 *
 * Es decir: la mención la borra `descontarTexto` ANTES, sustituyendo la carga de texto entera. Las
 * comillas no son la frontera entre mencionar y ejecutar —el shell entrega `"--force"` igual—, y
 * filtrarlas habría abierto justo esa vía de escape. Lo intenté y lo tumbó un test de SCRUM-454
 * que tenía razón.
 */
export function forcePeligrosa(lista) {
  for (const accion of lista) {
    for (const p of accion.palabras) {
      // `--force-device-scale-factor=1` es la MISMA bandera que sin valor: se compara el nombre.
      const bandera = p.texto.split('=')[0];
      if (!bandera.startsWith('--force')) continue;
      if (!FORCE_EXENTAS.has(bandera)) return bandera;
    }
  }
  return null;
}

/**
 * `-f` es `--force` con otro nombre, y el control negativo de SCRUM-176b lo encontró ESCAPANDO:
 * `git push -f origin main` pasaba el guard entero. Agujero preexistente, no abierto aquí.
 *
 * Se mira ACOTADO a `git push`. En `rm -f`, `grep -f` o `npm i -f` esa misma letra significa otras
 * cosas, y bloquearla en general sería fabricar el falso positivo que este ticket viene a quitar.
 */
export function gitPushForzadoCorto(lista) {
  for (const accion of lista) {
    if (accion.programa !== 'git') continue;
    const palabras = accion.palabras.map((p) => p.texto);
    if (!palabras.includes('push')) continue;
    // Identidad, no prefijo: `-f` exacto, o agrupada con otras cortas (`-fu`), nunca `-follow`.
    const corta = palabras.find((t) => /^-[A-Za-z]+$/.test(t) && t.slice(1).includes('f'));
    if (corta) return corta;
  }
  return null;
}

const RUTAS_INERTES = /^(\/dev\/|nul$|con$|\/proc\/)/i;

function correrGit(args, cwd) {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', windowsHide: true });
  if (r.error || typeof r.status !== 'number') return null; // no se pudo preguntar
  return { code: r.status, salida: (r.stdout || '').trim() };
}

const esEnlace = (p) => {
  try {
    return fs.lstatSync(p).isSymbolicLink();
  } catch {
    return false;
  }
};

/**
 * SCRUM-1091 · Traduce un destino con forma MSYS (`/c/Users/…`) a la forma que `path` nativo
 * entiende (`C:/Users/…`). Sin esto, en Windows `path.isAbsolute('/c/…')` ya da `true` —así que
 * `cwdDelComando` lo devolvía TAL CUAL, sin traducir— y luego cualquier `path.resolve(cwd, …)`
 * trataba ese `cwd` como una ruta RELATIVA al drive actual, duplicando la letra
 * (`C:\c\Users\…`, que no existe). El guard leía el ENOENT de esa ruta inventada como «no hay
 * nada que perder»: fallaba ABIERTO justo en la regla 5 (redirección que trunca) con el
 * `cd "/c/…" && …` que usa TODA sesión de esta máquina — medido, SCRUM-1091. Un solo punto: el
 * string nace aquí, no en cada consumidor de `cwd`.
 */
function posixADrive(destino, plataforma) {
  if (plataforma !== 'win32') return destino;
  const m = /^\/([a-zA-Z])(\/.*)?$/.exec(destino);
  return m ? `${m[1]}:${m[2] || '/'}` : destino;
}

/**
 * Desde dónde se ejecuta. Un `cd X && …` al principio es la forma normal de trabajar en este
 * repo con cuatro worktrees, y sin esto el guard miraría el árbol equivocado — que es peor que
 * no mirar: diría «limpio» de otro sitio.
 *
 * `plataforma` es inyectable (por defecto `process.platform`) SOLO para que el test de SCRUM-1091
 * pueda ejercer la traducción MSYS→Windows en cualquier runner: el CI de este repo corre en
 * `ubuntu-latest` (`.github/workflows/ci.yml`), y esta máquina de desarrollo es Windows — el
 * defecto y el arreglo son de Windows, pero la prueba tiene que poder correr en los dos sitios.
 */
// SCRUM-1648b · `Set-Location X` (y sus alias) cambia de carpeta igual que `cd X`. Sin esto,
// `Set-Location X; git reset --hard` miraba el árbol de la sesión y no el de X.
const SET_LOCATION = new Set(['set-location', 'sl', 'chdir']);

export function cwdDelComando(comando, base, plataforma = process.platform, herramienta) {
  // El `path` AMBIENTE es el de la máquina que ejecuta node, no el de `plataforma`: en el CI de
  // este repo (`ubuntu-latest`) sería SIEMPRE `path.posix`, por mucho que aquí se pida 'win32', y
  // entonces ni `isAbsolute` reconocería `d:/…` ni `resolve` sabría qué hacer con él — el mismo
  // defecto una capa más abajo. Se elige el `path` a mano según `plataforma`, nunca el ambiente.
  const p = plataforma === 'win32' ? path.win32 : path.posix;
  for (const a of acciones(comando, 0, herramienta)) {
    const esCd = a.programa === 'cd';
    if (!esCd && !SET_LOCATION.has(a.programa)) continue;
    // `cd` se lee como siempre; `Set-Location -Path X` lleva la carpeta detrás de su bandera.
    const palabra = esCd ? a.palabras[1] : a.palabras.slice(1).find((w) => !w.texto.startsWith('-'));
    if (!palabra) continue;
    const destino = posixADrive(palabra.texto, plataforma);
    return p.isAbsolute(destino) ? destino : p.resolve(base, destino);
  }
  return base;
}

/** SCRUM-1648b · La carpeta desde la que preguntarle a git por `ruta`: ella, o su primer ancestro que exista. */
function carpetaDe(ruta) {
  let d = ruta;
  for (;;) {
    try {
      if (fs.statSync(d).isDirectory()) return d;
    } catch { /* no existe: se sube */ }
    const padre = path.dirname(d);
    if (padre === d) return d;
    d = padre;
  }
}

/** ¿La redirección trunca algo que git considera trabajo? Devuelve la ruta, o null. */
function ficheroQueSePierde(destino, cwd) {
  if (RUTAS_INERTES.test(destino)) return null;
  // SCRUM-1648b · La forma MSYS (`/c/…`) se traduce antes de mirar el disco, como en `cwdDelComando`.
  const nativo = posixADrive(destino, process.platform);
  const abs = path.isAbsolute(nativo) ? nativo : path.resolve(cwd, nativo);
  let st;
  try {
    st = fs.lstatSync(abs);
  } catch {
    return null; // NO EXISTE: es el control negativo, y no puede caer nunca.
  }
  if (!st.isFile()) return null;
  // SCRUM-1648b · Se pregunta a git desde LA CARPETA DEL FICHERO, no sólo desde la de la sesión: con
  // el fichero en OTRO repo, desde la sesión git da 128 y eso se leía como «fuera de jurisdicción»
  // (el `> SCRUM-447.md` del 11-ago, lanzado desde el checkout compartido). Se conserva también la
  // pregunta desde la sesión: basta con que UNA diga «existe y no se ignora», así que esto solo suma.
  const carpetas = [path.dirname(abs), cwd];
  for (const carpeta of carpetas) {
    const ig = correrGit(['check-ignore', '-q', '--', abs], carpeta);
    if (ig !== null && ig.code === 1) return abs; // 0 = ignorado · >1 = fuera de jurisdicción
  }
  return null;
}

// SCRUM-1966 · Los bucles en los que la variable de una redirección puede valer CUALQUIER ruta: los
// tres de bash y los de PowerShell (`foreach`, `ForEach-Object` y su alias `%`). Cada uno tiene caso
// en `tests/scrum1966-redireccion-con-destino-en-variable.test.mjs`.
const BUCLES = new Set(['for', 'while', 'until', 'foreach', 'foreach-object', '%']);

// SCRUM-1966 · ALLOWLIST, con su motivo: un destino opaco que EMPIEZA por la carpeta temporal no es
// del árbol, y es justo donde el canon de la casa (CLAUDE.md, la tanda con su TAP) manda escribir.
// Hueco a sabiendas: si alguien apunta `TMPDIR` dentro del árbol, esto no lo ve.
const DESTINOS_TEMPORALES = /^(\/tmp\/|\$TMPDIR\/|\$\{TMPDIR(:-[^}]*)?\}\/)/;

/**
 * SCRUM-1966 · Sin bucle, ¿la variable del destino se pone EN el propio comando a un fichero del
 * árbol que git no ignora (`f=a; … > "$f"`)? Devuelve la explicación, o null. No evalúa nada: lee
 * la asignación como texto y le pregunta al disco y a git, como la regla 5.
 */
function rutaDelArbolEnVariable(destino, lista, cwd) {
  const nombres = new Set([...destino.matchAll(/\$\{?([A-Za-z_][A-Za-z0-9_]*)/g)].map((m) => m[1]));
  for (const a of lista) {
    for (const { nombre, valor } of a.asignaciones || []) {
      if (!nombres.has(nombre)) continue;
      const victima = ficheroQueSePierde(valor, cwd);
      if (victima) return `'$${nombre}' vale '${valor}' en el mismo comando, un fichero que git no ignora (${victima})`;
    }
  }
  return null;
}

// ── SCRUM-2175 · LAS OPCIONES GLOBALES QUE VAN ENTRE `git` Y EL SUBCOMANDO ─────────────────────
//
// `git -C <árbol> switch -c X` pasaba sin mirar nada: se tomaba por subcomando la primera palabra
// detrás de `git`, que ahí es `-C`. Aquí se saltan las opciones y se devuelve la orden sin ellas;
// las que deciden QUÉ árbol se toca (o qué ficheros casan) se le repiten a git en la pregunta, para
// que las resuelva git (`-C` encadenadas incluidas) y no una copia nuestra de su algoritmo.
// Si no se puede saber el árbol, `ilegible` lleva el porqué y la familia PARA.
const GIT_CON_VALOR = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace', '--super-prefix', '--config-env', '--attr-source']);
const GIT_PATHSPEC = new Set(['--bare', '--literal-pathspecs', '--glob-pathspecs', '--noglob-pathspecs', '--icase-pathspecs']);
const GIT_INDIFERENTES = new Set(['-p', '-P', '--paginate', '--no-pager', '--no-replace-objects', '--no-optional-locks', '--no-lazy-fetch', '--no-advice', '--exec-path']);
// De `-c clave=valor` sólo viajan estas tres. 🔴 Las demás NO se le pasan a git a propósito: hay claves
// que EJECUTAN (`core.fsmonitor`), y el hook corre ANTES del permiso.
const GIT_CONFIG_QUE_CUENTA = /^core\.(worktree|bare|excludesfile)$/i;
const GIT_CONFIG_OPACA = /[$`]|^include(if)?\./i;
const GIT_FAMILIA = new Set(['checkout', 'switch', 'restore', 'reset', 'clean', 'worktree']);
/** Una sustitución sin comillas (`$(git rev-parse …)`) llega partida: no se sabe dónde acaba el valor. */
const roto = (t) => t.split('(').length !== t.split(')').length || t.split('`').length % 2 === 0;

/** La acción `k` sin sus opciones globales de git, más lo que hace falta para mirar SU árbol. */
function invocacionGit(lista, k, plataforma) {
  const a = lista[k];
  const globales = [];
  const carpetas = [];
  let ilegible = null;
  if (a.programa !== 'git') return { accion: a, globales, carpetas, ilegible };
  const ps = a.palabras;
  let buscar = false;
  let partida = false;
  let i = 1;
  for (; i < ps.length; i++) {
    let ficha = ps[i];
    if (/^[$`]/.test(ficha.texto)) { // `git $OPCIONES checkout …`: lo que sea eso va delante
      ilegible = `'${ficha.texto}' no se puede leer sin ejecutar el shell`;
      buscar = true;
      continue;
    }
    if (!ficha.texto.startsWith('-')) break;
    const m = /^(--[a-z-]+)=([\s\S]*)$/.exec(ficha.texto);
    const nombre = m ? m[1] : ficha.texto;
    if (!m && GIT_PATHSPEC.has(nombre)) globales.push(nombre);
    if (GIT_PATHSPEC.has(nombre) || GIT_INDIFERENTES.has(nombre)) continue;
    if (!GIT_CON_VALOR.has(nombre)) {
      ilegible = `no conozco la opcion global ${nombre}`;
      buscar = true;
      continue;
    }
    if (!m) ficha = ps[++i] || { texto: '', mascara: [] };
    if (roto(ficha.texto)) partida = true;
    const crudo = m ? m[2] : ficha.texto;
    if (nombre === '-c' || nombre === '--config-env') {
      const clave = crudo.split('=')[0];
      const cuenta = GIT_CONFIG_QUE_CUENTA.test(clave);
      if (GIT_CONFIG_OPACA.test(clave) || (cuenta && (nombre !== '-c' || destinoOpaco(ficha)))) {
        ilegible = `la configuracion '${crudo}' puede cambiar el arbol`;
      } else if (cuenta) globales.push(nombre, crudo);
      continue;
    }
    if (!['-C', '--git-dir', '--work-tree'].includes(nombre)) continue;
    if (destinoOpaco(ficha)) ilegible = `la ruta de ${nombre} es una variable, una sustitucion o un glob`;
    const valor = posixADrive(crudo, plataforma);
    globales.push(nombre, valor); // el árbol lo dice ESTA opción
    if (nombre === '-C') carpetas.push(valor);
  }
  let resto = ps.slice(i);
  if (buscar || partida) {
    // No se sabe qué palabra es el subcomando: se toma la primera de la familia. Con la sustitución
    // partida, también en las acciones siguientes (`-C $(cd x && pwd) reset` se corta en el `&&`).
    const cola = [...ps.slice(1), ...(partida ? lista.slice(k + 1).flatMap((b) => b.palabras) : [])];
    const j = cola.findIndex((p) => GIT_FAMILIA.has(p.texto));
    resto = j === -1 ? [] : cola.slice(j);
  }
  return { accion: { ...a, palabras: [ps[0], ...resto] }, globales, carpetas, ilegible };
}

// SCRUM-2175 · El aviso ofrecía el permiso de un solo uso a quien tenía su árbol limpio y sólo había
// lanzado la orden desde otra carpeta. Primero se dice qué árbol se ha mirado y cómo mirar el propio.
const COMO_MIRAR_EL_TUYO = (que, donde) =>
  `  Arbol mirado: ${donde}\n`
  + '  Si el tuyo es OTRO, dilo en la propia orden y se mira ese:\n'
  + `      cd <tu arbol> && ${que} ...      (en PowerShell: cd <tu arbol>; ${que} ...)\n`;

const arbolIlegible = (que, porQue, donde) => ({
  motivo:
    `'${que}' y NO se puede saber que arbol toca: ${porQue}.\n`
    + COMO_MIRAR_EL_TUYO(que, `ninguno (la orden sale de ${donde})`)
    + '  Tambien vale escribir la ruta en claro detras de -C.',
});

/**
 * SCRUM-1648b · El `git status` de la regla 6. Una ruta ABSOLUTA se pregunta en SU repo (desde su
 * carpeta), no en el de la sesión; las relativas, donde siempre. `null` = no se pudo mirar.
 */
function estadoDelDescarte(rutas, cwd, globales = []) {
  const base = ['status', '--porcelain', '--untracked-files=no'];
  const nativas = rutas.map((r) => posixADrive(r, process.platform));
  // SCRUM-2175 · Con `-C` y compañía el repo lo dicen ellas, también para una ruta absoluta.
  if (globales.length) {
    const estado = correrGit([...globales, ...base, ...(nativas.length ? ['--', ...nativas] : [])], cwd);
    return estado === null || estado.code !== 0 ? null : estado;
  }
  const absolutas = nativas.filter((r) => path.isAbsolute(r));
  const relativas = nativas.filter((r) => !path.isAbsolute(r));
  const consultas = [];
  if (relativas.length || !absolutas.length) consultas.push([relativas, cwd]);
  for (const r of absolutas) consultas.push([[r], carpetaDe(r)]);
  const lineas = [];
  for (const [de, donde] of consultas) {
    const estado = correrGit(de.length ? [...base, '--', ...de] : base, donde);
    if (estado === null || estado.code !== 0) return null;
    if (estado.salida) lineas.push(estado.salida);
  }
  return { code: 0, salida: lineas.join('\n') };
}

const flags = (a) => a.palabras.map((p) => p.texto).filter((t) => t.startsWith('-'));
const sinFlags = (a, desde) => a.palabras.slice(desde).map((p) => p.texto).filter((t) => !t.startsWith('-'));

/**
 * Las formas de descartar con git, y lo que hay que preguntar ANTES en cada una.
 * Devuelve `null` si el comando no es de esta familia.
 */
function descarteGit(a) {
  if (a.programa !== 'git' || a.palabras.length < 2) return null;
  const sub = a.palabras[1].texto;
  const todas = a.palabras.map((p) => p.texto);

  if (sub === 'checkout') {
    // La forma que descarta RUTAS es `--` o `.`.
    const corte = todas.indexOf('--');
    if (corte !== -1) return { que: 'git checkout --', rutas: todas.slice(corte + 1), tipo: 'descarte' };
    if (todas.includes('.')) return { que: 'git checkout .', rutas: ['.'], tipo: 'descarte' };
    // SCRUM-774 · `checkout -b <rama>` no descarta nada — git ARRASTRA lo sin commitear a la
    // rama nueva. El riesgo es otro: en un árbol COMPARTIDO entre sesiones, cambia bajo los pies
    // de quien tenía ese trabajo sin saberlo, y lo próximo que esa sesión haga (un merge, un
    // commit) aterriza en la rama nueva, no en la suya. Medido el 6-sep-2026 (SCRUM-774): así se
    // perdieron dos ficheros .sql y un merge de otra sesión.
    if (flags(a).some((f) => f === '-b' || f === '-B')) {
      return { que: 'git checkout -b', rutas: [], tipo: 'cambio-de-rama' };
    }
    // Cambiar a una rama YA EXISTENTE, sin crear: git lo permite con el árbol sucio si no hay
    // conflicto, y es una operación de rutina de una sola sesión en su propio árbol. Fuera de
    // alcance a propósito (decisión del fundador, SCRUM-774): sólo se pregunta por la forma que
    // CREA rama, que es la que dejó el árbol de otra sesión en un sitio que no esperaba.
    return null;
  }
  if (sub === 'switch') {
    // Mismo argumento que arriba: sólo `-c`/`-C` (crear) entra en esta familia.
    if (flags(a).some((f) => f === '-c' || f === '-C')) {
      return { que: 'git switch -c', rutas: [], tipo: 'cambio-de-rama' };
    }
    return null;
  }
  if (sub === 'restore') {
    // `--staged` a secas solo saca del índice: no toca el árbol, no pierde nada.
    const f = flags(a);
    if (f.includes('--staged') && !f.includes('--worktree') && !f.includes('-W')) return null;
    return { que: 'git restore', rutas: sinFlags(a, 2), tipo: 'descarte' };
  }
  if (sub === 'reset' && flags(a).some((f) => f === '--hard')) {
    return { que: 'git reset --hard', rutas: [], tipo: 'descarte' };
  }
  return null;
}

// SCRUM-1648b · `Remove-Item -Recurse` (y sus alias) borra un árbol igual que `rm -r`: entra en la
// regla 7. PowerShell admite la bandera abreviada (`-r`, `-rec`…), así que se compara por prefijo.
const REMOVE_ITEM = new Set(['remove-item', 'ri', 'del', 'erase', 'rd', 'rmdir']);
const esRecurse = (f) => /^-r[a-z]*$/i.test(f) && 'recurse'.startsWith(f.slice(1).toLowerCase());

/**
 * Las reglas 5-7. Devuelve `{motivo}` si hay algo que perder, o `null`.
 * ⚠️ Si algo revienta aquí dentro, el llamante deja pasar: esta familia es cobertura NUEVA, y
 * un fallo mío parando a las cuatro sesiones es peor que volver al estado de ayer.
 */
function perdidaInminente(lista, cwd, entorno = {}) {
  // SCRUM-1966 · El bucle es del COMANDO, no de la acción: `for f in a b; do … > "$f"; done` se
  // parte en tres acciones por los `;`, y la redirección vive en la del `do`.
  const bucle = lista.find((a) => BUCLES.has(a.programa));
  for (const [k, a] of lista.entries()) {
    // 5) Redirección que trunca un fichero existente. El caso del 11-ago: `> SCRUM-447.md`.
    for (const destino of a.redirecciones) {
      const victima = ficheroQueSePierde(destino, cwd);
      if (victima) {
        return {
          motivo:
            `'> ${destino}' TRUNCA un fichero que ya existe y que git no ignora (${victima}).\n`
            + '  El 11-ago-2026 asi se sobrescribio docs/master/SCRUM-447.md entero.\n'
            + "  Si quieres anadir, usa '>>'. Si de verdad quieres reemplazarlo, mira antes que hay dentro\n"
            + '  y crea .claude/allow-destructivo (un solo uso) para el siguiente intento.',
        };
      }
    }

    // 5-bis) SCRUM-1966 · Redirección que trunca un destino que no se puede leer sin ejecutar el
    // shell, en un bucle o con la variable puesta a un fichero del árbol. La regla 5 no lo veía.
    for (const destino of a.opacas || []) {
      if (DESTINOS_TEMPORALES.test(destino)) continue;
      const porQue = bucle ? `corre dentro de un bucle ('${bucle.programa}')` : rutaDelArbolEnVariable(destino, lista, cwd);
      if (porQue) {
        return {
          motivo:
            `'> ${destino}' TRUNCA un destino que no se puede leer sin ejecutar el shell, y ${porQue}.\n`
            + '  La regla 5 pregunta al disco por la ruta; aqui la ruta es una variable, una sustitucion\n'
            + '  o un glob, y el disco no la conoce: callaria. El 4-dic-2026 asi se sobrescribieron 12\n'
            + '  ficheros del arbol en un for (SCRUM-1966). Por que importa (A10):\n'
            + '  Una red de seguridad que no caza tiene el mismo aspecto que una que no tuvo nada que cazar.\n'
            + "  Escribe la ruta en claro (la regla 5 la mira), usa '>>' si quieres anadir, o crea\n"
            + '  .claude/allow-destructivo (un solo uso) si de verdad quieres reemplazar.',
        };
      }
    }

    // 6) Descartar cambios del arbol de trabajo. Solo bloquea si HAY cambios que descartar.
    //    SCRUM-2175 · `g` es la orden de git SIN sus opciones globales; el árbol lo dicen ellas.
    const { accion: g, globales, carpetas, ilegible } = invocacionGit(lista, k, entorno.plataforma || process.platform);
    const donde = globales.length ? `${cwd} con ${globales.join(' ')}` : cwd;
    const descarte = descarteGit(g);
    if (descarte && ilegible) return arbolIlegible(descarte.que, ilegible, cwd);
    if (descarte) {
      const estado = estadoDelDescarte(descarte.rutas, cwd, globales);
      if (estado === null || estado.code !== 0) {
        return {
          motivo:
            `'${descarte.que}' y NO se pudo comprobar el estado del arbol desde ${donde}.\n`
            + COMO_MIRAR_EL_TUYO(descarte.que, donde)
            + '  "No hay nada que perder" y "no supe mirar" son la misma respuesta con significados\n'
            + '  opuestos, asi que este se trata como el peor.',
        };
      }
      if (estado.salida) {
        const listado = estado.salida.split('\n').slice(0, 20).map((l) => `      ${l}`).join('\n');
        if (descarte.tipo === 'cambio-de-rama') {
          return {
            motivo:
              `'${descarte.que}' CAMBIA la rama actual de un arbol que tiene cambios SIN COMMITEAR.\n`
              + COMO_MIRAR_EL_TUYO(descarte.que, donde)
              + '  No se pierde nada al momento —git los arrastra a la rama nueva—, pero si este\n'
              + '  arbol es COMPARTIDO con otra sesion, es SU trabajo el que acaba de moverse de\n'
              + '  rama sin que ella lo sepa: su proximo commit o merge aterriza aqui, no en la suya\n'
              + '  (SCRUM-774, 6-sep-2026: asi se perdieron dos .sql y un merge ajeno).\n'
              + '  Esto es lo que hay sin commitear ahora mismo:\n'
              + `${listado}\n`
              + '  Si el arbol es tuyo, sigue. Si no estas segura de que sea tuyo: PARA y compruebalo\n'
              + '  (`npm run arbol:mio`). Si de verdad quieres seguir, crea .claude/allow-destructivo\n'
              + '  (un solo uso) y repite.',
          };
        }
        return {
          motivo:
            `'${descarte.que}' DESCARTA cambios sin commitear. Esto es lo que se perderia:\n`
            + `${listado}\n`
            + COMO_MIRAR_EL_TUYO(descarte.que, donde)
            + '  Commitealo, guardalo con `git stash`, o —si de verdad sobra— crea\n'
            + '  .claude/allow-destructivo (un solo uso) y repite. La comprobacion llega ANTES a\n'
            + '  proposito: encadenarla en el mismo comando es justo el orden que fallo.',
        };
      }
    }

    // 6b) `git clean`: lo que se pierde son los NO rastreados, asi que se pregunta en seco.
    if (g.programa === 'git' && g.palabras.length >= 2 && g.palabras[1].texto === 'clean') {
      if (ilegible) return arbolIlegible('git clean', ilegible, cwd);
      const seco = ['clean', '-n', '-d'];
      if (flags(g).some((f) => /^-[a-zA-Z]*x/.test(f))) seco.push('-x');
      let previo = correrGit([...globales, ...seco], cwd);
      // SCRUM-1648b · Una ruta ABSOLUTA en `git clean` se pregunta ADEMÁS en su carpeta (solo suma).
      for (const r of sinFlags(g, 2).map((t) => posixADrive(t, process.platform)).filter((t) => path.isAbsolute(t))) {
        const alli = correrGit(seco, carpetaDe(r));
        if (previo === null || alli === null || alli.code !== 0) { previo = null; break; }
        if (alli.salida) previo = { code: previo.code, salida: [previo.salida, alli.salida].filter(Boolean).join('\n') };
      }
      if (previo === null || previo.code !== 0) {
        return {
          motivo:
            `'git clean' y NO se pudo comprobar que borraria desde ${donde}. Se trata como el peor caso.\n`
            + COMO_MIRAR_EL_TUYO('git clean', donde),
        };
      }
      if (previo.salida) {
        return {
          motivo:
            'git clean BORRA ficheros no rastreados. Esto es lo que se llevaria:\n'
            + previo.salida.split('\n').slice(0, 20).map((l) => `      ${l}`).join('\n')
            + '\n'
            + COMO_MIRAR_EL_TUYO('git clean', donde)
            + '  Si sobran, crea .claude/allow-destructivo (un solo uso) y repite.',
        };
      }
    }

    // 7) Cadenas de junction (SCRUM-429). `git worktree remove` siguio una y vacio el
    //    node_modules COMPARTIDO, dos veces. La comprobacion previa es igual de barata: mirar
    //    si eso es un enlace o una carpeta de verdad.
    const texto = a.texto;
    const esBorradoDeArbol =
      (a.programa === 'git' && /\bworktree\b[\s\S]*\bremove\b/.test(texto))
      || (a.programa === 'rm' && flags(a).some((f) => /^-[a-zA-Z]*r/i.test(f)))
      || (REMOVE_ITEM.has(a.programa) && flags(a).some(esRecurse))
      || (/\brmdir\b/.test(texto) && /\s\/s\b/i.test(texto));
    if (esBorradoDeArbol) {
      // SCRUM-1792 · La forma MSYS (`/c/Users/…`, la de toda sesión desde Git Bash) empieza por
      // `/`, y el filtro de abajo la tiraba ENTERA por tomarla por una opción de `rmdir` (`/s`):
      // `git worktree remove "/c/…"` pasaba sin mirar nada. Se traduce ANTES del filtro y solo si
      // es `/<letra>/…`: `/s`, `/q` y `/c` siguen siendo opciones. `plataforma` y la sonda son
      // inyectables por `evaluar()` SOLO para que el test corra igual en el CI de Linux.
      const plataforma = entorno.plataforma || process.platform;
      const pth = plataforma === 'win32' ? path.win32 : path.posix;
      const enlace = entorno.esEnlace || esEnlace;
      const palabras = a.palabras.slice(1).map((p) => p.texto)
        .map((t) => (/^\/[a-zA-Z]\//.test(t) ? posixADrive(t, plataforma) : t));
      const rutas = palabras.filter((t) => !t.startsWith('-') && !t.startsWith('/'));
      // SCRUM-2175 · `git -C X worktree remove rel` borra X/rel: se mira ADEMÁS desde X (solo suma).
      const bases = [cwd, ...(carpetas.length ? [pth.resolve(cwd, ...carpetas)] : [])];
      const [, sub, orden, ...quita] = g.palabras.map((p) => p.texto);
      if (ilegible && sub === 'worktree' && orden === 'remove'
        && quita.some((t) => !/^[-$`]/.test(t) && !pth.isAbsolute(posixADrive(t, plataforma)))) {
        return arbolIlegible('git worktree remove', ilegible, cwd);
      }
      for (const [ruta, desde] of rutas.flatMap((r) => bases.map((b) => [r, b]))) {
        const abs = pth.isAbsolute(ruta) ? ruta : pth.resolve(desde, ruta);
        const victima = enlace(abs) ? abs : enlace(pth.join(abs, 'node_modules')) ? pth.join(abs, 'node_modules') : null;
        if (victima) {
          return {
            motivo:
              `'${ruta}' contiene un ENLACE (junction): ${victima}.\n`
              + '  Un borrado recursivo lo SIGUE y se lleva el destino, que es compartido. Asi se vacio\n'
              + '  el node_modules comun dos veces (SCRUM-429).\n'
              + `  Quita antes el enlace SIN seguirlo:  cmd /c rmdir "${victima.replace(/\//g, '\\')}"  (sin /s).`,
          };
        }
      }
    }
  }
  return null;
}

/**
 * Las CUATRO reglas de AA2. Los patrones son los mismos que tenía la versión en bash: lo que
 * cambia es el texto sobre el que se aplican, no lo que se considera peligroso.
 */
// ── SCRUM-1831 · LA REGLA 4, POR SIGNIFICADO ────────────────────────────────────────────────
// La regex exigía la r ANTES que la f y en el MISMO grupo: `rm -fr "/c/…"`, `rm -r -f "/c/…"` y
// `rm -R -f "C:\…"` pasaban (medido en rojo: tests/scrum1831-regla4-banderas-por-significado).
// Esto mira las PALABRAS desde un `rm` que se ejecuta (no entre comillas): recursivo (`r`/`R` en
// un grupo corto, o `--recursive`) + forzado (`f`, o `--force`), en cualquier orden y posición
// hasta `--`, y un operando absoluto (`/`, `~` o unidad). Solo SUMA: la regex sigue al lado.
const RM_RF_LITERAL = /rm +-[a-zA-Z]*[rR][a-zA-Z]*[fF][a-zA-Z]* +("?(\/|~|[A-Za-z]:))/;
function rmRecursivoForzadoFuera(a) {
  const ps = a.palabras || [];
  const i = ps.findIndex((p) => /^rm(\.exe)?$/i.test(path.basename(p.texto)) && (p.mascara || []).some((m) => !m));
  if (i < 0) return false;
  let recursivo = false, forzado = false, fuera = false, finOpciones = false;
  for (const { texto: t } of ps.slice(i + 1)) {
    if (!finOpciones && t === '--') { finOpciones = true; continue; }
    if (!finOpciones && /^--recursive$/i.test(t)) { recursivo = true; continue; }
    if (!finOpciones && /^--force$/i.test(t)) { forzado = true; continue; }
    if (!finOpciones && /^-[a-zA-Z]+$/.test(t)) {
      if (/r/i.test(t)) recursivo = true;
      if (/f/i.test(t)) forzado = true;
      continue;
    }
    if (/^["']?(\/|~|[A-Za-z]:)/.test(t)) fuera = true;
  }
  return recursivo && forzado && fuera;
}

// ── SCRUM-2064 · GENERAR EL CLIENTE DE PRISMA DESDE UN ÁRBOL ENLAZADO ───────────────────────
// Si `node_modules` es una junction al compartido, generar reescribe el cliente de TODAS las
// sesiones de la máquina (A1). Las formas están censadas, con su cita, en docs/master/SCRUM-2064.md.
// Se casa por IDENTIDAD de palabra: el CLI (`prisma`, con ruta, versión o extensión, o su
// `build/index.js`) y, saltando banderas, el verbo EXACTO. Esté donde esté en la acción, porque
// `npx`, `timeout 60` o `cmd /c` van delante. `prisma format` y `docs/prisma-generate.md` no casan.
const CLI_PRISMA = /^prisma(@[^\\/]+)?(\.(cmd|ps1|exe))?$/i;
const CLI_PRISMA_JS = /(^|[\\/])prisma[\\/]build[\\/]index\.js$/i;
// Dentro de `node -e` (y en el JSON ilegible) no hay palabras: el patrón de SCRUM-744, un solo verbo.
const GENERA_EN_CODIGO = /\bprisma\b[\s\S]{0,200}?\bgenerate\b/i;
/** Los scripts de `package.json` que la ejecutan. Su test los deriva del fichero y los compara. */
export const SCRIPTS_QUE_GENERAN = new Set(['prisma:generate', 'postinstall']);

/** La orden que genera el cliente de Prisma, tal como se escribió, o `null` si la acción no lo hace. */
export function ordenQueGeneraCliente(a) {
  const ps = (a.palabras || []).map((p) => p.texto);
  if (!ps.length) return (GENERA_EN_CODIGO.exec(a.texto) || [null])[0];
  for (let i = 0; i < ps.length; i++) {
    const nombre = ps[i].split(/[\\/]/).pop();
    const [verbo, script] = ps.slice(i + 1).filter((t) => !t.startsWith('-'));
    const esCli = CLI_PRISMA.test(nombre) || CLI_PRISMA_JS.test(ps[i]);
    if (esCli && verbo === 'generate') return ps.join(' ');
    if (/^npm(\.cmd|\.ps1)?$/i.test(nombre) && /^run(-script)?$/.test(verbo || '') && SCRIPTS_QUE_GENERAN.has(script)) {
      return ps.join(' ');
    }
  }
  return null;
}

/**
 * El `node_modules` que Node resolvería desde `cwd` (el más cercano subiendo), SOLO si es un enlace.
 * `null` si es una carpeta de verdad o si no hay ninguno.
 */
function nodeModulesEnlazado(cwd) {
  for (let d = path.resolve(cwd); ; d = path.dirname(d)) {
    const ruta = path.join(d, 'node_modules');
    if (esEnlace(ruta)) {
      let destino = '(no se pudo leer el destino)';
      try { destino = fs.readlinkSync(ruta); } catch { /* sigue siendo un enlace: se para igual */ }
      return { ruta, destino };
    }
    if (fs.existsSync(ruta) || path.dirname(d) === d) return null;
  }
}

// ── SCRUM-2066 · `npm ci` (Y SUS ALIAS) DESDE UN ÁRBOL ENLAZADO ────────────────────────────
// MEDIDO el 15-dic-2026 en un temporal fuera de todo árbol (tabla en docs/master/SCRUM-2066.md):
// con `node_modules` como junction, `npm ci` borra lo que hay DENTRO del destino y quita el enlace,
// desde Git Bash y desde PowerShell 5.1. Sobre el compartido, eso vacía el de TODAS las sesiones
// (A1). Solo los verbos MEDIDOS; `npm ci --dry-run` se midió y deja el destino entero.
// `rm -rf`, `Remove-Item -Recurse` y `git clean -xdf` ya los paran las reglas 7 y 6b.
export const VERBOS_QUE_VACIAN_NODE_MODULES = new Set([
  'ci', 'ic', 'clean-install', 'install-clean', 'isntall-clean',
  'cit', 'clean-install-test', 'sit', 'install-ci-test',
]);

/** La orden de npm que vacía `node_modules`, tal como se escribió, o `null`. Por palabra, no por subcadena. */
export function ordenQueVaciaNodeModules(a) {
  const ps = (a.palabras || []).map((p) => p.texto);
  for (let i = 0; i < ps.length; i++) {
    if (!/^npm(\.cmd|\.ps1)?$/i.test(ps[i].split(/[\\/]/).pop())) continue;
    const resto = ps.slice(i + 1);
    const [verbo] = resto.filter((t) => !t.startsWith('-'));
    if (VERBOS_QUE_VACIAN_NODE_MODULES.has(verbo) && !resto.includes('--dry-run')) return ps.join(' ');
  }
  return null;
}

function reglas(lista, sentinelPath, entorno = {}) {
  const enAlguna = (re) => lista.some((a) => coincide(re, a));

  // ── SCRUM-744 · LA ACCIÓN, NO LA FORMA DE ESCRIBIRLA ──────────────────────────────────────
  //
  // El patrón viejo era `prisma[^"]{0,40}migrate +dev`: exigía los dos verbos SEPARADOS POR
  // ESPACIOS y a menos de 40 caracteres del nombre, y que por medio no hubiera una comilla. Eso
  // no describe la acción: describe UNA MANERA DE TECLEARLA. La casa invoca de otra —
  // `spawnSync(process.execPath, [require.resolve('prisma/build/index.js'), 'db', 'push'])`— y
  // ahí los verbos van en un array, con comillas y comas por medio.
  //
  // `subcomando()` tolera lo que separa a los dos verbos (`'db','push'`, `db  push`, `db","push`)
  // y ensancha la distancia hasta el nombre del CLI, porque `require.resolve('prisma/build/…')`
  // ya se come esos 40. Lo que NO se toca es el árbitro de SCRUM-454: sigue haciendo falta que la
  // coincidencia toque al menos un carácter que no venga de dentro de unas comillas, así que
  // `git commit -m "no ejecutes prisma db push"` sigue pasando.
  const subcomando = (a, b) =>
    new RegExp(`\\bprisma\\b[\\s\\S]{0,200}?\\b${a}\\b[^A-Za-z0-9]{0,4}\\b${b}\\b`, 'i');

  // 1) prisma migrate dev — PROHIBIDO siempre (regla 3: Prisma sin TTY)
  if (enAlguna(subcomando('migrate', 'dev'))) {
    return {
      bloqueado: true,
      motivo:
        "'prisma migrate dev' esta prohibido (regla 3). Usa 'prisma migrate diff' (preview) y luego 'db push' autorizado.",
    };
  }

  // 1-bis) SCRUM-744 · LOS DOS QUE NO ESTABAN EN LA LISTA, y el censo era el hallazgo.
  //
  // 🔴 Medido el 4-sep-2026 con el hook real: la lista de subcomandos destructivos de Prisma
  // tenía DOS entradas —`migrate dev` y `db push`— y `npx prisma migrate reset`, que BORRA Y
  // RECREA LA BASE ENTERA, **pasaba**. `migrate reset --force` sí caía, pero por la regla de
  // `--force` (regla 3 de AA2): o sea, por accidente y no porque nadie lo hubiera considerado.
  // Un guard que para el caso peligroso sólo cuando además lleva otra bandera es un guard que no
  // sabe lo que protege.
  //
  // `db execute` ejecuta el SQL que le des CONTRA LA BASE, sin clasificarlo. La casa tiene un
  // camino para eso —`scripts/aplicar-sql-dev.mjs`, que pasa el fichero por
  // `_clasificador-sql.mjs` y RECHAZA POR DEFECTO lo que no reconoce como aditivo— y ese camino
  // sigue funcionando: el hook ve `node scripts/aplicar-sql-dev.mjs …`, no `db execute`. Lo que
  // se bloquea es teclearlo a mano, que es exactamente saltarse el clasificador.
  // ⚠️ CADA ENTRADA SE AÑADE CON SU USO MEDIDO, no con una intuición. Barrido del 4-sep-2026 sobre
  // `package.json`, `scripts/`, `src/` y `.github/`: **ninguno de los cinco lo usa nadie** —y
  // `migrate deploy` aparecía en `preflight-schema-drift.mjs` sólo dentro de un comentario que dice
  // «cero `db push`, cero `migrate deploy`», o sea mención y no uso—. Bloquearlos no le quita el
  // camino a nadie. Los que SÍ tienen camino se quedan fuera a propósito: ver la lista de abajo.
  const DESTRUCTIVOS = [
    ['migrate', 'reset',
      "'prisma migrate reset' BORRA Y RECREA la base entera. No hay flujo en esta casa que lo use: " +
      'los cambios de esquema van por `migrate diff` (preview) + `db push` autorizado.'],
    ['db', 'execute',
      "'prisma db execute' ejecuta el SQL TAL CUAL contra la base, sin clasificarlo. Usa " +
      '`node scripts/aplicar-sql-dev.mjs --file <x.sql>` (ensena y no toca nada) y `--go` para aplicar: ' +
      'ese camino rechaza por defecto lo que no reconoce como aditivo.'],
    ['migrate', 'deploy',
      "'prisma migrate deploy' aplica migraciones a la base, y esta casa NO tiene flujo de " +
      'migraciones: no existe `prisma/migrations` y `migrate dev` esta prohibido (regla 3). ' +
      'Los cambios de esquema van por `db push` autorizado.'],
    ['migrate', 'resolve',
      "'prisma migrate resolve' escribe en la tabla de migraciones de la base para dar por " +
      'aplicada una migracion. Esta casa no usa migraciones (regla 3), asi que esto solo puede ' +
      'dejar la base diciendo algo que no es.'],
    // 🔴 `db seed` ENTRA POR DECISIÓN DEL ASESOR (4-sep-2026), y el motivo se escribe aquí porque
    // es el que hace revisable la decisión: **sembrar contra el destino equivocado ESCRIBE DATOS**,
    // y la confusión de destino es la familia de casi-accidentes de esta casa. Medido:
    // `prisma/seed.ts` hace `upsert` sobre el merchant 1 —nombre, NIF, dirección, plan— con un
    // `new PrismaClient()` a secas, sin comprobar a dónde apunta.
    //
    // El sentinel NO bloquea: confirma. Y confirmar antes de escribir en una base cuesta un
    // segundo. `npm run db:seed` sigue pasando —el hook ve el nombre del script, no el
    // subcomando—: ése es el hueco que mide SCRUM-746, y NO lo cierra esta línea.
    ['db', 'seed',
      "'prisma db seed' ESCRIBE DATOS en la base a la que apunte `DATABASE_URL`, y `prisma/seed.ts` " +
      'no comprueba a donde apunta. Si de verdad quieres sembrar, di contra que base: ' +
      '`DATABASE_URL_DEV=... node scripts/seed-demo.mjs` (ese si comprueba el destino).'],
    ['db', 'pull',
      "'prisma db pull' REESCRIBE `prisma/schema.prisma` con lo que haya en la base, y ese fichero " +
      'es del FUNDADOR. El esquema manda sobre la base, no al reves: si hay diferencia, el preview ' +
      'la ensena (`node scripts/preview-migracion.mjs`).'],
  ];
  for (const [a, b, motivo] of DESTRUCTIVOS) {
    if (enAlguna(subcomando(a, b))) return { bloqueado: true, motivo };
  }

  // 2) db push sin preview confirmado — exige sentinel de un solo uso.
  //    Flujo: migrate diff -> ensenar diff al fundador -> con su OK crear .claude/allow-db-push
  //    (touch) -> el siguiente db push pasa y consume el sentinel.
  //
  //    SE COMPRUEBA AQUÍ, PERO NO SE CONSUME AQUÍ (ver el final de la función). Consumirlo en
  //    este punto quemaba la autorización de un solo uso aunque el comando acabara BLOQUEADO
  //    por otra regla: `npx prisma db push --force-reset` con el sentinel puesto salía
  //    bloqueado por `--force` y el sentinel ya estaba borrado. El fundador había dado un OK
  //    que no ejecutó nada y tenía que volver a darlo — o peor, creerse que lo había gastado.
  //    Es un fallo PREEXISTENTE (venía de la versión en bash, con el mismo orden) que la
  //    portación a .mjs conservó tal cual; lo encontró la sesión 1 comparando implementaciones.
  const pideDbPush = enAlguna(subcomando('db', 'push'));
  if (pideDbPush && !fs.existsSync(sentinelPath)) {
    return {
      bloqueado: true,
      motivo:
        "'db push' sin preview confirmado. Ejecuta el preview (migrate diff), ensena el diff al fundador y, con su OK, crea .claude/allow-db-push (un solo uso) antes de reintentar.",
    };
  }

  // 3) --force (git push --force, npm --force, prisma --force...) — POR IDENTIDAD DE BANDERA
  //    desde SCRUM-176b. Ver FORCE_EXENTAS arriba: se niega por defecto y se exime a mano.
  const forzada = forcePeligrosa(lista) || gitPushForzadoCorto(lista);
  if (forzada) {
    return {
      bloqueado: true,
      motivo:
        `'${forzada}' esta prohibido por AA2 ('--force'). Si es imprescindible, pide OK explicito ` +
        'al fundador y que lo ejecute el.',
    };
  }

  // 4) rm -rf fuera del workspace (ruta absoluta, unidad o ~). Relativo dentro del repo se permite.
  //    SCRUM-1831: la regex de siempre se queda (regla 41) y se le SUMAN las banderas por su
  //    significado (`rmRecursivoForzadoFuera`): `-fr`, `-r -f`, `-R -f`… pasaban.
  if (enAlguna(RM_RF_LITERAL) || lista.some(rmRecursivoForzadoFuera)) {
    return {
      bloqueado: true,
      motivo:
        "'rm -rf' con ruta absoluta fuera del workspace esta prohibido (AA2). Usa rutas relativas dentro del repo.",
    };
  }

  // 4-bis) SCRUM-2064 · Generar el cliente de Prisma sobre un `node_modules` ENLAZADO (A1).
  const orden = lista.map(ordenQueGeneraCliente).find(Boolean);
  const enlazado = orden ? nodeModulesEnlazado(entorno.cwdGenerar || process.cwd()) : null;
  if (enlazado) {
    return {
      bloqueado: true,
      motivo:
        `'${orden}' reescribiria el cliente de Prisma de TODAS las sesiones de la maquina (A1).\n`
        + `  ${enlazado.ruta} es un ENLACE a:\n`
        + `      ${enlazado.destino}\n`
        + '  Que hacer: si hay que regenerar ESE cliente, diselo al orquestador: lo hace el, desde el\n'
        + '  checkout dueno del node_modules, con docs/equipo/trampas-del-entorno.md (seccion 10). Si tu\n'
        + '  tarea necesita su propio cliente, pide un arbol con node_modules propio (NM_PROPIO=1 en el\n'
        + '  lanzador): alli esta puerta no interviene.',
    };
  }

  // 4-ter) SCRUM-2066 · `npm ci` y sus alias sobre un `node_modules` ENLAZADO (A1).
  const ordenCi = lista.map(ordenQueVaciaNodeModules).find(Boolean);
  const ciEnlazado = ordenCi ? nodeModulesEnlazado(entorno.cwdGenerar || process.cwd()) : null;
  if (ciEnlazado) {
    return {
      bloqueado: true,
      motivo:
        `'${ordenCi}' BORRA lo que hay dentro de node_modules antes de instalar, y sigue el enlace:\n`
        + `  ${ciEnlazado.ruta} es un ENLACE (junction) a:\n`
        + `      ${ciEnlazado.destino}\n`
        + '  Ese node_modules es compartido por TODAS las sesiones de la maquina (A1): se vaciaria el de\n'
        + '  todas a la vez (medido en un temporal, docs/master/SCRUM-2066.md).\n'
        + '  Que hacer: si hay que reinstalar el compartido, diselo al orquestador: se hace desde\n'
        + '  cobroflash-backend, con el checkout quieto y el equipo parado. Si tu arbol necesita su\n'
        + `  propio node_modules, quita antes el enlace SIN seguirlo:  cmd /c rmdir "${ciEnlazado.ruta.replace(/\//g, '\\')}"  (sin /s).`,
    };
  }

  // Aquí ya no bloquea NADA. Solo ahora se gasta la autorización, y solo si se pidió un
  // `db push`: una autorización de un solo uso se consume cuando algo se va a ejecutar, no
  // cuando se mira. El orden es la regla entera — comprobar arriba, consumir abajo.
  //
  // Residuo conocido, escrito para que no sorprenda: que el hook deje pasar no garantiza que
  // el comando llegue a correr (el usuario aún puede denegarlo en el prompt de permisos). En
  // ese caso el sentinel sí se habrá gastado. Es el comportamiento de siempre y no se toca
  // aquí: desde el hook no hay forma de saber qué pasa después.
  // 5-7) SCRUM-454. Va después de las cuatro de AA2 a propósito: si un comando cae por `--force`
  // no hace falta preguntarle a git nada, y el mensaje que llega sigue siendo el de siempre.
  let perdida = null;
  try {
    perdida = perdidaInminente(lista, entorno.cwd || process.cwd(), entorno);
  } catch {
    perdida = null; // cobertura NUEVA: un fallo mío no puede parar a las cuatro sesiones.
  }
  const sentinelDestructivo = entorno.sentinelDestructivo || SENTINEL_DESTRUCTIVO_POR_DEFECTO;
  const autorizado = perdida !== null && fs.existsSync(sentinelDestructivo);
  if (perdida && !autorizado) return { bloqueado: true, motivo: perdida.motivo };

  // Solo aquí se gastan las autorizaciones, y por la misma razón que en la regla 2: un permiso
  // de un solo uso se consume cuando algo se va a ejecutar, no cuando se mira.
  if (pideDbPush) fs.rmSync(sentinelPath, { force: true });
  if (autorizado) fs.rmSync(sentinelDestructivo, { force: true });

  return { bloqueado: false, motivo: '' };
}

/**
 * Decide sobre el JSON crudo del tool call. `sentinelPath` es inyectable para que los tests
 * NUNCA toquen el sentinel de verdad (otra sesión puede estar a mitad de su flujo de db push).
 */
export function evaluar(crudo, sentinelPath = SENTINEL_POR_DEFECTO, opciones = {}) {
  const comando = extraerComando(crudo);
  const herramienta = extraerHerramienta(crudo); // SCRUM-1648b: en PowerShell `\` es literal
  const entorno = {
    cwd: opciones.cwd ? opciones.cwd : cwdDelComando(comando || '', opciones.base || process.cwd(), undefined, herramienta),
    // SCRUM-2064: el `cwd` que manda el arnés, y si no llega, el del proceso. Lo leen las reglas
    // 4-bis y 4-ter (SCRUM-2066).
    cwdGenerar: opciones.cwd
      || cwdDelComando(comando || '', extraerCwd(crudo) || opciones.base || process.cwd(), undefined, herramienta),
    sentinelDestructivo: opciones.sentinelDestructivo,
    plataforma: opciones.plataforma, // SCRUM-1792: solo los tests; en uso real, process.platform
    esEnlace: opciones.esEnlace, //     SCRUM-1792: solo los tests; en uso real, el lstat de verdad
  };
  // FAIL-CLOSED: si el JSON no se deja leer, se vuelve al comportamiento antiguo —mirar el
  // blob entero, SIN máscara— en vez de dejar pasar. Ruidoso, pero nunca ciego: un blob de
  // JSON es casi todo comillas, así que aplicarle el criterio de SCRUM-454 lo dejaría ciego
  // justo en el caso en el que no sabemos qué se va a ejecutar.
  if (comando === null) {
    return reglas([{ texto: crudo, mascara: [], palabras: [], redirecciones: [], programa: '' }], sentinelPath, entorno);
  }
  return reglas(acciones(descontarTexto(comando), 0, herramienta), sentinelPath, entorno);
}

// ── CLI ──────────────────────────────────────────────────────────────────────────────────
const invocadoDirectamente =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (invocadoDirectamente) {
  const crudo = fs.readFileSync(0, 'utf8');
  const { bloqueado, motivo } = evaluar(crudo);
  if (bloqueado) {
    process.stderr.write(`guard-dangerous BLOQUEADO: ${motivo}\n`);
    process.exit(2);
  }
  process.exit(0);
}

// ─────────────────────────────────────────────────────────────────────────────────────────
// HUECOS — qué clase de entrada sigue SIN cubrir (DoD de SCRUM-176, punto 3)
//
// Cubierto y bloqueado (verificado en rojo en tests/scrum176-guard-mensaje.test.mjs):
//   · la invocación directa, con o sin comillas alrededor (`bash -c "npx prisma db push"`)
//   · sustitución de comando dentro del argumento de `-m` (`-m "$(npx prisma db push)"`)
//   · JSON ilegible → se mira el blob crudo, como antes
//
// NO cubierto, a sabiendas:
//   · OFUSCACIÓN. Variables (`P=push; npx prisma db $P`), concatenación, `eval`, base64.
//     Nunca estuvo cubierto —tampoco por el grep anterior— y no se puede resolver mirando
//     texto: haría falta interceptar la ejecución, no el string.
//   · Un SHELL alimentado por heredoc (`bash <<EOF … EOF`) o por here-string: el cuerpo se
//     descuenta por ser texto y ahí sí se escaparía una invocación real. Se acepta porque el
//     patrón no aparece en este repo y cerrarlo exigiría saber qué programa consume el
//     heredoc; queda escrito para que no sorprenda.
//   · Mensaje de commit pasado por FICHERO (`git commit -F mensaje.txt`): su contenido no
//     llega nunca al hook, así que ni bloquea ni protege. Es un hueco simétrico y benigno.
//   · Herramientas que NO son Bash/PowerShell: el hook está matcheado solo a esas dos en
//     .claude/settings.json. Un `db push` lanzado por otra vía no pasa por aquí.
//
// SCRUM-454 — lo que la familia destructiva NO cubre, y por qué se decidió así:
//   · FUERA DEL REPO. Un `>` sobre un fichero de fuera del árbol de git no se toca: desde aquí
//     no hay forma de distinguir un borrador del fundador de una salida temporal, y bloquear
//     por si acaso en todo el disco es lo que convierte una barrera en ruido. Lo mismo con lo
//     que el `.gitignore` cubre.
//   · EL QUINTO MECANISMO, declarado fuera de alcance a propósito: si el trabajo MERECÍA
//     conservarse. Los cuatro de arriba son mecanismo y se comprueban; ése es criterio, y no
//     lo sabe una máquina. Se protege lo que se puede medir, no lo que haría falta adivinar.
//   · Un editor, un script de Node (`fs.writeFileSync`) o cualquier herramienta que no sea
//     Bash/PowerShell sobrescribe sin pasar por aquí. El hueco es el mismo de siempre y no lo
//     cierra este ticket: lo que se cierra es la vía por la que se perdieron los cuatro.
//
// SCRUM-744 — lo que se CIERRA, y lo que queda abierto después:
//
//   CERRADO: la invocación del CLI de Prisma por su ruta dentro de un `node -e`, que es como
//   esta casa lo lanza en cuatro sitios (`_prisma-sync`, `aplicar-sql-dev`,
//   `preflight-schema-drift` y `preview-migracion`; el runbook es docs/RUNBOOKS.md §R20).
//   Y la lista de subcomandos, que tenía
//   DOS entradas: ahora son siete, censadas contra el `--help` del CLI instalado en
//   `tests/scrum744-el-guard-mira-la-accion.test.mjs`.
//
//   NO cubierto, a sabiendas:
//   · UN SCRIPT DEL REPO que por dentro lance algo destructivo. El hook ve `node scripts/x.mjs`
//     y no lo que ese fichero hace. Es el mismo hueco que ya estaba declarado arriba para
//     `fs.writeFileSync`, y aquí es DELIBERADO: los scripts del árbol pasan por PR, y cerrarlo
//     obligaría a leer ficheros desde el hook. `scripts/aplicar-sql-dev.mjs` vive justo en ese
//     hueco a propósito — es el camino BUENO para el SQL, con su clasificador delante.
//   · `bash scripts/db-push-prod` y `npm run db:seed`: rutas declaradas en `package.json` que
//     llegan al hook como el nombre del script, no como el subcomando. Miden lo mismo que el
//     punto anterior y se dejan igual.
//   · `prisma db seed`, `prisma studio` y `prisma format` NO se bloquean: los dos primeros
//     tienen camino declarado y el tercero sólo reformatea. Los tres están en el censo del test
//     con su motivo, para que la decisión se pueda revisar en vez de deducirse de su ausencia.
//   · OTRAS BANDERAS QUE LLEVAN CÓDIGO. `BANDERAS_DE_CODIGO` sólo cubre `node`. `python -c`,
//     `perl -e`, `ruby -e` o `deno eval` tendrían el mismo agujero; no se añaden porque no
//     aparecen en este repo y cada uno necesita su propio control de falso positivo.
//   · Si algo revienta dentro de la familia nueva, se DEJA PASAR (try/catch en `reglas`). Es
//     cobertura nueva: un fallo mío parando a las cuatro sesiones sería peor que el estado de
//     ayer. Las cuatro reglas de AA2 no llevan esa red — ésas nunca dejan de mirar.
//
// SCRUM-2064 — lo que la regla 4-bis (generar el cliente con `node_modules` enlazado) NO cubre:
//   · UN ÁRBOL SIN `node_modules`, anidado bajo el checkout compartido: Node sube hasta el de éste,
//     que es una carpeta de verdad. A1 también lo prohíbe; el encargo lo dejó fuera.
//   · EL PROPIO CHECKOUT COMPARTIDO: ahí es donde el orquestador regenera con su procedimiento.
//   · Banderas con valor delante del verbo (`prisma --schema x generate`), `npm --prefix`, y
//     `cmd /c "node_modules\.bin\prisma …"` lanzado desde Bash (la barra se lee como escape).
//   · PRECIO, a sabiendas: `echo prisma generate` SIN comillas para en un árbol enlazado.
//
// SCRUM-1966 — lo que la regla 5-bis (redirección que trunca un destino opaco) NO cubre:
//   · SIN BUCLE y sin la asignación en el propio comando (`cat a > "$f"` con `f` del entorno, o
//     `f=$(git ls-files | head -1)`): de dónde sale la ruta no se lee sin ejecutar, y pasa.
//   · `Out-File`, `Set-Content` y `Tee-Object` de PowerShell con destino en variable: no son
//     redirecciones y no se miran. Tampoco `$f = 'a'` (asignación de PowerShell, con espacios).
//   · `xargs -I{} sh -c '… > {}'` y `find -exec`: `{}` no tiene forma de variable.
//   · `~/x`: la tilde no se expande y se lee como una carpeta `~` que no existe (regla 5).
//   · PRECIO, a sabiendas: en un bucle para TODO destino opaco que no empiece por la carpeta
//     temporal, también `> "$f.bak"` o `> "$OUT/$f"`. Se escribe la ruta, o `>>`, o el sentinel.
//
// SCRUM-2066 — lo que la regla 4-ter (`npm ci` y sus alias con `node_modules` enlazado) NO cubre:
//   · UN ÁRBOL SIN `node_modules`, anidado bajo el checkout compartido: Node sube hasta el de éste,
//     que es una carpeta de verdad, y la puerta no interviene. Sin víctima medida: los árboles del
//     lanzador de J son HERMANOS del compartido, no anidados. Quien mida un árbol así, abre su ticket.
//   · Banderas con valor delante del verbo (`npm --prefix x ci`, `npm --loglevel warn ci`): el
//     valor se toma por el verbo y pasa. El mismo hueco que la 4-bis.
//   · `npm install`, `npm prune` y `npm uninstall` reescriben el compartido sin vaciarlo: no se
//     midieron y no tienen puerta.
//   · PRECIO, a sabiendas: la ayuda de un alias (`npm ci --help`) también para; `npm help ci` pasa.
//     Y un `package.json` sin `node_modules` dentro de un árbol enlazado: npm instalaría en su
//     carpeta y la puerta, que sube hasta el enlace, para igual.
//   · Las reglas 7 y 6b, que paran `rm -rf`, `Remove-Item -Recurse` y `git clean -xdf` sobre la
//     junction, ceden a `.claude/allow-destructivo`; la 4-ter no. Qué hace `git clean -xdf` con la
//     junction NO se midió: lo paró el hook, y rodearlo era justo lo que el encargo prohibía.
//
// SCRUM-2175 — lo que leer las opciones globales de git NO cubre:
//   · EL ÁRBOL POR EL ENTORNO: `GIT_DIR=x GIT_WORK_TREE=y git checkout -- f`. Se mira la carpeta.
//   · UN ALIAS (`git co -- f`, `git -c alias.z=… z`): el subcomando no es de la familia.
//   · `git` CON OTRO NOMBRE O CON ALGO DELANTE: `git.exe`, `env git`, `timeout 60 git`.
//   · FORMAS QUE LA REGLA 6 NUNCA HA MIRADO, con `-C` o sin ella: `checkout -f`, `checkout <ruta>` sin
//     `--`, `switch --create` y `switch --discard-changes`.
//   · VARIOS `cd` en la misma orden: cuenta el PRIMERO, y una `-C` relativa se resuelve desde él.
//   · PRECIO, a sabiendas: `git -C "$WT" reset --hard` para aunque ese árbol esté limpio.
// ─────────────────────────────────────────────────────────────────────────────────────────
