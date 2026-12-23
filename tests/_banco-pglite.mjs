// tests/_banco-pglite.mjs — SCRUM-1581
//
// EL BANCO PGlite DE LA CASA: un Postgres en memoria, por socket en loopback, para dar la
// `LIBRO_PG_URL` de un banco desechable.
//
// Cierra dos fallos que no se explicaban solos (medidos con Prisma 6.18.0, 23-oct y 23-dic-2026):
//   1) `pglite-socket` 0.0.22 NO contesta al SSLRequest. Sin `sslmode=disable` en la URL, Prisma espera
//      5 s POR CONEXIÓN y dice «Can't reach database server» con el servidor levantado. Con él, ~20 ms.
//      Aquí la URL lo lleva siempre, y no hay opción para quitarlo.
//   2) Un servidor que acepta la conexión y se calla parece un servidor lento. Antes de dar la URL se
//      abre una conexión de verdad con tope; si no contesta, se corta nombrando el PASO y qué hacer.
//
// SIN DEPENDENCIA NUEVA (regla 36 / A7): este módulo no importa PGlite. Quien monta el banco lo tiene
// instalado FUERA del repo y pasa las clases:
//
//   const banco = await montarBancoPglite({ PGlite, PGLiteSocketServer, ddl });
//   … banco.url …
//   await banco.parar();
//
// Ningún otro fichero de `tests/`, `scripts/` o `src/` levanta un `PGLiteSocketServer`: lo mira el
// censo de `tests/scrum1581-banco-pglite.test.mjs`.
import net from 'node:net';

const HOST = '127.0.0.1';
const USUARIO = 'postgres';
const SSL_REQUEST = Buffer.from([0, 0, 0, 8, 0x04, 0xd2, 0x16, 0x2f]);
const PROTOCOLO_3 = 196608;
const TERMINAR = Buffer.from([0x58, 0, 0, 0, 4]); // «X»: el adiós del protocolo

/** La URL del banco. `sslmode=disable` SIEMPRE: con la 0.0.22 es la diferencia entre 20 ms y 5 s. */
export function urlDelBanco(puerto, base = 'yaqu_libro_test') {
  return `postgresql://${USUARIO}@${HOST}:${puerto}/${base}?sslmode=disable&connection_limit=1&pgbouncer=true`;
}

function mensajeDeArranque(usuario, base) {
  const cuerpo = Buffer.from(`user\0${usuario}\0database\0${base}\0\0`, 'utf8');
  const cabecera = Buffer.alloc(8);
  cabecera.writeInt32BE(8 + cuerpo.length, 0);
  cabecera.writeInt32BE(PROTOCOLO_3, 4);
  return Buffer.concat([cabecera, cuerpo]);
}

/** El primer mensaje COMPLETO del búfer (`tipo` + longitud + cuerpo), o null si aún no ha llegado entero. */
function primerMensaje(bufer) {
  if (bufer.length < 5) return null;
  const fin = 1 + bufer.readInt32BE(1);
  if (bufer.length < fin) return null;
  return { tipo: String.fromCharCode(bufer[0]), cuerpo: bufer.subarray(5, fin), resto: bufer.subarray(fin) };
}

/** El texto (`M`) de un ErrorResponse. */
function textoDelError(cuerpo) {
  const campo = cuerpo.toString('utf8').split('\0').find((c) => c.startsWith('M'));
  return campo ? campo.slice(1) : '(sin texto)';
}

const QUE_HACER = Object.freeze({
  conexion: 'Comprueba que el servidor está levantado y que el puerto es el suyo.',
  ssl: 'Pon `sslmode=disable` en la URL, o usa `montarBancoPglite`, que lo lleva siempre '
    + '(pglite-socket 0.0.22 hace justo esto).',
  arranque: 'No es el SSL: el servidor acepta la conexión y no la atiende. Mira si otra conexión lo tiene '
    + 'ocupado (`maxConnections`) y si PGlite llegó a arrancar.',
});

/**
 * Abre una conexión como la abriría Prisma y dice hasta dónde llegó. Pasos, por orden:
 * `conexion` (TCP) → `ssl` (sólo si la URL no trae `sslmode=disable`) → `arranque` (hasta que el
 * servidor dice que admite consultas). Cada paso tiene su tope. NUNCA lanza, y NUNCA pone la URL en el
 * motivo: puede llevar contraseña.
 *
 * @returns {Promise<{ ok: boolean, paso: 'conexion'|'ssl'|'arranque', ms: number, motivo: string }>}
 */
export function sondearPostgres(url, { topeMs = 10_000 } = {}) {
  const desde = Date.now();
  const destino = new URL(url);
  const sslmode = destino.searchParams.get('sslmode');

  return new Promise((resolver) => {
    let paso = 'conexion';
    let bufer = Buffer.alloc(0);
    let tope;
    let acabado = false;
    const socket = net.connect({ host: destino.hostname, port: Number(destino.port || 5432) });

    const acabar = (ok, motivo) => {
      if (acabado) return;
      acabado = true;
      clearTimeout(tope);
      const resultado = { ok, paso, ms: Date.now() - desde, motivo: ok ? motivo : `${motivo} ${QUE_HACER[paso]}` };
      if (!ok) { socket.destroy(); resolver(resultado); return; }
      // Se dice adiós y se espera al cierre: un servidor de UNA conexión resetea la siguiente si ésta
      // todavía cuelga, y ese reset lo pagaría el primer Prisma. Con tope: el cierre no es el veredicto.
      const corte = setTimeout(() => socket.destroy(), 1_000);
      socket.once('close', () => { clearTimeout(corte); resolver(resultado); });
      socket.end(TERMINAR);
    };
    const entrarEn = (nuevo, silencio) => {
      paso = nuevo;
      clearTimeout(tope);
      tope = setTimeout(() => acabar(false, `${silencio} en ${topeMs} ms.`), topeMs);
    };
    const arrancar = () => {
      entrarEn('arranque', 'El servidor acepta la conexión pero no termina el arranque');
      socket.write(mensajeDeArranque(decodeURIComponent(destino.username) || USUARIO, destino.pathname.slice(1)));
    };

    entrarEn('conexion', 'Nadie acepta la conexión');
    socket.on('connect', () => {
      if (sslmode === 'disable') { arrancar(); return; }
      entrarEn('ssl', 'El servidor acepta la conexión pero no contesta al SSLRequest');
      socket.write(SSL_REQUEST);
    });
    socket.on('data', (trozo) => {
      if (acabado) return;
      bufer = Buffer.concat([bufer, trozo]);
      if (paso === 'ssl') {
        const respuesta = String.fromCharCode(bufer[0]);
        bufer = bufer.subarray(1);
        if (respuesta === 'N') { arrancar(); return; }
        acabar(false, `Al SSLRequest contesta «${respuesta}» y esta sonda sólo sigue con «N» (sin cifrar).`);
        return;
      }
      for (let m = primerMensaje(bufer); m; m = primerMensaje(bufer)) {
        bufer = m.resto;
        if (m.tipo === 'E') { acabar(false, `El servidor rechaza el arranque: ${textoDelError(m.cuerpo)}.`); return; }
        if (m.tipo === 'R' && m.cuerpo.readInt32BE(0) !== 0) { acabar(false, 'El servidor pide contraseña.'); return; }
        if (m.tipo === 'Z') { acabar(true, 'Contesta y admite consultas.'); return; }
      }
    });
    socket.on('error', (e) => acabar(false, `La conexión falla: ${e.code ?? e.message}.`));
    socket.on('close', () => acabar(false, 'El servidor cierra la conexión sin contestar.'));
  });
}

function puertoLibre() {
  return new Promise((resolver, rechazar) => {
    const s = net.createServer();
    s.once('error', rechazar);
    s.listen(0, HOST, () => { const { port } = s.address(); s.close(() => resolver(port)); });
  });
}

/** Espera `promesa` con tope. Un servidor que se calla también puede callarse al pararlo. */
async function conTope(promesa, topeMs, que) {
  let tope;
  try {
    return await Promise.race([
      promesa,
      new Promise((_, no) => { tope = setTimeout(() => no(new Error(`${que} no acaba en ${topeMs} ms.`)), topeMs); }),
    ]);
  } finally { clearTimeout(tope); }
}

/**
 * Monta el banco y NO da la URL hasta que una conexión de verdad ha llegado a admitir consultas. Si no
 * llega, para lo que levantó y lanza con el paso (`error.paso`) y qué hacer.
 *
 * @returns {Promise<{ url: string, puerto: number, db: object, parar: () => Promise<void> }>}
 */
export async function montarBancoPglite({
  PGlite, PGLiteSocketServer, ddl = '', base = 'yaqu_libro_test', topeMs = 10_000,
} = {}) {
  if (typeof PGlite !== 'function' || typeof PGLiteSocketServer !== 'function') {
    throw new TypeError('montarBancoPglite necesita las clases `PGlite` y `PGLiteSocketServer`. No son '
      + 'dependencias del repo (regla 36): instálalas en una carpeta temporal FUERA del árbol y pásalas.');
  }
  if (!/^[a-z0-9_]+_test$/.test(base)) {
    throw new Error(`La base del banco tiene que acabar en «_test» (es desechable), y es «${base}».`);
  }

  const db = new PGlite();
  let servidor = null;
  let parada = null;
  const parar = () => {
    parada ??= (async () => {
      // Los dos, aunque el primero falle: si no, PGlite se queda vivo y el proceso no acaba.
      const cierres = [];
      if (servidor) cierres.push(conTope(servidor.stop(), topeMs, 'Parar el servidor del banco'));
      cierres.push(conTope(db.close(), topeMs, 'Cerrar PGlite'));
      const fallos = (await Promise.allSettled(cierres)).filter((r) => r.status === 'rejected').map((r) => r.reason);
      if (fallos.length) throw new AggregateError(fallos, `El banco no se ha parado bien: ${fallos.map((f) => f.message).join(' ')}`);
    })();
    return parada;
  };

  try {
    if (ddl) await db.exec(ddl);
    const puerto = await puertoLibre();
    // `maxConnections: 4`: con el 1 que trae la librería, la conexión que aún se está soltando hace que
    // el servidor resetee la siguiente, y eso se lee como un fallo de SSL sin serlo (c.20460).
    servidor = new PGLiteSocketServer({ db, port: puerto, host: HOST, maxConnections: 4 });
    await conTope(servidor.start(), topeMs, 'Levantar el servidor del banco');

    const url = urlDelBanco(puerto, base);
    const sonda = await sondearPostgres(url, { topeMs });
    if (!sonda.ok) {
      throw Object.assign(
        new Error(`El banco PGlite no contesta (paso «${sonda.paso}», ${sonda.ms} ms). ${sonda.motivo}`),
        { paso: sonda.paso },
      );
    }
    return { url, puerto, db, parar };
  } catch (error) {
    // Manda la causa. Que además no se deje parar se cuelga del error, no lo tapa.
    await parar().catch((alParar) => { error.alParar = alParar; });
    throw error;
  }
}
