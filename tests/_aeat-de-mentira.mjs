// tests/_aeat-de-mentira.mjs — SCRUM-2192 · una cola en memoria y un servicio falso en loopback.
//
// El servicio falso habla HTTPS y EXIGE certificado de cliente: así se prueba que el que sale del
// entorno llega de verdad al apretón de manos. Que conteste «Correcto» no dice nada de la AEAT.
import http from 'node:http';
import https from 'node:https';

const T_CREADA = new Date('2026-12-01T00:00:00Z');

export const registro = (nif, numero) => `<sum:RegistroFactura><sum1:RegistroAlta><sum1:IDFactura>
<sum1:IDEmisorFactura>${nif}</sum1:IDEmisorFactura><sum1:NumSerieFactura>${numero}</sum1:NumSerieFactura>
<sum1:FechaExpedicionFactura>24-12-2026</sum1:FechaExpedicionFactura>
</sum1:IDFactura></sum1:RegistroAlta></sum:RegistroFactura>`;

/** `filas`: [{ nif, numero, merchantId, …estado }]. `comercios`: { id: { flags, country, … } }. */
export function colaEnMemoria(filas, comercios = {}) {
  let escrituras = 0;
  const cola = filas.map((f, i) => ({
    id: i + 1, merchantId: f.merchantId ?? 77, invoiceId: 100 + i, obligadoNif: f.nif, tipoOperacion: 'Alta',
    registroXml: registro(f.nif, f.numero), status: 'pending', attempts: 0, lastError: null, nextAttemptAt: null,
    lastSentAt: null, lastEnvioId: null, csv: null, estadoRegistro: null, subsanar: false, createdAt: T_CREADA,
    ...f.estado,
  }));
  const flujos = new Map();
  const casa = (f, w = {}) => Object.entries(w).every(([k, v]) => {
    if (k === 'OR') return v.some((alt) => casa(f, alt));
    if (v && typeof v === 'object' && !(v instanceof Date)) {
      return Object.entries(v).every(([op, x]) => {
        if (op === 'lt') return f[k] !== null && f[k] < x;
        if (op === 'lte') return f[k] !== null && f[k] <= x;
        if (op === 'in') return x.includes(f[k]);
        throw new Error(`la cola en memoria no conoce el operador «${op}»`);
      });
    }
    return f[k] === v;
  });
  const prisma = {
    vfSubmission: {
      findMany: async ({ where, take, distinct }) => {
        const vistos = new Set();
        return cola.filter((f) => casa(f, where))
          .filter((f) => !distinct || (!vistos.has(clave(f, distinct)) && vistos.add(clave(f, distinct))))
          .slice(0, take ?? Infinity).map((f) => ({ ...f }));
      },
      updateMany: async ({ where, data }) => {
        escrituras += 1;
        const fs = cola.filter((f) => casa(f, where));
        fs.forEach((f) => Object.assign(f, data));
        return { count: fs.length };
      },
      update: async ({ where, data }) => { escrituras += 1; return Object.assign(cola.find((f) => f.id === where.id), data); },
    },
    vfFlujoObligado: {
      findUnique: async ({ where }) => flujos.get(where.obligadoNif) ?? null,
      upsert: async ({ where, create, update }) => {
        escrituras += 1;
        const f = flujos.get(where.obligadoNif);
        flujos.set(where.obligadoNif, f ? { ...f, ...update } : create);
      },
    },
    merchant: {
      findUnique: async ({ where }) => ({ id: where.id, name: 'Fontanería', legalName: 'Fontanería S.L.', ...comercios[where.id] }),
      findMany: async ({ where }) => where.id.in.map((id) => ({ id, country: 'ES', flags: null, ...comercios[id] })),
    },
  };
  // El cerrojo de verdad se prueba con dos procesos sobre Postgres; aquí siempre está libre.
  prisma.$transaction = (fn) => fn({ ...prisma, $queryRaw: async () => [{ libre: true }] });
  return { prisma, cola, flujos, escrituras: () => escrituras };
}
const clave = (f, campos) => campos.map((c) => f[c]).join('·');

/** Contesta a cada registro del sobre lo que diga `estado`, con el CSV que toque. */
export function respuestaDe(cuerpo, { csv = 'A-CSVFALSO', estado = 'Correcto' } = {}) {
  const lineas = [...cuerpo.matchAll(/<sum1:IDFactura>([\s\S]*?)<\/sum1:IDFactura>/g)].map(([, id]) =>
    `<r:RespuestaLinea><r:IDFactura>${id.replaceAll('sum1:', 's:')}</r:IDFactura>
     <r:Operacion><s:TipoOperacion>Alta</s:TipoOperacion></r:Operacion><r:EstadoRegistro>${estado}</r:EstadoRegistro></r:RespuestaLinea>`);
  return `<?xml version="1.0"?><e:Envelope xmlns:e="http://schemas.xmlsoap.org/soap/envelope/"><e:Body>
    <r:RespuestaRegFactuSistemaFacturacion xmlns:r="urn:falso:R" xmlns:s="urn:falso:S"><r:CSV>${csv}</r:CSV>
    <r:TiempoEsperaEnvio>60</r:TiempoEsperaEnvio><r:EstadoEnvio>${estado}</r:EstadoEnvio>${lineas.join('')}
    </r:RespuestaRegFactuSistemaFacturacion></e:Body></e:Envelope>`;
}

/**
 * Levanta el servicio falso. Con `cert`, HTTPS y certificado de cliente obligatorio; sin él, HTTP.
 * `contestar(cuerpo, res)` decide qué se responde.
 */
export async function aeatDeMentira(contestar, cert = null) {
  const recibidos = [];
  const manejar = (req, res) => {
    const trozos = [];
    req.on('data', (c) => trozos.push(c));
    req.on('end', () => {
      const cuerpo = Buffer.concat(trozos).toString('utf8');
      recibidos.push({ cuerpo, cliente: req.socket.getPeerCertificate?.()?.subject?.CN ?? null });
      contestar(cuerpo, res);
    });
  };
  const s = cert
    ? https.createServer({ ...cert.servidor, requestCert: true, rejectUnauthorized: true }, manejar)
    : http.createServer(manejar);
  await new Promise((r) => s.listen(0, '127.0.0.1', r));
  return {
    url: `${cert ? 'https' : 'http'}://127.0.0.1:${s.address().port}/falso`,
    recibidos,
    cerrar: () => new Promise((r) => { s.closeAllConnections?.(); s.close(r); }),
  };
}
