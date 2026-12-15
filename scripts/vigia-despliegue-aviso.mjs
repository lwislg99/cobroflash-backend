// scripts/vigia-despliegue-aviso.mjs — SCRUM-1123 (seguimiento)
//
// LA DECISIÓN DE «AVISAR DE VERDAD» DEL VIGÍA DEL DESPLIEGUE, SACADA DEL YAML.
//
// `.github/workflows/vigia-despliegue.yml` (SCRUM-1123) abre o comenta un Issue de GitHub cuando
// el vigía canta. Esa lógica —componer el cuerpo, y decidir si ya hay un Issue con la marca o hay
// que abrir uno— vivía entera en bash+jq dentro del YAML: intocable por un test, exactamente el
// mismo punto ciego que ya tiene resuelto `scripts/puerta-avisador-rojo.mjs` para el otro avisador
// de esta casa (SCRUM-834/853). Este fichero es la MISMA idea aplicada aquí: se saca la DECISIÓN
// (JSON en, JSON fuera, cero red) a un módulo puro y testeable; el `gh api`/`gh issue` que de
// verdad habla con GitHub se queda en el YAML, fino, llamando a esto para saber QUÉ hacer.
//
// ⚠️ LO QUE ESTO NO VERIFICA, y se dice sin rodeos (encargo del orquestador, 26-sep-2026): que
// `api.github.com` acepte de verdad estas llamadas. Eso es EXACTAMENTE lo mismo que ya acepta
// `avisador-rojo.yml` para su propio `gh pr comment` — ningún test de esta casa levanta un
// servidor falso para hablar con la API de GitHub vía `gh`, porque `gh` no tiene un endpoint
// configurable para eso sin asumir un host de GitHub Enterprise (`GH_HOST`), que cambiaría la
// forma de la URL y no probaría el camino real. Lo que SÍ se prueba aquí, contra dobles, es la
// FORMA de la decisión: qué Issue elige, qué cuerpo compone y qué falla cerrado.

/**
 * Lo que va DELANTE del aviso cuando la ejecución es un SIMULACRO (SCRUM-1542): producción no
 * está congelada, se ha fabricado una a propósito para comprobar que este canal suena. Va lo
 * primero porque es lo primero que tiene que leer quien reciba el correo.
 */
export const AVISO_DE_SIMULACRO = '🧪 **SIMULACRO — PRODUCCIÓN NO ESTÁ CONGELADA.** Esta ejecución '
  + 'fabricó a propósito una producción parada para comprobar que este aviso suena de verdad '
  + '(SCRUM-1542). Lo de abajo es el aviso tal cual saldría; la lectura que cita NO es de '
  + '`yaqu.app`. No hay que hacer nada.\n\n';

/** El título del Issue. El del simulacro lo dice delante: es lo que se lee en el asunto del correo. */
export const TITULO_DEL_AVISO = '🔴 Producción congelada — el vigía del despliegue está en rojo';
export const TITULO_DEL_SIMULACRO = '🧪 SIMULACRO (no es real) · ' + TITULO_DEL_AVISO;

// ═════════════════════════════════════════════════════════════════════════════════════════════
// 🔴 SCRUM-1123f · ¿QUÉ AVERÍA ES? DOS DAN EL MISMO SÍNTOMA, Y SE MIRAN EN SITIOS DISTINTOS
//
// Del 21-oct 12:41Z al 22-oct 12:35Z entraron 55 commits en `main` y Railway NO VIO NINGUNO: cero
// despliegues y cero estados de Railway en los tres servicios (medido por S0, SCRUM-1123e). El
// vigía cantó 8 veces, con razón, y su aviso decía «primer sitio donde mirar: los logs de
// arranque… falta un `ALTER`», que es la causa del 24/25-sep. Con un commit que Railway no ha
// visto no hay logs de arranque que mirar: el aviso acertaba el síntoma y mandaba al sitio
// equivocado.
//
//   · TIPO A · Railway no ve el commit → en GitHub, el commit no tiene NI UN estado de Railway.
//     Tres veces: 4-5 de junio (33 commits), 29-sep (8) y 21-22 de octubre (55).
//   · TIPO B · Railway lo ve y el despliegue falla → estado `failure` del servicio de producción.
//     El 24/25-sep (SCRUM-1122) y dos el 23-oct que se curaron con el merge siguiente.
//
// Los estados los lee el paso de aviso del YAML (`GET /repos/:r/commits/:sha/status`, con el
// `GITHUB_TOKEN` que ya tiene) y los trae aquí; esto sólo DECIDE, sin red.
//
// 🔴 MANDA EL SERVICIO DE PRODUCCIÓN, NO EL ESTADO COMBINADO DEL COMMIT. `guard-acreditacion` sale
// en `failure` en commits que están en producción y sirviendo (`655f1252e`, 23-oct 13:25Z): con el
// combinado, un despliegue sano saldría «tipo B».
//
// 🔴 «NO PUDE LEER» NO ES «CERO ESTADOS». Si la API no contestó para un commit, no se sabe qué
// avería es; decir «Railway no lo ha visto» sería convertir un fallo de lectura en un diagnóstico,
// que es la avería de la casa. Entonces el aviso dice que no lo sabe y nombra las dos.
// ═════════════════════════════════════════════════════════════════════════════════════════════

/** Los servicios del proyecto de Railway, tal como salen en el `context` del estado («<proyecto> - <servicio>»). Medido el 23-oct-2026. */
export const SERVICIOS_DE_RAILWAY = Object.freeze(['cobroflash-backend', 'yaqu-staging', 'guard-acreditacion']);
/** El que sirve `yaqu.app` (su estado de éxito dice «Success - yaqu.app»). */
export const SERVICIO_DE_PRODUCCION = 'cobroflash-backend';

export const TIPO_A = 'railway-no-lo-vio';
export const TIPO_B = 'fallo-el-despliegue';
export const EN_CURSO = 'desplegando';
export const NO_SE_SABE = 'no-se-sabe';

const corto = (sha) => String(sha || '?').slice(0, 9);

/** El servicio de Railway de un estado, o `null` si el estado no es de Railway. */
export function servicioDeRailway(context) {
  const m = / - ([\w.-]+)$/.exec(String(context || ''));
  return m && SERVICIOS_DE_RAILWAY.includes(m[1]) ? m[1] : null;
}

/**
 * Qué avería es, a partir de los estados de los commits de `main` que producción no tiene.
 *
 * @param {{sha:string, leido:boolean, estados?:{context:string,state:string,description?:string}[]}[]} commits
 *        del más nuevo al más viejo (el orden de `git rev-list`)
 * @returns {{tipo:string, sha?:string, descripcion?:string, motivo?:string, filas:object[]}}
 */
export function tipoDeAveria(commits) {
  const filas = [];
  if (!Array.isArray(commits) || commits.length === 0) {
    return { tipo: NO_SE_SABE, motivo: 'no llegó ningún commit sin desplegar que mirar', filas };
  }
  for (const c of commits) {
    if (!c || c.leido !== true || !Array.isArray(c.estados)) {
      return {
        tipo: NO_SE_SABE,
        motivo: `no se pudieron leer los estados de \`${corto(c && c.sha)}\` en GitHub («no pude leer» no es «cero estados»)`,
        filas,
      };
    }
    const deRailway = c.estados.filter((e) => e && servicioDeRailway(e.context));
    const prod = deRailway.find((e) => servicioDeRailway(e.context) === SERVICIO_DE_PRODUCCION);
    filas.push({
      sha: c.sha, railway: deRailway.length,
      produccion: prod ? prod.state : null, descripcion: prod ? (prod.description || '') : '',
    });
  }
  const fallo = filas.find((f) => f.produccion === 'failure' || f.produccion === 'error');
  if (fallo) return { tipo: TIPO_B, sha: fallo.sha, descripcion: fallo.descripcion, filas };
  if (filas.every((f) => f.railway === 0)) return { tipo: TIPO_A, filas };
  const enCurso = filas.find((f) => f.produccion === 'pending');
  if (enCurso) return { tipo: EN_CURSO, sha: enCurso.sha, filas };
  return {
    tipo: NO_SE_SABE,
    motivo: 'Railway sí ha visto estos commits y no dice que `' + SERVICIO_DE_PRODUCCION
      + '` fallara; si dice `success`, es producción la que no sirve lo desplegado (mirar `/version` y el dominio)',
    filas,
  };
}

/** El párrafo de «dónde mirar», según la avería. Sin diagnóstico, el de no saberlo. */
export function dondeMirar(diagnostico) {
  const d = diagnostico || { tipo: NO_SE_SABE, motivo: 'el paso de aviso no trajo los estados de Railway', filas: [] };
  const filas = d.filas || [];
  const tabla = filas.length
    ? '\n\n| commit | estados de Railway | `' + SERVICIO_DE_PRODUCCION + '` |\n|---|---|---|\n'
      + filas.map((f) => `| \`${corto(f.sha)}\` | ${f.railway} | ${f.produccion || '—'} |`).join('\n')
    : '';
  if (d.tipo === TIPO_A) {
    return '🔴 **Railway NO HA VISTO ' + (filas.length === 1 ? 'este commit' : `estos ${filas.length} commits`)
      + '** de `main`: ni un estado de Railway en ninguno. No hay logs de arranque que mirar: el '
      + 'despliegue ni ha empezado. **Primer sitio donde mirar: la conexión del servicio con GitHub en '
      + 'Railway** (el servicio → *Settings* → *Source*, y su registro de actividad). Es la avería de '
      + 'tipo A, y ha pasado tres veces: 4-5 de junio, 29-sep y 21-22 de octubre (SCRUM-1123e).' + tabla;
  }
  if (d.tipo === TIPO_B) {
    return `🔴 **Railway vio \`${corto(d.sha)}\` y el despliegue FALLÓ** (\`${SERVICIO_DE_PRODUCCION}\`: `
      + `«${d.descripcion || 'failure'}»). Primer sitio donde mirar: los logs de arranque de ese `
      + 'despliegue en Railway. Si dicen `[schema] DERIVA`, falta un `ALTER` en producción — mirar '
      + '`docs/sql/` en `main` por SQL pendiente. Es la avería de tipo B (24/25-sep, SCRUM-1122).' + tabla;
  }
  if (d.tipo === EN_CURSO) {
    return `Railway tiene un despliegue EN CURSO de \`${corto(d.sha)}\`. Si en la próxima lectura `
      + 'sigue igual, mirar ese despliegue en Railway.' + tabla;
  }
  return `⚠️ **No he podido saber qué avería es:** ${d.motivo || 'sin motivo'}. Hay dos que dan este `
    + 'mismo síntoma y se miran en sitios distintos: **A** · Railway no ha visto el commit (ni un '
    + 'estado de Railway en GitHub) → la conexión del servicio con GitHub en Railway; **B** · lo vio y '
    + `falló (estado \`failure\` de \`${SERVICIO_DE_PRODUCCION}\`) → los logs de arranque y el \`ALTER\` `
    + 'que falte.' + tabla;
}

/** La mención: sólo un `@usuario` de GitHub bien formado. Cualquier otra cosa es «sin mención». */
export function mencionValida(m) {
  const s = String(m || '').trim();
  return /^@[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/.test(s) ? s : null;
}

/**
 * El cuerpo del aviso.
 * @param {{renglon:string, runUrl:string, marca:string, simulacro?:boolean, diagnostico?:object, mencion?:string}} e
 */
export function componerCuerpo({ renglon, runUrl, marca, simulacro = false, diagnostico, mencion }) {
  const r = renglon || '(sin constancia: no se pudo leer .vigia/constancias.log)';
  // SCRUM-1123f · un aviso que no nombra a nadie no le llega a nadie: el #2455 acumuló 9
  // comentarios del bot con 0 menciones. Va lo primero, para que salga en la notificación.
  const quien = mencionValida(mencion);
  return (simulacro ? AVISO_DE_SIMULACRO : '')
    + (quien ? `${quien} · este aviso es para ti: producción no se está actualizando.\n\n`
      : '⚠️ Este aviso no menciona a nadie (no llegó una mención válida): sólo lo verá quien abra el Issue.\n\n')
    + 'El vigía del despliegue (`vigia-despliegue.yml`) ha cantado: producción no está al día '
    + 'con `main` y no se está cerrando solo.\n\n'
    + dondeMirar(diagnostico) + '\n\n'
    // SCRUM-1542 · aquí decía «tardó 8 días en verse». Eran las «193 h» del log de entonces, y
    // esa cifra era la fecha de escritura de un commit viejo, no el tiempo parado: medido, fueron
    // 24,5 h sin un despliegue bueno (24-sep 16:12Z → 25-sep 16:40Z). El motivo no cambia.
    + 'El 24/25-sep-2026 producción pasó 24,5 h sin un despliegue bueno (SCRUM-1122) y no se '
    + 'enteró nadie, porque el único aviso era el job en rojo y nadie miraba Actions.\n\n'
    + `\`\`\`\n${r}\n\`\`\`\n\n`
    + `Ejecución: ${runUrl}\n\n${marca}\n`;
}

/**
 * ¿Ya hay un Issue ABIERTO con la marca? Mismo criterio que el `jq contains()` que reemplaza:
 * substring EXACTO de la marca dentro del cuerpo, nunca una búsqueda tokenizada (`gh issue list
 * --search` no garantiza casar un literal con `<!-- … -->`, y es justo por lo que el YAML ya lo
 * evitaba). Un Issue sin `body` (puede venir `null`) no casa nunca — no es un error, es que no
 * lleva la marca.
 *
 * @param {object[]} issues  la respuesta de `GET /repos/:repo/issues?state=open` tal cual
 * @param {string} marca
 * @returns {number|null} el número del Issue MÁS ANTIGUO con la marca, o `null` si no hay ninguno
 */
export function elegirIssueExistente(issues, marca) {
  if (!Array.isArray(issues) || !marca) return null;
  for (const it of issues) {
    if (!it || typeof it !== 'object') continue;
    if (it.pull_request) continue; // la API de Issues incluye los PR: no son Issues de aviso
    if (typeof it.number !== 'number') continue;
    if (String(it.body || '').includes(marca)) return it.number;
  }
  return null;
}

/**
 * La decisión completa: qué hacer, con qué cuerpo, y sobre qué Issue si toca comentar.
 * FALLA CERRADO: sin `marca` no hay forma de deduplicar, así que no se decide nada (igual que el
 * resto de guards de esta casa tratan «no sé» y «no hay» como respuestas opuestas).
 *
 * 🔴 SCRUM-1542 · EL SIMULACRO PASA POR AQUÍ MISMO. No tiene una decisión aparte: misma marca,
 * misma dedupe, mismo cuerpo con un párrafo delante y otro título. Un simulacro con su propio
 * camino comprobaría su propio camino, no el del aviso.
 *
 * SCRUM-1123f · `diagnostico` (de `tipoDeAveria`) y `mencion` van al cuerpo; el `tipo` sale
 * también suelto, para que el YAML lo deje en el resumen del job sin parsear prosa.
 *
 * @param {{issues:object[], marca:string, renglon:string, runUrl:string, simulacro?:boolean, diagnostico?:object, mencion?:string}} e
 * @returns {{accion:'crear'|'comentar', numero?:number, cuerpo:string, titulo:string, tipo:string}|{accion:'no-se-sabe', motivo:string}}
 */
export function decidirAviso({ issues, marca, renglon, runUrl, simulacro = false, diagnostico, mencion } = {}) {
  if (!marca) return { accion: 'no-se-sabe', motivo: 'sin marca no se puede deduplicar: no se decide nada' };
  const cuerpo = componerCuerpo({ renglon, runUrl, marca, simulacro, diagnostico, mencion });
  const titulo = simulacro ? TITULO_DEL_SIMULACRO : TITULO_DEL_AVISO;
  const tipo = (diagnostico && diagnostico.tipo) || NO_SE_SABE;
  const existente = elegirIssueExistente(issues, marca);
  return existente !== null
    ? { accion: 'comentar', numero: existente, cuerpo, titulo, tipo }
    : { accion: 'crear', cuerpo, titulo, tipo };
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// 🔴 SCRUM-1605 · EL AVISO SE CIERRA SOLO CUANDO PRODUCCIÓN VUELVE A ESTAR AL DÍA
//
// Hasta aquí el vigía abría y comentaba, pero no cerraba NUNCA: el #2455 se abrió el 14-oct, la
// congelación de verdad del 21-23 oct comentó en él, y desde el 23-oct 22:42Z el vigía salió verde
// 17 pasadas seguidas con el Issue abierto (medido el 27-oct). Un rojo que no se apaga deja de
// avisar, y la siguiente congelación habría comentado en un Issue que ya nadie miraba.
//
// Se cierra SÓLO con una lectura `al-dia` del propio vigía (no con «retrasado pero desplegando»,
// cuyo renglón dice `atrasado` aunque la salida sea 0), y nunca en un simulacro (su producción es
// fabricada). Cerrado el Issue, la siguiente congelación abre uno NUEVO con su fecha en el cuerpo.
// ═════════════════════════════════════════════════════════════════════════════════════════════

/** Lo que el vigía escribe como veredicto cuando producción está al día (`AL_DIA` de `_vigilante-de-despliegue.mjs`). */
export const VEREDICTO_AL_DIA = 'al-dia';

/** `vigía · <cuando> · <veredicto> · prod=… · main=… · …` → `{ cuando, veredicto }`, o `null` si no es un renglón. */
export function leerRenglon(renglon) {
  const p = String(renglon || '').trim().split(' · ');
  if (p[0] !== 'vigía' || p.length < 3) return null;
  return { cuando: p[1], veredicto: p[2] };
}

/**
 * Desde cuándo lleva el vigía leyendo `al-dia` sin interrupción, contando desde el final del historial.
 * `completo` dice si se vio la lectura anterior que NO era `al-dia`: sin ella, «desde» es sólo «al menos desde».
 */
export function desdeCuandoSana(historial) {
  const lecturas = String(historial || '').split('\n').map(leerRenglon).filter(Boolean);
  let desde = null;
  let n = 0;
  for (let i = lecturas.length - 1; i >= 0; i--) {
    if (lecturas[i].veredicto !== VEREDICTO_AL_DIA) return { desde, lecturas: n, completo: true, antes: lecturas[i] };
    desde = lecturas[i].cuando;
    n++;
  }
  return { desde, lecturas: n, completo: false, antes: null };
}

/**
 * ¿Se cierra el aviso abierto? FALLA CERRADO: sin marca, sin lista de Issues o sin renglón legible no se decide nada.
 *
 * @param {{issues:object[], marca:string, renglon:string, historial?:string, runUrl?:string, simulacro?:boolean}} e
 * @returns {{accion:'cerrar', numero:number, comentario:string}|{accion:'nada', motivo:string}|{accion:'no-se-sabe', motivo:string}}
 */
export function decidirCierre({ issues, marca, renglon, historial, runUrl, simulacro = false } = {}) {
  if (simulacro) return { accion: 'nada', motivo: 'un simulacro lee una producción fabricada: no cierra avisos de verdad' };
  if (!marca) return { accion: 'no-se-sabe', motivo: 'sin marca no se sabe qué Issue es el aviso: no se cierra nada' };
  if (!Array.isArray(issues)) return { accion: 'no-se-sabe', motivo: 'no llegó la lista de Issues abiertos' };
  const r = leerRenglon(renglon);
  if (!r) return { accion: 'no-se-sabe', motivo: 'sin renglón legible del vigía (.vigia/constancias.log): no se sabe si está al día' };
  if (r.veredicto !== VEREDICTO_AL_DIA) return { accion: 'nada', motivo: `la lectura es \`${r.veredicto}\`, no \`${VEREDICTO_AL_DIA}\`: no se cierra nada` };
  const numero = elegirIssueExistente(issues, marca);
  if (numero === null) return { accion: 'nada', motivo: 'producción al día y ningún aviso abierto' };
  const s = desdeCuandoSana(historial || renglon);
  const plural = s.lecturas === 1 ? 'lectura seguida' : 'lecturas seguidas';
  const desde = s.desde
    ? `${s.completo ? 'desde' : 'al menos desde'} **${s.desde}** (${s.lecturas} ${plural} al día`
      + (s.completo ? `; la anterior, ${s.antes.cuando}, decía \`${s.antes.veredicto}\`)` : '; el historial del vigía no llega más atrás)')
    : 'desde esta lectura';
  return {
    accion: 'cerrar',
    numero,
    comentario: `✅ **Producción vuelve a estar al día** ${desde}. Este aviso se cierra solo (SCRUM-1605).\n\n`
      + 'Si producción se vuelve a congelar, el vigía abrirá un Issue NUEVO con la fecha de esa congelación: '
      + 'no comentará en éste.\n\n'
      + `\`\`\`\n${String(renglon).trim()}\n\`\`\`\n\n`
      + (runUrl ? `Ejecución: ${runUrl}\n` : ''),
  };
}

/**
 * `VIGIA_ESTADOS_JSON` → diagnóstico. Vacío o ilegible NO tumba el aviso: el aviso tiene que salir
 * igual, diciendo que no sabe qué avería es. Callar el aviso porque no se pudo diagnosticar sería
 * peor que avisar sin diagnóstico.
 */
export function diagnosticoDelEntorno(texto) {
  if (!texto) return tipoDeAveria(null);
  let commits;
  try { commits = JSON.parse(texto); } catch {
    return { tipo: NO_SE_SABE, motivo: 'los estados de Railway llegaron ilegibles (no son JSON)', filas: [] };
  }
  return tipoDeAveria(commits);
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// 🔴 SCRUM-2058 · REINTENTAR LA API ANTES DE DAR EL ROJO (y seguir fallando cerrado si no contesta)
//
// El 14-dic el paso «Cerrar el aviso (SCRUM-1605)» cayó en rojo con producción sana: la API de Issues
// no contestó UNA vez, y al relanzarlo salió todo verde. Fallar cerrado es lo correcto; gastar un aviso
// en un tropiezo de la red, no. Aquí se reintenta, con espera creciente, y si se agotan los intentos el
// resultado sigue siendo `ok: false`: el que llama da rojo igual que antes. Reintentar NO es relajar.
// ═════════════════════════════════════════════════════════════════════════════════════════════

/** Intentos por defecto contra la API (SCRUM-2058): el tropiezo del 14-dic se curó al primer reintento. */
export const INTENTOS_DE_LA_API = 3;
/** Espera base entre intentos; el intento i espera i × esto (10 s y 20 s): ~30 s como mucho. */
export const ESPERA_ENTRE_INTENTOS_MS = 10_000;

/**
 * Corre `intento(i)` hasta que no lance, como mucho `intentos` veces.
 * Sin intentos válidos (0, negativo, NaN) no se intenta nada y sale `ok: false`: «no lo intenté» no es «salió bien».
 * @returns {Promise<{ok:true, valor:any, intentos:number, errores:string[]}|{ok:false, intentos:number, errores:string[]}>}
 */
export async function conReintentos(intento, { intentos = INTENTOS_DE_LA_API, esperaMs = ESPERA_ENTRE_INTENTOS_MS,
  dormir = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  const n = Number.isInteger(intentos) && intentos > 0 ? intentos : 0;
  const errores = [];
  if (n === 0) return { ok: false, intentos: 0, errores: [`ningún intento: «${intentos}» no es un número de intentos`] };
  for (let i = 1; i <= n; i++) {
    try {
      return { ok: true, valor: await intento(i), intentos: i, errores };
    } catch (e) {
      errores.push(`intento ${i}/${n}: ${String((e && e.message) || e).split('\n')[0]}`);
      if (i < n) await dormir(esperaMs * i);
    }
  }
  return { ok: false, intentos: n, errores };
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// 🔴 SCRUM-2058 · EL VIGÍA DEL VIGÍA: ¿cuánto lleva `vigia-despliegue.yml` sin mirar producción?
//
// El vigía del despliegue es un cron «cada 2 h», y su propio fichero declara el hueco: GitHub no garantiza
// que `schedule` llegue. MEDIDO el 15-dic-2026 (API de Actions, 99 ejecuciones por cron del 7-nov al
// 14-dic): hueco mediano 8,2 h, p90 14,4 h, máximo 24,7 h. El 14-dic calló 13,7 h, y el 15-dic a las
// 11:34Z llevaba 19 h. Si el vigía calla, una producción congelada tampoco avisa.
//
// Lo vigila `.github/workflows/vigia-del-vigia.yml`, que corre al acabar cada CI de `main` (otro
// disparador, no el cron) y por un cron propio de reserva. Lo que DECIDE está aquí, puro y probado:
//   · al día      → el vigía miró hace ≤ 8 h. Cierra el aviso si lo había.
//   · relanzar    → calla y nadie lo ha relanzado en este hueco: se lanza vigia-despliegue.yml UNA vez.
//   · esperando   → ya relanzado (o hay una ejecución en marcha) hace ≤ 45 min: se espera, sin avisar.
//   · callado     → sigue callado tras relanzarlo, o el relanzamiento falló, o ya hay aviso abierto. Issue + rojo.
//   · no-pude-mirar → no llegaron las ejecuciones o los Issues. Issue (si se puede) + rojo. NUNCA verde.
// Condiciones del orquestador (SCRUM-2058, 15-dic): un relanzamiento por hueco, sólo ese workflow, y
// Issue + rojo si no pudo mirar, si el relanzamiento falla o si tras él no aparece una ejecución nueva.
// ═════════════════════════════════════════════════════════════════════════════════════════════

/** El ÚNICO workflow que el vigía del vigía mira y puede relanzar. Literal, sin patrón (condición 1 del orquestador). */
export const WORKFLOW_DEL_VIGIA = 'vigia-despliegue.yml';
/** Margen: el que el propio vigía da por bueno (cron de 2 h + margen de 6 h → aviso entre 6 y 8 h). */
export const MARGEN_DE_SILENCIO_H = 8;
/**
 * Plazo para ver terminada la ejecución relanzada. Medido el 15-dic sobre 100 ejecuciones del vigía: duración
 * mediana 20 s, máxima 2.367 s (39,5 min); cola máxima entre crear y arrancar, 55 s. 45 min cubre el peor caso
 * visto, y es menos de una décima parte del margen de 8 h.
 */
export const PLAZO_DEL_RELANZAMIENTO_MIN = 45;
export const MARCA_DE_SILENCIO = '<!-- vigia-del-vigia:silencio -->';
export const TITULO_DEL_SILENCIO = '🔴 El vigía del despliegue lleva demasiado sin correr';
/** Prefijo del run-name de un simulacro del vigía (el mismo que aparta `latido.mjs`; un test ata las dos puntas). */
export const PREFIJO_DE_SIMULACRO = 'SIMULACRO del aviso del vigía';

const CONCLUSIONES_QUE_MIRARON = new Set(['success', 'failure']);
const SILENCIO = Object.freeze({ AL_DIA: 'al-dia', RELANZAR: 'relanzar', ESPERANDO: 'esperando', CALLADO: 'callado', NO_PUDE: 'no-pude-mirar', RELANZADO: 'relanzado' });
export const VEREDICTOS_DEL_SILENCIO = SILENCIO;

const horaDe = (run) => Date.parse((run && (run.run_started_at || run.created_at)) || '');
const creadaEn = (run) => Date.parse((run && run.created_at) || '');
const esSimulacro = (run) => String((run && run.display_title) || '').startsWith(PREFIJO_DE_SIMULACRO);
const iso = (ms) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
const horas = (ms) => Math.round((ms / 3.6e6) * 10) / 10;

/** ¿Esta ejecución MIRÓ producción? Terminada, en verde o en rojo (el rojo también es el vigía hablando), y no un simulacro. */
export function ejecucionQueMiro(run) {
  return !!run && run.status === 'completed' && CONCLUSIONES_QUE_MIRARON.has(run.conclusion) && !esSimulacro(run);
}

/** La lista de ejecuciones, venga como `{workflow_runs:[…]}` (la API) o como array. Cualquier otra cosa → null. */
export function listaDeEjecuciones(runs) {
  if (Array.isArray(runs)) return runs;
  if (runs && typeof runs === 'object' && Array.isArray(runs.workflow_runs)) return runs.workflow_runs;
  return null;
}

/**
 * EL JUICIO. Puro: sin red y sin reloj (la hora entra como `ahora`).
 * @param {{runs:any, issues:any, ahora:number, margenH?:number, plazoMin?:number}} e
 * @returns {{veredicto:string, motivo:string, leidas:number, miraron:number, ultima:null|{hora:string,url:string}, edadH:number|null, aviso:number|null}}
 */
export function juzgarSilencio({ runs, issues, ahora, margenH = MARGEN_DE_SILENCIO_H, plazoMin = PLAZO_DEL_RELANZAMIENTO_MIN } = {}) {
  const lista = listaDeEjecuciones(runs);
  const base = { leidas: lista ? lista.length : 0, miraron: 0, ultima: null, edadH: null, aviso: null };
  const ciego = (motivo) => ({ veredicto: SILENCIO.NO_PUDE, motivo, ...base });
  if (!Number.isFinite(ahora)) return ciego('sin hora de ahora no se puede medir un silencio');
  if (!lista) return ciego(`no llegaron las ejecuciones de ${WORKFLOW_DEL_VIGIA} (la API no contestó o no es JSON)`);
  if (!Array.isArray(issues)) return ciego('no llegó la lista de Issues abiertos: no sé si ya hay un aviso, así que no relanzo');
  if (lista.length === 0) return ciego(`la API no devolvió ninguna ejecución de ${WORKFLOW_DEL_VIGIA}`);
  const miraron = lista.filter(ejecucionQueMiro);
  base.miraron = miraron.length;
  base.aviso = elegirIssueExistente(issues, MARCA_DE_SILENCIO);
  if (miraron.some((r) => !Number.isFinite(horaDe(r)))) return ciego('una ejecución que miró no trae hora legible');
  const ultima = miraron.reduce((a, r) => (a && horaDe(a) >= horaDe(r) ? a : r), null);
  const tUltima = ultima ? horaDe(ultima) : -Infinity;
  if (ultima) {
    if (tUltima > ahora + 10 * 60e3) return ciego(`la última ejecución (${iso(tUltima)}) es del futuro: el reloj no cuadra`);
    base.ultima = { hora: iso(tUltima), url: String(ultima.html_url || '') };
    base.edadH = horas(ahora - tUltima);
    if (ahora - tUltima <= margenH * 3.6e6) {
      return { veredicto: SILENCIO.AL_DIA, motivo: `miró hace ${base.edadH} h (margen ${margenH} h)`, ...base };
    }
  }
  const callado = ultima ? `lleva ${base.edadH} h sin mirar producción (margen ${margenH} h)`
    : `ninguna de las ${lista.length} ejecuciones leídas miró producción`;
  if (base.aviso !== null) {
    return { veredicto: SILENCIO.CALLADO, motivo: `${callado}; el aviso #${base.aviso} sigue abierto, así que no se relanza otra vez en este hueco`, ...base };
  }
  // Después de la última que miró: ¿alguien lo relanzó ya (a mano o este vigía)? ¿hay alguna en marcha?
  const despues = lista.filter((r) => !esSimulacro(r) && Number.isFinite(creadaEn(r)) && creadaEn(r) > tUltima)
    .sort((a, b) => creadaEn(b) - creadaEn(a));
  const relanzada = despues.find((r) => r.event === 'workflow_dispatch');
  const plazo = plazoMin * 60e3;
  if (relanzada) {
    const hace = Math.round((ahora - creadaEn(relanzada)) / 60e3);
    if (relanzada.status === 'completed') {
      return { veredicto: SILENCIO.CALLADO, motivo: `${callado}; se relanzó a las ${iso(creadaEn(relanzada))} y terminó en «${relanzada.conclusion}» sin mirar`, ...base };
    }
    if (ahora - creadaEn(relanzada) <= plazo) {
      return { veredicto: SILENCIO.ESPERANDO, motivo: `${callado}; relanzado hace ${hace} min (plazo ${plazoMin} min)`, ...base };
    }
    return { veredicto: SILENCIO.CALLADO, motivo: `${callado}; relanzado hace ${hace} min y sin terminar (plazo ${plazoMin} min)`, ...base };
  }
  const enMarcha = despues.find((r) => r.status !== 'completed' && ahora - creadaEn(r) <= plazo);
  if (enMarcha) {
    return { veredicto: SILENCIO.ESPERANDO, motivo: `${callado}; hay una ejecución en marcha desde ${iso(creadaEn(enMarcha))}`, ...base };
  }
  return { veredicto: SILENCIO.RELANZAR, motivo: `${callado}; nadie lo ha relanzado en este hueco`, ...base };
}

/** ¿Apareció la ejecución relanzada? Una `workflow_dispatch` creada desde `desde` (con 30 s de holgura de reloj). */
export function relanzamientoConfirmado(runs, desde) {
  const lista = listaDeEjecuciones(runs);
  const t = Date.parse(desde || '');
  if (!lista || !Number.isFinite(t)) return false;
  return lista.some((r) => r && r.event === 'workflow_dispatch' && !esSimulacro(r) && creadaEn(r) >= t - 30e3);
}

/**
 * Qué se hace con el Issue y si el job sale en rojo, con el juicio y lo que pasó al relanzar.
 * @param {{juicio:object|null, relanzamiento?:string, issues:any, runUrl?:string, mencion?:string}} e
 * @returns {{accion:'crear'|'cerrar'|'nada'|'no-se-sabe', rojo:boolean, veredicto:string, resumen:string, numero?:number, titulo?:string, cuerpo?:string, comentario?:string}}
 */
export function decidirAvisoDelSilencio({ juicio, relanzamiento, issues, runUrl, mencion } = {}) {
  let veredicto = juicio && juicio.veredicto;
  let motivo = (juicio && juicio.motivo) || '';
  if (!Object.values(SILENCIO).includes(veredicto) || veredicto === SILENCIO.RELANZADO) {
    veredicto = SILENCIO.NO_PUDE;
    motivo = 'el juicio del vigía del vigía no llegó o no se puede leer';
  } else if (veredicto === SILENCIO.RELANZAR) {
    if (relanzamiento === 'confirmado') {
      veredicto = SILENCIO.RELANZADO;
      motivo = `${motivo} → relanzado, y la ejecución nueva ya consta en GitHub`;
    } else {
      veredicto = SILENCIO.CALLADO;
      motivo = `${motivo} → el relanzamiento de ${WORKFLOW_DEL_VIGIA} FALLÓ («${relanzamiento || 'sin resultado'}»)`;
    }
  }
  const rojo = veredicto === SILENCIO.CALLADO || veredicto === SILENCIO.NO_PUDE;
  const resumen = `${veredicto}: ${motivo}`;
  const fuera = { rojo, veredicto, resumen };
  if (!rojo && veredicto !== SILENCIO.AL_DIA) return { accion: 'nada', ...fuera };
  if (!Array.isArray(issues)) {
    return { accion: 'no-se-sabe', ...fuera, rojo: true, resumen: `${resumen} · y no llegó la lista de Issues: no se pudo ${rojo ? 'avisar' : 'mirar si había aviso que cerrar'}` };
  }
  const numero = elegirIssueExistente(issues, MARCA_DE_SILENCIO);
  const ultima = juicio && juicio.ultima;
  const poblacion = `Ejecuciones de \`${WORKFLOW_DEL_VIGIA}\` leídas: ${(juicio && juicio.leidas) || 0} · que miraron producción: ${(juicio && juicio.miraron) || 0}.`;
  if (veredicto === SILENCIO.AL_DIA) {
    if (numero === null) return { accion: 'nada', ...fuera };
    return {
      accion: 'cerrar', numero, ...fuera,
      comentario: `✅ **El vigía del despliegue vuelve a mirar producción**: ${motivo}. Este aviso se cierra solo (SCRUM-2058).\n\n`
        + (ultima ? `Última ejecución que miró: ${ultima.hora} · ${ultima.url}\n\n` : '') + `${poblacion}\n\n`
        + (runUrl ? `Pasada: ${runUrl}\n` : ''),
    };
  }
  if (numero !== null) return { accion: 'nada', numero, ...fuera, resumen: `${resumen} · el aviso #${numero} ya está abierto` };
  const aQuien = mencionValida(mencion);
  return {
    accion: 'crear', ...fuera, titulo: TITULO_DEL_SILENCIO,
    cuerpo: (aQuien ? `${aQuien} · el vigía del despliegue no está mirando producción.\n\n` : '')
      + `**${veredicto === SILENCIO.NO_PUDE ? 'NO PUDE MIRAR' : 'CALLADO'}** — ${motivo}.\n\n`
      + (ultima ? `- Última ejecución que miró: ${ultima.hora} · ${ultima.url}\n` : '- Ninguna ejecución que mirara, en lo leído.\n')
      + `- ${poblacion}\n\n`
      + `Por qué existe este aviso (SCRUM-2058): el cron «cada 2 h» de \`${WORKFLOW_DEL_VIGIA}\` corre en realidad cada `
      + '8,2 h de mediana (p90 14,4 h, máximo 24,7 h; 99 ejecuciones del 7-nov al 14-dic-2026). Si el vigía calla, '
      + 'una producción congelada tampoco avisa. Este Issue se cierra solo cuando el vigía vuelve a mirar dentro del margen.\n\n'
      + (runUrl ? `Pasada: ${runUrl}\n\n` : '') + `${MARCA_DE_SILENCIO}\n`,
  };
}

// ── CLI ────────────────────────────────────────────────────────────────────────────────────────
// Lee `VIGIA_ISSUES_JSON` / `VIGIA_MARCA` / `VIGIA_RENGLON` / `VIGIA_RUN_URL` del ENTORNO —no de
// stdin— porque el YAML ya tiene esos cuatro valores en variables `env:` del paso; por env en vez
// de por stdin se evita un segundo `node -e` sólo para montar el JSON de entrada. Escribe a stdout
// el JSON de `decidirAviso`, que el paso lee con `jq` para decidir `gh issue create`/`comment`.
// Comparación por RUTA RESUELTA (mismo patrón que `puerta-avisador-rojo.mjs`).
import path from 'node:path';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

/** `--clave valor` de la línea de órdenes. */
function opcion(argv, clave) {
  const i = argv.indexOf(clave);
  return i >= 0 && i + 1 < argv.length ? argv[i + 1] : undefined;
}

/** Un fichero JSON, o `null` si no está o no se puede leer: «no llegó» nunca se convierte en «[]». */
function jsonDeFichero(ruta) {
  if (!ruta) return null;
  try { return JSON.parse(fs.readFileSync(ruta, 'utf8')); } catch { return null; }
}

const esCli = process.argv[1]
  && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;
if (esCli) {
  const modo = process.argv[2];

  // SCRUM-2058 · `… api <argumentos de gh api>`: `gh api` con reintentos. Escribe a stdout la respuesta del
  // intento que contestó; si se agotan, sale 1 con los motivos en stderr (el que llama da su rojo).
  // `VIGIA_GH` (JSON, p. ej. `["node","doble.mjs"]`) sustituye a `gh` SOLO para poder probarlo con un doble;
  // `VIGIA_INTENTOS` y `VIGIA_ESPERA_MS`, lo mismo. El workflow no los pone.
  if (modo === 'api') {
    let gh = ['gh'];
    try { if (process.env.VIGIA_GH) gh = JSON.parse(process.env.VIGIA_GH); } catch { gh = null; }
    if (!Array.isArray(gh) || gh.length === 0) { console.error('VIGIA_GH no es una lista: no se llama a nada'); process.exit(1); }
    const intentos = process.env.VIGIA_INTENTOS !== undefined ? Number(process.env.VIGIA_INTENTOS) : INTENTOS_DE_LA_API;
    const esperaMs = process.env.VIGIA_ESPERA_MS !== undefined ? Number(process.env.VIGIA_ESPERA_MS) : ESPERA_ENTRE_INTENTOS_MS;
    const r = await conReintentos(() => {
      const p = spawnSync(gh[0], [...gh.slice(1), 'api', ...process.argv.slice(3)], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
      if (p.error) throw p.error;
      if (p.status !== 0) throw new Error(`gh api salió ${p.status}: ${String(p.stderr || '').trim() || '(sin mensaje)'}`);
      return p.stdout;
    }, { intentos, esperaMs });
    for (const e of r.errores) console.error(`gh api · ${e}`);
    if (!r.ok) { console.error(`gh api · NO CONTESTÓ tras ${r.intentos} intento(s) (SCRUM-2058)`); process.exit(1); }
    // Se espera a que la respuesta salga entera antes de `exit`: en una tubería, un `exit` seguido puede cortarla.
    await new Promise((listo) => process.stdout.write(r.valor, listo));
    process.exit(0);
  }

  // SCRUM-2058 · `… silencio-juzgar --runs <f> --issues <f> [--ahora ISO]`. Sale 0 (al-dia, esperando,
  // relanzar), 1 (callado) o 2 (no-pude-mirar). El workflow no se fía de la salida: lee `veredicto`.
  if (modo === 'silencio-juzgar') {
    const a = process.argv.slice(3);
    const ahora = opcion(a, '--ahora') ? Date.parse(opcion(a, '--ahora')) : Date.now();
    const j = juzgarSilencio({ runs: jsonDeFichero(opcion(a, '--runs')), issues: jsonDeFichero(opcion(a, '--issues')), ahora });
    console.log(JSON.stringify(j));
    process.exit(j.veredicto === 'callado' ? 1 : j.veredicto === 'no-pude-mirar' ? 2 : 0);
  }

  // SCRUM-2058 · `… relanzamiento-confirmado --runs <f> --desde ISO`: 0 si ya consta la ejecución relanzada.
  if (modo === 'relanzamiento-confirmado') {
    const a = process.argv.slice(3);
    process.exit(relanzamientoConfirmado(jsonDeFichero(opcion(a, '--runs')), opcion(a, '--desde')) ? 0 : 1);
  }

  // SCRUM-2058 · `… silencio-avisar --juicio <f> --issues <f> --relanzamiento <r>`. Sale 1 si no se sabe qué hacer.
  if (modo === 'silencio-avisar') {
    const a = process.argv.slice(3);
    const d = decidirAvisoDelSilencio({
      juicio: jsonDeFichero(opcion(a, '--juicio')), issues: jsonDeFichero(opcion(a, '--issues')),
      relanzamiento: opcion(a, '--relanzamiento'), runUrl: process.env.VIGIA_RUN_URL, mencion: process.env.VIGIA_MENCION,
    });
    console.log(JSON.stringify(d));
    process.exit(d.accion === 'no-se-sabe' ? 1 : 0);
  }

  // SCRUM-1605 · `… vigia-despliegue-aviso.mjs cerrar`: la decisión de cierre, con las mismas variables más
  // `VIGIA_HISTORIAL` (las últimas líneas de `.vigia/constancias.log`). Aquí una lista de Issues que no llegó
  // NO es «[]»: con «[]» saldría «ningún aviso abierto», que es «no pude mirar» con cara de «no hay».
  if (process.argv[2] === 'cerrar') {
    let lista = null;
    try { lista = process.env.VIGIA_ISSUES_JSON ? JSON.parse(process.env.VIGIA_ISSUES_JSON) : null; } catch { lista = null; }
    const c = decidirCierre({
      issues: lista, marca: process.env.VIGIA_MARCA, renglon: process.env.VIGIA_RENGLON,
      historial: process.env.VIGIA_HISTORIAL, runUrl: process.env.VIGIA_RUN_URL,
      simulacro: process.env.VIGIA_SIMULACRO === 'true',
    });
    console.log(JSON.stringify(c));
    process.exit(c.accion === 'no-se-sabe' ? 1 : 0);
  }
  let issues;
  try {
    issues = JSON.parse(process.env.VIGIA_ISSUES_JSON || '[]');
  } catch {
    console.log(JSON.stringify({ accion: 'no-se-sabe', motivo: 'VIGIA_ISSUES_JSON no es JSON legible' }));
    process.exit(1);
  }
  if (!Array.isArray(issues)) {
    console.log(JSON.stringify({ accion: 'no-se-sabe', motivo: 'VIGIA_ISSUES_JSON no es un array' }));
    process.exit(1);
  }
  const r = decidirAviso({
    issues, marca: process.env.VIGIA_MARCA, renglon: process.env.VIGIA_RENGLON, runUrl: process.env.VIGIA_RUN_URL,
    // Sólo el literal `true`, que es lo que da `${{ inputs.simulacro }}`: cualquier otra cosa
    // (vacío en el programado, `false`) es un aviso de verdad.
    simulacro: process.env.VIGIA_SIMULACRO === 'true',
    // SCRUM-1123f · los estados de Railway de los commits sin desplegar, y a quién llamar.
    diagnostico: diagnosticoDelEntorno(process.env.VIGIA_ESTADOS_JSON),
    mencion: process.env.VIGIA_MENCION,
  });
  console.log(JSON.stringify(r));
  process.exit(r.accion === 'no-se-sabe' ? 1 : 0);
}
