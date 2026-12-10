// tests/_censo-aviso-vs-bloqueo.mjs — SCRUM-337
//
// DOS CENSOS DERIVADOS, uno por cada cara de la misma promesa:
//
//   A · LO QUE EL PRODUCTO DICE — los avisos que manda el evaluador diario del ciclo de vida.
//   B · LO QUE EL PRODUCTO HACE al vencer la prueba — dónde está montado `requireActivePlan`.
//
// Viven juntos a propósito: el defecto de SCRUM-337 es que las dos caras divergieron **en
// silencio**, y dos censos en ficheros distintos vuelven a permitirlo.
//
// ⚠️ AST, NUNCA `grep`. Este fichero está lleno de las palabras que vigila —`requireActivePlan`,
// «panel», los nombres de los avisos— porque son las que hay que escribir para explicar qué mide.
// Un guard de texto se cazaría a sí mismo en su propia explicación (SCRUM-176/168/3/193/254).
//
// ⚠️ Y NUNCA UNA LISTA A MANO. Las cuatro rutas gateadas están escritas a mano en al menos un
// sitio más del repo (`tests/_merchant-fixture.mjs`), y una lista a mano no avisa de lo que le
// falta: es exactamente la clase de lista que ha derivado dos de dos veces en este proyecto.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import ts from 'typescript';

export const FICHERO_AVISOS = 'src/modules/messaging/domain/lifecycle.service.ts';
export const EVALUADOR_DIARIO = 'runLifecycleEmails';
export const GATE_DEL_VENCIMIENTO = 'requireActivePlan';

const METODOS_ESCRITURA = ['post', 'put', 'patch', 'delete'];

function ficherosTs(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) ficherosTs(p, out);
    else if (e.name.endsWith('.ts')) out.push(p);
  }
  return out;
}

/**
 * Huella del bloque de un aviso.
 *
 * ⚠️ SE NORMALIZAN LOS ESPACIOS a propósito. Sin esto, un reindentado o un `prettier` pondrían en
 * rojo los cinco avisos a la vez con un mensaje que habla de promesas incumplidas — y un guard que
 * grita cuando no pasa nada se acaba puenteando igual que uno que no grita nunca. Lo que tiene que
 * disparar es que cambie lo que el aviso DICE o CUÁNDO se manda, no cómo está sangrado.
 */
const huella = (s) => crypto.createHash('sha256').update(s.replace(/\s+/g, ' ').trim()).digest('hex').slice(0, 16);

/**
 * ─────────────────────────────────────────────────────────────────────────────────────────
 * 🔴 SCRUM-509 · LA HUELLA ABARCABA MÁS DE LO QUE PROMETE, Y COBRABA PEAJE
 *
 * Era el texto del bloque `if` ENTERO. El bloque incluye la plomería —cómo se captura el resultado
 * del envío, cómo se llama la variable, el `continue`— y esas cosas **no son promesas**. Resultado
 * medido: un renombrado de variable local (`r` → `resultado`), sin tocar ni un asunto, ni un
 * cuerpo, ni un botón, ni una condición, movía la huella y el guard saltaba diciendo
 * «UN AVISO DEL CICLO DE VIDA HA CAMBIADO». Dos días rehaciendo huellas por eso.
 *
 * Este guard es de los buenos y no se afloja: se ESTRECHA AL HECHO que dice vigilar. La huella pasa
 * a ser de las CINCO PIEZAS que forman la promesa, extraídas del AST:
 *
 *   · CUÁNDO   — la condición del `if` (`isTrial && age >= 12 && !alreadySent(m, 'day12')`)
 *   · A QUIÉN  — el destinatario (1.er argumento de `sendEmail`)
 *   · ASUNTO   — el 2.º argumento de `sendEmail`
 *   · CUERPO   — el 1.er argumento de `wrap`
 *   · BOTÓN    — el 2.º argumento de `wrap` (`{ label, url }`)
 *
 * 🔴 Y LO QUE DEJA DE CUBRIR NO SE PIERDE, está MEDIDO: la plomería que sale de aquí —que `markSent`
 * dependa del resultado del envío— la vigila `tests/scrum475-ignoran-el-resultado.test.mjs:499`
 * sobre el fichero REAL y con su propio suelo (≥7 llamadas), y encima con más precisión que esta
 * huella, que solo sabía decir «algo cambió». No hay hueco: hay dos guards, cada uno en lo suyo.
 *
 * ⚠️ Si alguna pieza no aparece, NO se compone una huella a medias: se devuelve el motivo y el
 * guard falla declarándose ciego. Una huella incompleta daría verde sobre un aviso sin mirar.
 *
 * 🔴 NO SE USAN POSICIONES DE ARGUMENTO, y me mordió escribiéndolo: la primera versión daba por
 * hecho `sendEmail(destinatario, asunto, html)` y SCRUM-508 ya le había metido el `merchantId`
 * delante — o sea que la huella se habría quedado **sin el asunto**, la promesa más visible, sin
 * que nada lo dijera. Se toman TODOS los argumentos del envío MENOS el cuerpo (que entra por
 * `wrap`), así que una firma nueva no puede dejar una promesa fuera en silencio.
 */
function piezasDeLaPromesa(bloque, sf) {
  let envio = null;
  let envoltura = null;
  let variableDelCuerpo = null;
  (function rec(n) {
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression)) {
      if (n.expression.text === 'sendEmail' && !envio) envio = n;
      if (n.expression.text === 'wrap' && !envoltura) {
        envoltura = n;
        // `const html = wrap(...)` — el nombre con el que el cuerpo viaja hasta el envío.
        const decl = n.parent;
        if (decl && ts.isVariableDeclaration(decl) && ts.isIdentifier(decl.name)) {
          variableDelCuerpo = decl.name.text;
        }
      }
    }
    ts.forEachChild(n, rec);
  })(bloque);

  // Del envío entra TODO menos el cuerpo: a quién, con qué contexto y con qué asunto se manda son
  // partes de la promesa. Lo que queda fuera de la huella es la PLOMERÍA — cómo se captura el
  // resultado, cómo se llama la variable, el `continue`—, que no promete nada al usuario.
  const argsDelEnvio = envio
    ? envio.arguments
      .filter((a) => !(ts.isIdentifier(a) && a.text === variableDelCuerpo))
      .map((a) => a.getText(sf))
    : null;

  const piezas = {
    cuando: bloque.expression ? bloque.expression.getText(sf) : null,
    envio: argsDelEnvio && argsDelEnvio.length ? argsDelEnvio.join('␟') : null,
    cuerpo: envoltura && envoltura.arguments[0] ? envoltura.arguments[0].getText(sf) : null,
    boton: envoltura && envoltura.arguments[1] ? envoltura.arguments[1].getText(sf) : null,
  };
  const faltan = Object.entries(piezas).filter(([, v]) => v === null).map(([k]) => k);
  return { piezas, faltan };
}

// ─────────────────────────────────────────────────────────────────────────────────────────
// CENSO A · LOS AVISOS DEL EVALUADOR DIARIO
//
// QUÉ ES UN AVISO, derivado y no elegido: cada `markSent(…, 'clave')` que vive DENTRO de
// `runLifecycleEmails`. Los correos de bienvenida y de primer pago quedan fuera **solos**, sin
// lista de exclusión, porque los mandan otras funciones — el límite lo pone la estructura.
//
// LA HUELLA ES DEL BLOQUE `if` ENTERO, y eso incluye la condición (`age >= 12`), el asunto, el
// cuerpo y el botón. Es deliberado: cualquiera de esas cuatro cosas cambia lo que el usuario
// entiende que va a pasarle, y este censo NO interpreta el texto —no puede, es microcopy del
// fundador (regla 30)—, así que la única medida honesta es «cambió / no cambió».
// ─────────────────────────────────────────────────────────────────────────────────────────
export function censarAvisos(codigo) {
  const sf = ts.createSourceFile('lifecycle.service.ts', codigo, ts.ScriptTarget.Latest, true);

  let evaluador = null;
  (function buscar(n) {
    if (!evaluador && ts.isFunctionDeclaration(n) && n.name && n.name.text === EVALUADOR_DIARIO) {
      evaluador = n; return;
    }
    if (!evaluador) ts.forEachChild(n, buscar);
  })(sf);
  if (!evaluador) return { evaluadorEncontrado: false, avisos: [] };

  const linea = (n) => sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;
  const marcas = [];
  (function walk(n) {
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'markSent'
        && n.arguments.length >= 3 && ts.isStringLiteralLike(n.arguments[2])) {
      marcas.push({ clave: n.arguments[2].text, nodo: n });
    }
    ts.forEachChild(n, walk);
  })(evaluador);

  const avisos = marcas.map(({ clave, nodo }) => {
    // El bloque del aviso = el `if` MÁS CERCANO que contiene exactamente UNA plantilla de correo.
    // Si contiene cero o dos, la estructura ha cambiado y el emparejamiento ya no es fiable:
    // se devuelve el motivo y el guard falla. Emparejar «a ojo» sería inventarse el censo.
    let bloque = null, envolturas = 0;
    for (let p = nodo.parent; p && p.getStart(sf) >= evaluador.getStart(sf); p = p.parent) {
      if (!ts.isIfStatement(p)) continue;
      envolturas++;
      const wraps = [];
      (function contar(n) {
        if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'wrap') wraps.push(n);
        ts.forEachChild(n, contar);
      })(p);
      if (wraps.length === 1) { bloque = p; break; }
      if (wraps.length > 1) break; // subimos demasiado: el `if` de arriba ya abarca varios avisos
    }
    if (!bloque) {
      return { clave, linea: linea(nodo), bloqueEncontrado: false, envolturas, huella: null, faltan: [] };
    }
    // SCRUM-509 · la huella es de la PROMESA, no del bloque entero.
    const { piezas, faltan } = piezasDeLaPromesa(bloque, sf);
    return {
      clave,
      linea: linea(bloque),
      bloqueEncontrado: true,
      envolturas,
      faltan,
      piezas,
      huella: faltan.length ? null
        : huella([piezas.cuando, piezas.envio, piezas.cuerpo, piezas.boton].join('␟')),
    };
  });

  return { evaluadorEncontrado: true, avisos };
}

// ─────────────────────────────────────────────────────────────────────────────────────────
// CENSO B · DÓNDE SE EJECUTA EL VENCIMIENTO
//
// Cuenta CUALQUIER sitio donde `requireActivePlan` se pasa como argumento: da igual que sea
// `app.post(...)`, `router.post(...)` o un `.use(...)` global. Lo que identifica a un montaje es
// **fichero + método + ruta**, NUNCA el número de línea: por línea, cualquier edición diez líneas
// más arriba pondría el guard en rojo, y un guard que grita sin motivo se acaba puenteando.
// ─────────────────────────────────────────────────────────────────────────────────────────
export function censarEjecucionDelVencimiento(raizSrc) {
  const montajes = [];
  let rutasDeEscritura = 0;

  for (const abs of ficherosTs(raizSrc)) {
    const rel = path.relative(path.dirname(raizSrc), abs).replace(/\\/g, '/');
    const codigo = fs.readFileSync(abs, 'utf8');
    const sf = ts.createSourceFile(abs, codigo, ts.ScriptTarget.Latest, true);
    const linea = (n) => sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;

    (function walk(n) {
      if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression)) {
        const metodo = n.expression.name.text;
        const objeto = ts.isIdentifier(n.expression.expression) ? n.expression.expression.text : '';
        const esRuta = ['app', 'router'].includes(objeto);
        const ruta = n.arguments.length && ts.isStringLiteralLike(n.arguments[0]) ? n.arguments[0].text : null;

        if (esRuta && METODOS_ESCRITURA.includes(metodo) && ruta !== null) rutasDeEscritura++;

        const gateado = n.arguments.some((a) => ts.isIdentifier(a) && a.text === GATE_DEL_VENCIMIENTO);
        if (gateado) {
          montajes.push({
            fichero: rel,
            linea: linea(n),
            metodo: metodo.toUpperCase(),
            ruta: ruta ?? '(sin ruta literal)',
            // La IDENTIDAD, estable frente a que el fichero se mueva por dentro.
            id: `${rel}::${metodo.toUpperCase()} ${ruta ?? '(sin ruta literal)'}`,
          });
        }
      }
      ts.forEachChild(n, walk);
    })(sf);
  }

  montajes.sort((a, b) => a.id.localeCompare(b.id));
  return { montajes, rutasDeEscritura };
}

// ─────────────────────────────────────────────────────────────────────────────────────────
// CENSO C · LOS BORRADOS — la atadura del aviso de prueba terminada
//
// `trialExpired` promete que **los datos siguen ahí**. Hoy es cierto, pero ¿atado a qué? A que
// NADA los borra: una AUSENCIA. Y «verde por ausencia» no vale — si mañana alguien añade una purga
// por inactividad, el claim se rompe y no hay nada que lo cace, porque no hay nada que vigilar.
//
// Este censo convierte la ausencia en afirmación vigilada, en DOS capas:
//
//   ① FORMA — un borrado cuyo `where` lleva umbral de tiempo (`lt/lte/gt/gte`) o menciona plan,
//      trial o inactividad. Es la purga evidente, y salta en el acto.
//   ② SITIO — el censo entero de borrados, congelado. Cierra el agujero de ①: una purga que
//      primero consulte los vencidos y luego borre por `id` NO tiene forma sospechosa, pero SÍ es
//      un sitio nuevo.
//
// LO QUE ESTO NO PUEDE HACER, dicho aquí y no descubierto en un rojo raro: alguien puede
// actualizar el censo de ② y contestar mal a la pregunta que le hace el mensaje. Entonces será
// **una mentira en un diff, no un silencio**. Ése es el estándar de la casa, no una excusa.
const SENALES_TIEMPO = /\b(lt|lte|gt|gte)\b/;
const SENALES_VENCIMIENTO = /plan|trial|planExpiresAt|lastSeen|inactiv/i;

// ─────────────────────────────────────────────────────────────────────────────────────────
// 🔴 SCRUM-337 (10-dic-2026) · EL ALCANCE DE LA CAPA ① SE AJUSTA A SU PROPÓSITO — no se afloja
//
// La capa ① existe para que `trialExpired` («tus datos siguen aquí») no se rompa: protege datos
// DEL PROFESIONAL. Un borrado por tiempo sobre filas que no son de ningún profesional —p. ej. las
// solicitudes de consultoría de visitantes, que la política de privacidad firmada promete borrar a
// los 12 meses (SCRUM-2003 c.23360)— no puede romper esa promesa, y tumbarlo es gritar fuera de
// su propósito: un guard que grita sin motivo acaba apagado.
//
// LA EXCEPCIÓN ES ESTRUCTURAL, NUNCA POR NOMBRE. Se lee `prisma/schema.prisma` y se calcula qué
// modelos están ALCANZADOS por un profesional:
//   · las semillas: `Merchant` y todo modelo con un campo `merchantId`;
//   · y TODO lo que esté unido a una semilla por cualquier relación, en CUALQUIER sentido y a
//     CUALQUIER distancia. Más estricto que «relación directa»: una línea de presupuesto no lleva
//     `merchantId` y es del profesional porque cuelga de su presupuesto; y un padre ajeno con un
//     hijo del profesional puede llevárselo en cascada. Ante la duda, dentro (= rojo).
// Sólo un borrado con señal de TIEMPO sobre un modelo FUERA de ese alcance deja de contar como
// purga. Las señales de VENCIMIENTO (`plan`, `trial`, `inactiv`…) siguen en rojo siempre.
//
// FAIL-CLOSED, porque «no pude mirar» ≠ «no hay nada»: si el schema no se puede leer, si una
// línea de un modelo no se entiende, o si el modelo del borrado no se resuelve, NO hay excepción.
// Y la capa ② no cambia: el sitio nuevo sigue teniendo que declararse en BORRADOS_DECLARADOS.

/** Quita un comentario `//` (también `///`) que no esté dentro de una cadena. */
function sinComentario(linea) {
  let enCadena = false;
  for (let i = 0; i < linea.length; i++) {
    const c = linea[i];
    if (c === '\\' && enCadena) { i++; continue; }
    if (c === '"') enCadena = !enCadena;
    else if (!enCadena && c === '/' && linea[i + 1] === '/') return linea.slice(0, i);
  }
  return linea;
}

/**
 * Lee los modelos de un `schema.prisma` LÍNEA A LÍNEA, con su gramática: bloques
 * `model|enum|type|view|generator|datasource`, y dentro de un modelo sólo campos
 * (`nombre Tipo[?|[]] atributos…`) o atributos de bloque (`@@…`). Cualquier otra cosa LANZA:
 * un lector que se salta lo que no entiende daría un alcance incompleto, y eso es un verde falso.
 */
export function leerModelosDelSchema(texto) {
  const modelos = new Map();
  let bloque = null; // { clase, nombre, campos? }
  const lineas = texto.split(/\r?\n/);
  for (let n = 0; n < lineas.length; n++) {
    const l = sinComentario(lineas[n]).trim();
    if (!l) continue;
    if (!bloque) {
      const abre = /^(model|enum|type|view|generator|datasource)\s+(\w+)\s*\{$/.exec(l);
      if (!abre) throw new Error(`schema.prisma:${n + 1}: fuera de bloque y no abre ninguno: «${l}»`);
      bloque = { clase: abre[1], nombre: abre[2], campos: [] };
      continue;
    }
    if (l === '}') {
      if (bloque.clase === 'model' || bloque.clase === 'view') {
        if (modelos.has(bloque.nombre)) throw new Error(`schema.prisma: modelo repetido ${bloque.nombre}`);
        modelos.set(bloque.nombre, bloque.campos);
      }
      bloque = null;
      continue;
    }
    if (bloque.clase !== 'model' && bloque.clase !== 'view') continue; // enum/generator/…: no son filas
    if (l.startsWith('@@')) continue;
    const campo = /^(\w+)\s+(Unsupported\("[^"]*"\)|\w+)(\[\]|\?)?(?:\s+@.*)?$/.exec(l);
    if (!campo) throw new Error(`schema.prisma:${n + 1}: línea de ${bloque.nombre} que no se entiende: «${l}»`);
    bloque.campos.push({ nombre: campo[1], tipo: campo[2] });
  }
  if (bloque) throw new Error(`schema.prisma: el bloque ${bloque.nombre} no se cierra`);
  // Un objeto y no el `Map` suelto: así el censo de suelos (SCRUM-1179-B) puede leer qué fabrica
  // este productor y comprobar que el suelo de `Merchant`, abajo, lee algo que existe.
  return { modelos };
}

/**
 * Qué modelos están al alcance de un profesional, derivado del schema. Devuelve también el
 * accesor del cliente Prisma de cada modelo (`ConsultoriaSolicitud` → `consultoriaSolicitud`),
 * que es lo que aparece en el código (`prisma.consultoriaSolicitud.deleteMany`).
 */
export function alcanceDelProfesional(textoSchema) {
  const leido = leerModelosDelSchema(textoSchema);
  if (!leido.modelos.has('Merchant')) throw new Error('schema.prisma: no aparece el modelo Merchant');
  const { modelos } = leido;

  const vecinos = new Map([...modelos.keys()].map((m) => [m, new Set()]));
  const semillas = ['Merchant'];
  for (const [nombre, campos] of modelos) {
    if (campos.some((c) => c.nombre === 'merchantId')) semillas.push(nombre);
    for (const c of campos) {
      if (c.tipo !== nombre && modelos.has(c.tipo)) {
        vecinos.get(nombre).add(c.tipo);
        vecinos.get(c.tipo).add(nombre);
      }
    }
  }
  const delProfesional = new Set();
  const cola = [...semillas];
  while (cola.length) {
    const m = cola.pop();
    if (delProfesional.has(m)) continue;
    delProfesional.add(m);
    cola.push(...vecinos.get(m));
  }

  const porAccesor = new Map();
  for (const nombre of modelos.keys()) {
    const accesor = nombre.charAt(0).toLowerCase() + nombre.slice(1);
    // Dos modelos con el mismo accesor no compilarían en Prisma; si pasara, no se resuelve ninguno.
    porAccesor.set(accesor, porAccesor.has(accesor) ? null : nombre);
  }
  return { modelos, delProfesional, porAccesor };
}

/**
 * Lee el schema del árbol y calcula el alcance. NUNCA lanza: devuelve `{ ok: false, motivo }`, y
 * con `ok: false` la excepción de la capa ① no se aplica a nadie (fail-closed). El SUELO ④ del
 * test exige `ok: true`, así que un schema ilegible también es un rojo por sí mismo.
 */
export function leerAlcance(raizArbol) {
  try {
    const texto = fs.readFileSync(path.join(raizArbol, 'prisma', 'schema.prisma'), 'utf8');
    return { ok: true, ...alcanceDelProfesional(texto) };
  } catch (e) {
    return { ok: false, motivo: String(e && e.message || e) };
  }
}

/**
 * ¿Este borrado cuenta como purga para la capa ①? Pura, para que el test la ejercite con
 * fixtures sin montar un árbol. `alcance` es lo que devuelve `leerAlcance`.
 */
export function veredictoDeBorrado(filtro, accesor, alcance) {
  if (SENALES_VENCIMIENTO.test(filtro)) return { sospechoso: true, alcance: 'señal de vencimiento' };
  if (!SENALES_TIEMPO.test(filtro)) return { sospechoso: false, alcance: null };
  if (!alcance || !alcance.ok) {
    return { sospechoso: true, alcance: `schema ilegible (${alcance ? alcance.motivo : 'sin alcance'})` };
  }
  const modelo = alcance.porAccesor.get(accesor);
  if (!modelo) return { sospechoso: true, alcance: `modelo «${accesor}» sin resolver en schema.prisma` };
  if (alcance.delProfesional.has(modelo)) return { sospechoso: true, alcance: `${modelo}: al alcance del profesional` };
  return { sospechoso: false, alcance: `${modelo}: fuera del alcance de cualquier profesional (sin merchantId ni relación que llegue a Merchant)` };
}

export function censarBorrados(raizSrc, alcance = leerAlcance(path.dirname(raizSrc))) {
  const sitios = [];
  for (const abs of ficherosTs(raizSrc)) {
    const rel = path.relative(path.dirname(raizSrc), abs).replace(/\\/g, '/');
    const sf = ts.createSourceFile(abs, fs.readFileSync(abs, 'utf8'), ts.ScriptTarget.Latest, true);
    const linea = (n) => sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;
    const vistos = new Map(); // para numerar ocurrencias dentro del fichero (identidad estable)

    (function walk(n) {
      if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression)
          && ['delete', 'deleteMany'].includes(n.expression.name.text)
          && ts.isPropertyAccessExpression(n.expression.expression)) {
        const metodo = n.expression.name.text;
        const modelo = n.expression.expression.name.text;
        const clave = `${modelo}.${metodo}`;
        const nth = (vistos.get(clave) ?? 0) + 1;
        vistos.set(clave, nth);
        const args = n.arguments[0] ? n.arguments[0].getText(sf).replace(/\s+/g, ' ') : '';
        const veredicto = veredictoDeBorrado(args, modelo, alcance);
        sitios.push({
          fichero: rel,
          linea: linea(n),
          modelo,
          metodo,
          // Identidad por ocurrencia, NUNCA por línea (mismo criterio que el censo de montajes).
          id: `${rel}::${clave}#${nth}`,
          sospechoso: veredicto.sospechoso,
          // Por qué la capa ① lo trata como lo trata (null = sin señal de tiempo ni de vencimiento).
          alcance: veredicto.alcance,
          filtro: args.slice(0, 160),
        });
      }
      ts.forEachChild(n, walk);
    })(sf);
  }
  sitios.sort((a, b) => a.id.localeCompare(b.id));
  return sitios;
}
