// src/modules/system/app/routes/conexionIaAdmin.routes.ts — SCRUM-2151 · CONECTAR, VER Y QUITAR LA IA DE LA EMPRESA.
//
// Sólo el administrador (`requireRole('admin')` en el montaje de `app.ts`). La empresa sale de la sesión,
// nunca del cuerpo (regla 2).
//
// 🔴 LA CLAVE ENTRA Y NO SALE. Se responde con `vistaDeConexion`, que no la lleva, o con un código nuestro.
// Lo que se registra al fallar es la clase del error, no el error: el de la base puede citar los valores.
//
// Conectar no enciende ningún botón: qué funciones usan la conexión se decide aparte, una a una.
import { Router } from 'express';
import type { Request, Response } from 'express';
import { conexionesEnBase, libroEnBase } from '../../../../core/conexiones/almacenEnBase';
import { leerMaestras } from '../../../../core/conexiones/cifradoDeClaves';
import { prepararClave, TOPE_INCLUIDA_AL_MES, vistaDeConexion } from '../../../../core/conexiones/iaDeLaEmpresa';
import { proveedorGemini } from '../../../../core/conexiones/proveedorGemini';
import { config } from '../../../../core/config/env';
import { prisma } from '../../../../core/db/prisma';

const router = Router();
const conexiones = conexionesEnBase(prisma);
const libro = libroEnBase(prisma);

/** Culpa de lo que mandó la persona (400), de su clave (422) o de que ahora no se puede (503). */
const ESTADO_HTTP: Record<string, number> = {
  formato: 400, falta_declarar_pago: 400, clave_rechazada: 422, clave_gratuita: 422, sin_saldo: 422,
};

const conCuidado = (que: string, f: (req: Request, res: Response) => Promise<unknown>) => async (req: Request, res: Response) => {
  try {
    await f(req, res);
  } catch (err) {
    console.error(`[conexion-ia] empresa ${req.merchantId}: ${que} falló (${err instanceof Error ? err.name : 'desconocido'})`);
    res.status(500).json({ error: 'internal_error' });
  }
};

/** Lo que ve la pantalla. Los usos, sólo con la incluida: la propia no tiene tope nuestro. */
async function vista(merchantId: number) {
  const conexion = vistaDeConexion(await conexiones.leer(merchantId));
  const incluidaDisponible = Boolean(config.CONEXIONES_CLAVE_INCLUIDA);
  if (!conexion.conectada || conexion.origen !== 'incluida') return { ...conexion, incluidaDisponible };
  return { ...conexion, incluidaDisponible, usos: { usados: await libro.usadosEsteMes(merchantId), tope: TOPE_INCLUIDA_AL_MES } };
}

router.get('/', conCuidado('leer', async (req, res) => res.json(await vista(req.merchantId))));

// { origen: 'incluida' }  ·  { origen: 'propia', clave, esDePago: true }
router.put('/', conCuidado('guardar', async (req, res) => {
  const { origen, clave, esDePago } = req.body ?? {};
  if (origen === 'incluida') {
    if (!config.CONEXIONES_CLAVE_INCLUIDA) return res.status(503).json({ error: 'incluida_sin_configurar' });
    await conexiones.guardar(req.merchantId, { origen, proveedor: proveedorGemini.id, claveCifrada: null });
    return res.json(await vista(req.merchantId));
  }
  if (origen !== 'propia') return res.status(400).json({ error: 'origen_desconocido' });
  const antes = await conexiones.leer(req.merchantId);
  const lista = await prepararClave({
    maestras: leerMaestras(config.CONEXIONES_CLAVE_MAESTRA, config.CONEXIONES_CLAVE_MAESTRA_ANTERIOR),
    proveedor: proveedorGemini, merchantId: req.merchantId, clave, esDePago,
  });
  if (!lista.ok) return res.status(ESTADO_HTTP[lista.motivo] ?? 503).json({ error: lista.motivo });
  // Probar la clave tarda: si entretanto la quitaron, la cambiaron o se borró la empresa, no se resucita.
  const guardada = await conexiones.guardarSiSigueIgual(req.merchantId, antes, { origen, proveedor: proveedorGemini.id, claveCifrada: lista.claveCifrada });
  if (!guardada) return res.status(409).json({ error: 'conexion_cambiada' });
  return res.json(await vista(req.merchantId));
}));

router.delete('/', conCuidado('borrar', async (req, res) => {
  await conexiones.borrar(req.merchantId);
  return res.json(await vista(req.merchantId));
}));

export default router;
