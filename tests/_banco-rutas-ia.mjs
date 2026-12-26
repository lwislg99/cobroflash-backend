// tests/_banco-rutas-ia.mjs — SCRUM-1926 · las rutas de `/admin/ai` REALES (dist/), por HTTP y sin base.
//
// Sustituye tres cosas y las devuelve a su sitio al acabar cada petición: las tablas que leen las rutas,
// `cerebroDelComercio` (solo si el caso trae su cerebro; si no, corre el de producción) y `fetch`, que
// aquí apunta lo que intente salir y no deja salir nada.
import http from 'node:http';
import express from 'express';
import { reqDeSesion } from './_arnes-de-router.mjs';

export const YO = 4242;
export const OTRO = 777;
/** Lo que contestan estas rutas sin IA, medido en `main` antes de SCRUM-1926. */
export const CUERPO_SIN_IA = '{"error":"ai_not_configured","message":"El asistente de IA no está configurado. Añade GEMINI_API_KEY (gratis) en Railway."}';

const casa = (fila, where = {}) => Object.entries(where).every(([k, v]) => fila[k] === v);

export async function bancoDeIa(require_) {
  const { prisma } = require_('./dist/core/db/prisma.js');
  const { config } = require_('./dist/core/config/env.js');
  const { PUERTA_GEMINI } = require_('./dist/integrations/gemini.js');
  const puerta = require_('./dist/core/cerebro/delComercio.js');
  const router = require_('./dist/modules/ai/app/routes/ai.routes.js').default;

  /** `cuerpo` null = sin cuerpo. Devuelve estado, bytes, lo que intentó salir y para qué comercio se pidió cerebro. */
  async function pedir(ruta, cuerpo, { cerebro = null, productos = [], albaranes = [], flags = null, geminiAbierto = false } = {}) {
    const antes = {
      producto: prisma.product.findMany, comercio: prisma.merchant.findUnique, albaran: prisma.albaran.findFirst,
      fetch: globalThis.fetch, puerta: puerta.cerebroDelComercio, error: console.error,
      clave: config.GEMINI_API_KEY, abierta: PUERTA_GEMINI.abierta,
    };
    const salidas = [];
    const comercios = [];
    prisma.product.findMany = async ({ where }) => productos.filter((p) => casa(p, where));
    prisma.merchant.findUnique = async () => ({ id: YO, country: 'ES', defaultCurrency: 'EUR', flags });
    prisma.albaran.findFirst = async ({ where }) => albaranes.find((a) => casa(a, where)) ?? null;
    globalThis.fetch = async (url) => { salidas.push(String(url)); throw new Error('sin red'); };
    if (cerebro) puerta.cerebroDelComercio = (id) => { comercios.push(id); return cerebro; };
    if (geminiAbierto) { config.GEMINI_API_KEY = 'clave-de-mentira'; PUERTA_GEMINI.abierta = true; }
    console.error = () => {};

    const app = express();
    app.use(express.json());
    app.use((req, _res, next) => { Object.assign(req, reqDeSesion({ rol: 'admin', merchantId: YO })); next(); });
    app.use('/admin/ai', router);
    const server = await new Promise((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
    try {
      const datos = cuerpo === null ? '' : JSON.stringify(cuerpo);
      const r = await new Promise((ok, mal) => {
        const req = http.request({
          host: '127.0.0.1', port: server.address().port, path: `/admin/ai${ruta}`, method: 'POST', agent: false,
          headers: { ...(datos ? { 'Content-Type': 'application/json' } : {}), 'content-length': Buffer.byteLength(datos) },
        }, (res) => {
          const trozos = [];
          res.on('data', (t) => trozos.push(t));
          res.on('end', () => ok({ status: res.statusCode, tipo: res.headers['content-type'], texto: Buffer.concat(trozos).toString('utf8') }));
        });
        req.on('error', mal);
        req.end(datos);
      });
      return { ...r, salidas, comercios };
    } finally {
      await new Promise((ok) => server.close(ok));
      prisma.product.findMany = antes.producto;
      prisma.merchant.findUnique = antes.comercio;
      prisma.albaran.findFirst = antes.albaran;
      globalThis.fetch = antes.fetch;
      puerta.cerebroDelComercio = antes.puerta;
      console.error = antes.error;
      config.GEMINI_API_KEY = antes.clave;
      PUERTA_GEMINI.abierta = antes.abierta;
    }
  }
  return { pedir };
}
