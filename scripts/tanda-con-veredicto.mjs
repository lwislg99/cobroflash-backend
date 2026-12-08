// scripts/tanda-con-veredicto.mjs — SCRUM-858b · UNA TANDA SIN VEREDICTO NUNCA SALE EN VERDE.
//
// Uso (el script `test` de package.json):
//     node scripts/tanda-con-veredicto.mjs node --test --test-force-exit tests/*.test.mjs
//
// ═════════════════════════════════════════════════════════════════════════════════════════
// EL DEFECTO (SCRUM-858, 15-sep-2026): dos tandas se quedaron 161 y 257 minutos SIN ESCRIBIR UN
// BYTE y sin línea de resumen. Una tanda así no da rojo: no da nada, y lo que queda encima de la
// mesa es una salida parcial con «0 fallos hasta aquí». Es la forma más barata de fabricar un verde.
//
// Lo medido el 17-sep-2026 (docs/master/SCRUM-858.md): el cuelgue NO se reproduce en 5 pasadas
// completas + 5 `npm test`. El silencio SANO más largo es el de `scrum601`, un censo que tarda
// 2–2,5 min A NIVEL DE MÓDULO mientras el reporter retiene la salida por orden de fichero (195 s
// como máximo medido). Esto no arregla un cuelgue que no se ha visto: impide que vuelva a pasar
// EN SILENCIO.
//
// 🔴 POR QUÉ UN ENVOLTORIO Y NO UN `--import`: medido con Node 24.8, con `node --test --import=…` y
// con `NODE_OPTIONS=--import`, el módulo SOLO se carga en los procesos HIJO, nunca en el padre que
// imprime el resumen. El vigilante tiene que estar FUERA de la tanda.
//
// Lo que hace, y nada más:
//   · lanza la orden que recibe, SIN shell (el patrón lo expande `node --test` o la shell de npm);
//   · pasa su salida estándar y de error TAL CUAL, byte a byte;
//   · SILENCIO: si en `TANDA_SILENCIO_MAX_MIN` minutos (15 por defecto) no escribe nada, lo dice,
//     para SOLO su árbol y sale con 3;
//   · SIN RESUMEN: si sale con 0 pero por la salida estándar no ha pasado la línea de recuento
//     (`ℹ tests N` del spec o `# tests N` del TAP), sale con 4. Un cero sin recuento no es un
//     veredicto: es un proceso que se ha ido;
//   · en cualquier otro caso sale con EL MISMO código que la tanda (un rojo sigue siendo rojo);
//   · SIGINT/SIGTERM se reenvían al hijo;
//   · si la orden es `node --test` y `NODE_OPTIONS` trae `--test-reporter*`, los saca de ahí y se
//     los pasa como ARGUMENTOS, para que ningún `node --test` nieto los herede (SCRUM-1289b).
//
// ⚠️ El tope es de SILENCIO, no de duración: una tanda larga que va escribiendo no se toca. 15 min
// es 4,6× el peor silencio sano medido; bajarlo convierte esto en el rojo intermitente de SCRUM-852.
// ═════════════════════════════════════════════════════════════════════════════════════════
import { spawn, spawnSync } from 'node:child_process';
import { StringDecoder } from 'node:string_decoder';
import { reportersComoArgumentos } from './_reporters-de-node-options.mjs';
import { lectorDeHuellas, redactar, listarArbol, redactarArbol } from './_huella-de-la-caida.mjs';
import { argsDelTrozo, ficherosDeLaTanda } from './trozos-de-la-tanda.mjs';

const [orden, ...args] = process.argv.slice(2);
if (!orden) {
  process.stderr.write('uso: node scripts/tanda-con-veredicto.mjs <orden> [argumentos…]\n');
  process.exit(2);
}

const pedido = Number(process.env.TANDA_SILENCIO_MAX_MIN);
const TOPE_MIN = Number.isFinite(pedido) && pedido > 0 ? pedido : 15;
const TOPE_MS = TOPE_MIN * 60_000;
const RESUMEN = /(^|\n)\s*(ℹ|#) tests \d+/;

// 🔴 SCRUM-928: el recuento hay que leerlo SIN color. Medido el 17-sep-2026, el reporter pinta la
// línea entera —`ESC[34m` DELANTE del glifo y `ESC[39m` detrás del número—, y el `\s*` de `RESUMEN`
// no se traga un ESC. Con `FORCE_COLOR` en el entorno (las sesiones de fondo arrancaban con un 3
// heredado), una tanda SANA que salía 0 se leía como «sin resumen» y salía con 4: un verde
// convertido en rojo, y para cualquiera que use `npm test`.
//   · Se limpia para LEER. Lo que se IMPRIME sigue pasando tal cual, byte a byte (858b lo exige).
//   · Se quitan las secuencias CSI completas, no sólo las de color: un reporter que mueva el cursor
//     partiría el ancla igual, y aquí no hay nada que ganar siendo más estrecho.
//   · Lo que NO cambia: el umbral ni lo que se exige. Un recuento a medias («tests» sin número)
//     sigue sin valer, y una tanda que de verdad no lo emite sigue saliendo con 4.
const CSI = /\u001B\[[0-9;?]*[ -\/]*[@-~]/g;
const sinColor = (s) => s.replace(CSI, '');

// 🔴 SCRUM-1289b · LOS REPORTERS DE `NODE_OPTIONS` PASAN A SER ARGUMENTOS DE LA TANDA, Y SOLO DE ELLA.
// En `NODE_OPTIONS` los hereda cualquier `node --test` que lance un test, y ese hijo TRUNCABA el
// `tanda.tap` del padre: 94 % de NUL en TODAS las tandas del CI, verdes incluidas (SCRUM-1289).
// Los argumentos no se heredan. Detalle y por qué van detrás de `--test`: `_reporters-de-node-options.mjs`.
// 🔴 SCRUM-1934 · EL TROZO SE LEE Y SE BORRA ANTES DE LANZAR NADA: ningún hijo lo hereda. Un test
// que lance este mismo envoltorio con su propia orden (los de 858b lo hacen) no puede verse recortado
// por el trozo del CI que lo está corriendo.
const textoTrozo = process.env.TANDA_TROZO;
delete process.env.TANDA_TROZO;
const lanzar = reportersComoArgumentos(orden, args, process.env);
// Con `TANDA_TROZO=k/N` (la matriz de `ci.yml`) la tanda corre sólo los ficheros de su trozo. Si el
// trozo no se puede aplicar NO se corre la tanda entera en su lugar: se sale con 2, y el agregador
// del CI ve un trozo sin estado y sale CIEGO (`scripts/trozos-de-la-tanda.mjs`).
if (textoTrozo != null && textoTrozo !== '') {
  const r = argsDelTrozo(lanzar.args, textoTrozo, ficherosDeLaTanda());
  if (!r.ok) {
    process.stderr.write(`\n🔴 NO SUPE REPARTIR LA TANDA (SCRUM-1934): ${r.motivo}. No se corre nada.\n`);
    process.exit(2);
  }
  lanzar.args = r.args;
  process.stderr.write(`tanda · trozo ${r.k}/${r.n} (--test-shard): ${r.ficheros} de ${r.total} ficheros (SCRUM-1934)\n`);
}

// `node` se resuelve al MISMO binario que corre esto: sin shell no hay PATH de npm que valga.
const ejecutable = orden === 'node' ? process.execPath : orden;
const posix = process.platform !== 'win32';
const hijo = spawn(ejecutable, lanzar.args, { stdio: ['inherit', 'pipe', 'pipe'], windowsHide: true, detached: posix, env: lanzar.env });

let ultimaEscritura = Date.now();
let cola = '';
let conResumen = false;
const decodificador = new StringDecoder('utf8');

// 🔴 SCRUM-1331 / SCRUM-1332: además de pasar la salida, se LEE, para poder decir al final qué
// rojos NO son un caso que falle (un fichero que murió al salir, uno que no tenía red, un caso
// CIEGO). Es sólo lectura: nada de lo que el lector concluya toca el código de salida, y si el
// lector fallara se calla él, no la tanda. Qué lee y sus límites: `_huella-de-la-caida.mjs`.
const huellas = lectorDeHuellas();
let lectorRoto = null;

hijo.stdout.on('data', (trozo) => {
  ultimaEscritura = Date.now();
  process.stdout.write(trozo);
  const texto = decodificador.write(trozo);
  cola = (cola + texto).slice(-4000);
  if (!conResumen && RESUMEN.test(sinColor(cola))) conResumen = true;
  if (!lectorRoto) { try { huellas.texto(texto); } catch (e) { lectorRoto = e; } }
});
hijo.stderr.on('data', (trozo) => {
  ultimaEscritura = Date.now();
  process.stderr.write(trozo);
});

let parado = false;
const vigia = setInterval(() => {
  const callado = Date.now() - ultimaEscritura;
  if (callado < TOPE_MS || parado) return;
  parado = true;
  const ultimo = (cola.match(/[^\n]*\S[^\n]*\n?$/) || [''])[0].trim().slice(0, 200);
  process.stderr.write(
    `\n🔴 TANDA SIN VEREDICTO (SCRUM-858): ${Math.round(callado / 1000)} s sin escribir nada `
    + `(tope ${TOPE_MIN} min, TANDA_SILENCIO_MAX_MIN).\n   Lo último que llegó: «${ultimo || '(nada)'}»\n`
    + '   La salida se retiene por orden de fichero: el que no ha terminado es el SIGUIENTE a ése.\n'
    + '   Esto NO es un verde: se para el árbol propio y se sale con 3.\n',
  );
  // SCRUM-1811: lo que se va a matar, ANTES de matarlo (pid, padre, RSS, línea de órdenes). Sólo lee.
  process.stderr.write(redactarArbol(listarArbol(hijo.pid, { spawnSync, plataforma: process.platform }), hijo.pid));
  pararArbol();
  process.exit(3);
}, Math.min(15_000, Math.max(500, TOPE_MS / 6)));

for (const senal of ['SIGINT', 'SIGTERM']) {
  process.on(senal, () => { try { posix ? process.kill(-hijo.pid, senal) : hijo.kill(senal); } catch { /* ya no está */ } });
}

hijo.on('error', (e) => {
  clearInterval(vigia);
  process.stderr.write(`\n🔴 TANDA SIN VEREDICTO (SCRUM-858): no se pudo lanzar «${orden}»: ${e.message}\n`);
  process.exit(2);
});

hijo.on('close', (codigo, senal) => {
  clearInterval(vigia);
  if (parado) return;
  decirLasHuellas(codigo);
  if (codigo === 0 && !conResumen) {
    process.stderr.write(
      '\n🔴 TANDA SIN RESUMEN (SCRUM-858): la tanda ha salido con 0, pero por la salida estándar no ha '
      + 'pasado ninguna línea de recuento (`ℹ tests N` / `# tests N`). Un cero sin recuento no es un '
      + 'veredicto. Se sale con 4.\n',
    );
    process.exitCode = 4;
    return;
  }
  // Un hijo muerto por señal no tiene código: eso tampoco es un verde.
  process.exitCode = codigo ?? 1;
  if (codigo === null) process.stderr.write(`\n🔴 la tanda terminó por la señal ${senal}.\n`);
});

/**
 * SCRUM-1331 / SCRUM-1332 · el aviso final: qué rojos de esta tanda NO son un caso que falle.
 * Va a la salida de error, DESPUÉS de todo lo de la tanda, y no devuelve nada a propósito: el
 * código de salida se decide en `close`, sin mirar esto.
 */
function decirLasHuellas(codigo) {
  try {
    if (lectorRoto) throw lectorRoto;
    const aviso = redactar(huellas.fin(), codigo);
    if (aviso) process.stderr.write(aviso);
  } catch (e) {
    process.stderr.write(`\nℹ️ el lector de huellas de la tanda (SCRUM-1331) ha fallado y NO ha dicho nada: ${e?.message}\n`);
  }
}

/** Para SOLO el árbol del hijo. Nunca `node` a secas: hay otras sesiones en la máquina. */
function pararArbol() {
  try {
    if (posix) process.kill(-hijo.pid, 'SIGKILL');
    else spawnSync('taskkill', ['/PID', String(hijo.pid), '/T', '/F'], { stdio: 'ignore' });
  } catch { /* si ya no está, no hay nada que parar; el 3 sigue siendo la salida */ }
}
