import express, { Router, Request, Response, NextFunction } from 'express';
import { listCustomers, getCustomer, createCustomer, updateCustomer, deleteCustomer, ensurePortalToken } from '../../customerAdmin';
import { BorradoBloqueado, previaDeBorrado } from '../../customerAdmin'; // SCRUM-1868a
import {
  DOC_MAX_BYTES, DOCS_MAX_BYTES_POR_CLIENTE, listarDocumentos, subirDocumento, leerDocumento, borrarDocumento, contentDispositionAdjunto,
} from '../../customerAdmin'; // SCRUM-1005b
import { config } from '../../../../core/config/env';
import { customerCreateSchema, customerUpdateSchema } from '../../../../core/validation/schemas';
import { prisma } from '../../../../core/db/prisma';
import { cabeEnColumnaInt } from '../../../../core/validation/enteroDeColumna'; // SCRUM-1379
import { listCustomerEvents, eventosSinImporte } from '../../customerEvents.service';
import { requireRole } from '../../../../core/http/authMiddleware'; // SCRUM-55 (D2: borrado = admin)
// SCRUM-578 (CONT-05): el aviso de duplicado. La lista de campos identificadores vive en UN sitio.
import {
  buscarCoincidencias, formasBuscables, canonEmail, canonNif,
} from '../../domain/identificadoresDuplicados';

// SCRUM-312 (D1): el CSV se parsea en el SERVIDOR, con las primitivas compartidas. Antes lo
// hacia el navegador, y eso dejaba dos parseos vivos del mismo formato que ni siquiera eran
// equivalentes (el del navegador no honraba `""` ni el BOM).
import { trocearCsv } from '../../../../core/csv/csv';
import {
  decodificarCsv, proponerMapeo, importarClientes, csvDeRechazos,
  pareceXlsx, xlsxATextoCsv, // SCRUM-1022
  type Codificacion, type CampoCliente,
} from '../../domain/importarClientes.service';
// SCRUM-1905 · el importador «de cualquier Excel» (motor + ejecutar) y su cerebro, «ninguno» aquí.
import { createHash } from 'node:crypto';
import { leerFichero, analizar, planConMapeo, mapeoValido } from '../../domain/importadorClientes/motor';
import { ejecutarImportacion, type BaseDeDatos } from '../../domain/importadorClientes/ejecutar';
import { crearCerebro } from '../../../../core/cerebro/cerebro';
// SCRUM-1941 · borrar en bloque y deshacer una importación (con el criterio de SCRUM-1868).
import { idsValidos, loteValido, idsDelLote, previaEnBloque, borrarEnBloque } from '../../domain/borradoEnBloque';

import { seesOnlyOwnJobs } from '../../../../core/http/roleCapabilities'; // SCRUM-979
// SCRUM-1403 · las dos puertas de «autor o asignado», para la pestaña de documentos de la ficha.
import { whereFacturasVisibles, quienPideDe } from '../../../../core/documentos/accesoALaFactura';
import { wherePresupuestosVisibles } from '../../../../core/documentos/accesoAlPresupuesto';
import { historialDelCliente } from '../../domain/historialDelCliente'; // SCRUM-980
import { saldosPendientesPorCliente } from '../../domain/saldoPendiente'; // SCRUM-1043
import { garantiasRetenidasPorCliente } from '../../../billing/domain/garantiasRetenidas'; // SCRUM-1108
import { etiquetarSeleccion, type AccionEtiqueta } from '../../domain/etiquetadoMasivo'; // SCRUM-1059
import { historialWhatsAppDelCliente } from '../../domain/historialWhatsAppDelCliente'; // SCRUM-1062
import { crearNota, listarNotas, resolverAutor } from '../../domain/notasDelCliente'; // SCRUM-1036
import { previsualizarFusion, fusionarClientes } from '../../domain/fusionClientes'; // SCRUM-1057
import { listarSitios, crearSitio, actualizarSitio, borrarSitio } from '../../domain/sitiosDelCliente'; // SCRUM-1014
import { customerSiteCreateSchema, customerSiteUpdateSchema } from '../../../../core/validation/schemas';
import { // SCRUM-1833b · equipos del cliente
  equipoCreateSchema, equipoUpdateSchema, listarEquipos, crearEquipo, actualizarEquipo, borrarEquipo,
} from '../../customerAdmin';

const router = Router();

router.get('/', async (req, res) => {
  try {
    const search = req.query.search ? String(req.query.search) : undefined;
    // SCRUM-979: el técnico ve la cartera entera, pero su «Última visita» sale solo de SUS trabajos.
    // SCRUM-1043: el saldo es DINERO, solo para quien ve todo (admin/propietario): el técnico no lo
    // recibe aunque lo pida (`conDeuda`/`orden=saldo` se ignoran para él).
    const propio = seesOnlyOwnJobs(req.userRole);
    const customers = await listCustomers(req.merchantId, search, propio
      ? { soloTrabajosDe: req.teamMemberId ?? null }
      : { conSaldo: true, soloConDeuda: req.query.conDeuda === '1', ordenPorSaldo: req.query.orden === 'saldo' });
    res.json(customers);
  } catch (err) {
    console.error('[GET /admin/customers]', err);
    res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * GET /admin/customers/duplicados — SCRUM-578 (CONT-05, punto c).
 *
 * ¿Alguno de estos identificadores YA lo usa otro cliente de este merchant?
 *
 * 🔴 ES SOLO LECTURA Y ES UN AVISO, NO UN BLOQUEO. No impide guardar nada, y por eso vive en un
 * GET aparte en vez de dentro del POST: hay casos legítimos —marido y mujer con el mismo móvil,
 * dos comunidades del mismo administrador con el mismo email— y el que decide es el profesional.
 *
 * 🔴 SCRUM-1031 (caso A) · VA ANTES DE `/:id` DE VERDAD, no solo en el comentario. Hasta hoy el
 * comentario lo AFIRMABA pero el código registraba `/:id` primero: Express empareja por ORDEN DE
 * REGISTRO, no por especificidad, así que `/:id` capturaba `duplicados` como si fuera un id
 * (`Number('duplicados')` → `NaN` → `400 invalid_id`) y esta ruta nunca se ejecutaba. Medido en
 * staging (SCRUM-1031, 22-sep-2026) y reproducido aquí invocando el router real
 * (`tests/scrum1057-duplicados-antes-de-id.test.mjs`). Es la misma precaución que ya toma
 * `albaranes.routes.ts` con `/pendientes-facturar`.
 *
 * NO se lee la tabla entera: se pregunta por las FORMAS BUSCABLES del valor —con prefijo y sin
 * él— para que el filtro lo pueda resolver el índice. Un `findMany` sin `where` funcionaría con
 * 15 clientes y sería una bomba con 15.000.
 */
router.get('/duplicados', async (req, res) => {
  try {
    const phone = typeof req.query.phone === 'string' ? req.query.phone : null;
    const email = typeof req.query.email === 'string' ? req.query.email : null;
    const taxId = typeof req.query.taxId === 'string' ? req.query.taxId : null;
    const excluirId = Number(req.query.excluirId);

    const or: any[] = [];
    for (const forma of formasBuscables(phone)) or.push({ phone: forma });
    if (canonEmail(email)) or.push({ email: { equals: email!.trim(), mode: 'insensitive' } });
    if (canonNif(taxId)) or.push({ taxId: { equals: taxId!.trim(), mode: 'insensitive' } });
    // Sin ningún identificador que buscar no se consulta: devolver «todos» sería el peor default.
    if (or.length === 0) return res.json({ coincidencias: [] });

    const candidatos = await prisma.customer.findMany({
      where: { merchantId: req.merchantId, OR: or },
      select: { id: true, name: true, phone: true, email: true, taxId: true },
    });

    // El filtro de arriba es AMPLIO a propósito (lo que el índice sabe resolver); quien decide de
    // verdad es la comparación canónica, que es la que entiende que `+34 …` y `…` son lo mismo.
    const coincidencias = buscarCoincidencias(
      { id: Number.isNaN(excluirId) ? 0 : excluirId, phone, email, taxId },
      candidatos,
    );

    // Se devuelve el nombre para que el aviso pueda decir CON QUIÉN choca. El texto es del
    // fundador (regla 30): aquí sólo viajan los datos.
    const porId = new Map(candidatos.map((c) => [c.id, c.name]));
    res.json({
      coincidencias: coincidencias.map((c) => ({ ...c, customerName: porId.get(c.customerId) ?? null })),
    });
  } catch (err) {
    console.error('[GET /admin/customers/duplicados]', err);
    res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * POST /admin/customers/bulk-tags — SCRUM-1059 (CRM-17) · añadir/quitar una etiqueta a VARIOS
 * clientes a la vez. Un cliente que no se puede actualizar (ya la tenía, ya tiene 20, o el id no
 * es de este merchant) no tumba a los demás — se declara en `resultados`.
 *
 * NO hay «avisar a la selección»: sería un envío nuevo (J6, regla 28) y es otro ticket.
 * NO exporta: el punto 3 del ticket (exportar la selección) es su propio commit, por ser STOP.
 * `requireRole('admin')` (SCRUM-55): acción en bloque sobre datos de cliente, sin motivo de campo
 * que la lleve a `TECNICO_ALLOWED` — el default de S1 es admin-only.
 */
router.post('/bulk-tags', requireRole('admin'), async (req, res) => {
  try {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(Number) : [];
    const accion = req.body?.accion as AccionEtiqueta;
    const etiqueta = typeof req.body?.etiqueta === 'string' ? req.body.etiqueta : '';
    if (accion !== 'add' && accion !== 'remove') {
      return res.status(400).json({ error: 'accion_invalida', message: 'La acción tiene que ser "add" o "remove".' });
    }
    if (!etiqueta.trim()) {
      return res.status(400).json({ error: 'etiqueta_vacia', message: 'Escribe una etiqueta.' });
    }
    if (ids.length === 0) {
      return res.json({ actualizados: 0, resultados: [] });
    }
    const r = await etiquetarSeleccion(req.merchantId, ids, accion, etiqueta, prisma);
    return res.json(r);
  } catch (err) {
    console.error('[POST /admin/customers/bulk-tags]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) return res.status(400).json({ error: 'invalid_id' });
    const customer = await getCustomer(req.merchantId, id);
    if (!customer) return res.status(404).json({ error: 'not_found' });
    res.json(customer);
  } catch (err) {
    console.error('[GET /admin/customers/:id]', err);
    res.status(500).json({ error: 'internal_error' });
  }
});

router.post('/', async (req, res) => {
  try {
    const parsed = customerCreateSchema.parse(req.body);
    const customer = await createCustomer(req.merchantId, parsed);
    res.status(201).json(customer);
  } catch (err: any) {
    // 🔴 SCRUM-1199 · `issues`, NO `errors`. Con Zod 4 `err.errors` es `undefined` y
    // `JSON.stringify` borra la clave: el 400 salía como `{"error":"validation_error"}` a secas
    // (medido ejecutando esta ruta), y el navegador no podía decir QUÉ campo revisar.
    if (err?.name === 'ZodError') return res.status(400).json({ error: 'validation_error', details: err.issues });
    // SCRUM-576 (CONT-03): un vínculo de empresa que no se sostiene —no existe, es de otro
    // merchant, o es el propio cliente— es un dato MAL MANDADO, no un fallo del servidor. Sin
    // esta línea saldría un 500 y el log diría «internal_error» de algo que no lo es.
    if (err?.message === 'empresa_no_valida') return res.status(400).json({ error: 'empresa_no_valida' });
    console.error('[POST /admin/customers]', err);
    res.status(500).json({ error: 'internal_error' });
  }
});

// SCRUM-1138 · MISMO handler para PUT y PATCH, no dos copias.
//
// `customerUpdateSchema` ya es `customerCreateSchema.partial()` (schemas.ts:658): un PUT aquí YA
// se comporta como PATCH —campos ausentes no se tocan—, así que no hay una semántica de
// «reemplazo total» que perder al aceptar también el verbo PATCH. Es lo mismo que ya hacen
// `jobs.routes.ts`, `albaranes.routes.ts`, `partes.routes.ts` y `quoteRequests.routes.ts`: PATCH
// para una edición parcial de `/:id`.
//
// El defecto (SCRUM-1031, caso B): `jobDetailView.js:3061` manda el NIF con PATCH antes de
// emitir, y como esta ruta solo tenía PUT, Express respondía 404 y el NIF nunca se guardaba —en
// silencio, porque el `catch` del navegador solo pinta un error genérico.
async function actualizarClienteHandler(req: Request, res: Response) {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) return res.status(400).json({ error: 'invalid_id' });
    const parsed = customerUpdateSchema.parse(req.body);
    // SCRUM-1571: lo mismo que el DELETE. Sin mirar el `count`, un cliente ajeno daba 200 con `null`.
    const { count } = await updateCustomer(req.merchantId, id, parsed);
    if (count === 0) return res.status(404).json({ error: 'not_found' });
    const updated = await getCustomer(req.merchantId, id);
    // SCRUM-1571c: borrado por otra petición entre el update y esta relectura → daba 200 con `null`.
    if (!updated) return res.status(404).json({ error: 'not_found' });
    res.json(updated);
  } catch (err: any) {
    if (err?.name === 'ZodError') return res.status(400).json({ error: 'validation_error', details: err.issues }); // SCRUM-1199, ver el POST
    // SCRUM-576 (CONT-03): un vínculo de empresa que no se sostiene —no existe, es de otro
    // merchant, o es el propio cliente— es un dato MAL MANDADO, no un fallo del servidor. Sin
    // esta línea saldría un 500 y el log diría «internal_error» de algo que no lo es.
    if (err?.message === 'empresa_no_valida') return res.status(400).json({ error: 'empresa_no_valida' });
    console.error(`[${req.method} /admin/customers/:id]`, err);
    res.status(500).json({ error: 'internal_error' });
  }
}

router.put('/:id', actualizarClienteHandler);
router.patch('/:id', actualizarClienteHandler);

/**
 * SCRUM-1390e · ¿Se le puede dar a quien pregunta el enlace del portal de ESTE cliente?
 *
 * El portal (`GET /cliente/:token`) enseña TODOS los presupuestos y facturas del cliente y no mira
 * ningún rol. Con el enlace, un Técnico rodeaba la regla «ve sólo lo suyo» (fundador, SCRUM-1390
 * c.17962; medido por efecto en SCRUM-1390d c.20457). Así que se le da sólo si vería TODO lo que
 * enseña, por las MISMAS puertas que la pestaña de documentos de la ficha (SCRUM-1403): no es un
 * criterio nuevo. Quien ve todo el negocio (`null` = sin recorte) no hace ninguna consulta de más.
 *
 * Se cuentan los dos lados en vez de buscar «uno que NO sea suyo»: un `NOT` sobre `teamMemberId`
 * deja fuera las filas con `NULL` (las de la oficina), justo las que son ajenas.
 * ⚠️ El token es del CLIENTE y no caduca: lo que se añada después a ese cliente lo enseñará el mismo
 * enlace. Eso no lo cierra esta pregunta (SCRUM-1390.md, tramo 1390e).
 */
async function puedeLlevarseElPortal(req: Request, customerId: number): Promise<boolean> {
  const quien = quienPideDe(req);
  const recortePresupuestos = await wherePresupuestosVisibles(quien);
  const recorteFacturas = await whereFacturasVisibles(quien);
  if (recortePresupuestos === null && recorteFacturas === null) return true;
  const soloSusPresupuestos = recortePresupuestos ? [recortePresupuestos] : undefined;
  const soloSusFacturas = recorteFacturas ? [recorteFacturas] : undefined;
  // `where` LITERALES (los censos de tenencia y de origen leen el filtro del texto).
  const [presupuestos, suyos, facturas, suyas] = await Promise.all([
    prisma.quote.count({ where: { customerId, merchantId: req.merchantId } }),
    prisma.quote.count({ where: { customerId, merchantId: req.merchantId, AND: soloSusPresupuestos } }),
    prisma.invoice.count({ where: { customerId, merchantId: req.merchantId } }),
    prisma.invoice.count({ where: { customerId, merchantId: req.merchantId, AND: soloSusFacturas } }),
  ]);
  return presupuestos === suyos && facturas === suyas;
}

// GET /admin/customers/:id/portal-url — genera token si no existe, devuelve URL del portal
router.get('/:id/portal-url', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) return res.status(400).json({ error: 'invalid_id' });
    // SCRUM-1390e: ANTES de escribir el token. El rechazo es el de un cliente que no existe: ni
    // texto nuevo ni la pista de que este cliente tiene algo de un compañero.
    if (!(await puedeLlevarseElPortal(req, id))) return res.status(404).json({ error: 'not_found' });
    const token = await ensurePortalToken(req.merchantId, id);
    const portalUrl = `${config.PUBLIC_BASE_URL}/cliente/${token}`;
    return res.json({ portalUrl, token });
  } catch (err: any) {
    if (err.message === 'customer_not_found') return res.status(404).json({ error: 'not_found' });
    console.error('[GET /admin/customers/:id/portal-url]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * POST /admin/customers/import/preparar — PASO 1: leer el fichero y PROPONER.
 *
 * Devuelve la primera fila ya decodificada (para la pantalla «¿Se ven bien los acentos?») y el
 * mapeo propuesto con su confianza (para «Esto es lo que hemos entendido»). NO escribe nada.
 *
 * `codificacion` opcional: cuando el usuario pulsa «No, prueba de otra forma», el navegador la
 * manda y aqui se reintenta con la otra — no se adivina dos veces lo mismo.
 */
router.post('/import/preparar', requireRole('admin'), async (req, res) => {
  try {
    const base64 = String(req.body?.fichero ?? '');
    if (!base64) return res.status(400).json({ error: 'no_data', message: 'No hemos recibido ningún archivo. Vuelve a elegirlo.' });

    const bytes = Buffer.from(base64, 'base64');

    // SCRUM-1022: se mira la FIRMA del fichero, no la extensión ni un flag del cliente. Un .xlsx
    // no tiene la ambigüedad de codificación de un CSV, así que se salta `decodificarCsv` entero;
    // `trocearCsv`/`proponerMapeo` reciben el mismo shape de texto de siempre y no lo notan.
    let texto: string;
    let codificacion: Codificacion = 'utf-8';
    let alternativa: Codificacion = 'windows-1252';
    let primeraFila: string;
    if (pareceXlsx(bytes)) {
      texto = await xlsxATextoCsv(bytes);
      primeraFila = texto.split(/\r?\n/).find((l) => l.trim() !== '') ?? '';
    } else {
      const forzar = req.body?.codificacion as Codificacion | undefined;
      const d = decodificarCsv(bytes, forzar);
      ({ texto, codificacion, alternativa, primeraFila } = d);
    }

    const { cabecera } = trocearCsv(texto);
    if (cabecera.length === 0) {
      return res.status(400).json({ error: 'csv_vacio', message: 'El archivo no tiene ninguna fila.' });
    }

    return res.json({
      ok: true,
      codificacion,
      alternativa,
      primeraFila,
      columnas: proponerMapeo(cabecera),
    });
  } catch (err) {
    console.error('[POST /admin/customers/import/preparar]', err);
    return res.status(500).json({ error: 'internal_error', message: 'No hemos podido leer el archivo.' });
  }
});

// POST /admin/customers/import — importación masiva desde CSV (parseo en cliente, batch en servidor)
router.post('/import', requireRole('admin'), async (req, res) => {
  try {
    // PASO 2: el fichero otra vez + la codificacion y el mapeo YA CONFIRMADOS por el usuario.
    // Aqui no se adivina nada: si falta el mapeo, se dice.
    const base64 = String(req.body?.fichero ?? '');
    if (!base64) return res.status(400).json({ error: 'no_data', message: 'No hemos recibido ningún archivo. Vuelve a elegirlo.' });

    const mapeo = (req.body?.mapeo ?? {}) as Partial<Record<CampoCliente, number>>;
    if (mapeo.name == null) {
      return res.status(400).json({
        error: 'sin_columna_nombre',
        message: 'Dinos cuál es la columna del nombre: sin ella no podemos crear los clientes.',
      });
    }

    // SCRUM-1022: mismo criterio que en /import/preparar — la firma decide, no la extensión.
    const bytes = Buffer.from(base64, 'base64');
    const texto = pareceXlsx(bytes)
      ? await xlsxATextoCsv(bytes)
      : decodificarCsv(bytes, req.body?.codificacion as Codificacion | undefined).texto;

    // Tope de filas, como antes. El limite es del lote, no del formato.
    const { filas } = trocearCsv(texto);
    if (filas.length === 0) return res.status(400).json({ error: 'no_data', message: 'El archivo no tiene ninguna fila de datos.' });
    if (filas.length > 500) return res.status(400).json({ error: 'too_many_rows', max: 500, message: 'Este archivo tiene más de 500 filas. Divídelo en varios y súbelos de uno en uno.' });

    // TENENCIA: el merchant sale de la sesion, JAMAS del cuerpo (regla 2). Un import no puede
    // meter clientes en el merchant de otro.
    const r = await importarClientes(req.merchantId as number, texto, mapeo, prisma as unknown as BaseDeDatos);

    return res.json({
      ok: true,
      creados: r.creados,
      omitidos: r.omitidos,
      // TODAS las rechazadas, sin capar a 10: el ticket lo pide explicito y capar era el
      // defecto que tenia el importador viejo.
      rechazos: r.rechazos.map((x) => ({ fila: x.fila, motivo: x.motivo })),
      // El CSV para «Descargar las filas con errores», ya listo.
      csvRechazos: r.rechazos.length ? csvDeRechazos(r) : null,
    });
  } catch (err: any) {
    if (err?.message === 'sin_columna_nombre') {
      return res.status(400).json({
        error: 'sin_columna_nombre',
        message: 'Dinos cuál es la columna del nombre: sin ella no podemos crear los clientes.',
      });
    }
    console.error('[POST /admin/customers/import]', err);
    return res.status(500).json({ error: 'internal_error', message: 'No hemos podido importar el archivo.' });
  }
});

// ── SCRUM-1905 · el importador «de cualquier Excel»: ANALIZAR (no escribe) y EJECUTAR ──────────
// Los errores van como CÓDIGO (`error`), sin texto de pantalla: los textos los firma el fundador y
// la vista previa (S2) los pondrá con su firma. El merchant sale de la SESIÓN (regla 2).
const MAX_FILAS_IMPORTADOR = 5000;
const huellaDe = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');

router.post('/import/analizar', requireRole('admin'), async (req, res) => {
  try {
    const base64 = typeof req.body?.fichero === 'string' ? req.body.fichero : '';
    if (!base64) return res.status(400).json({ error: 'sin_fichero' });
    const bytes = Buffer.from(base64, 'base64');
    const tabla = await leerFichero(bytes, req.body?.codificacion as Codificacion | undefined);
    if (tabla.filas.length === 0) return res.status(400).json({ error: 'fichero_vacio' });
    if (tabla.filas.length > MAX_FILAS_IMPORTADOR) return res.status(400).json({ error: 'demasiadas_filas', max: MAX_FILAS_IMPORTADOR });
    // Ampliación (orquestador, 3-dic): con `mapeo` (y `excluidas`) la vista previa RECALCULA el plan
    // tras cada reasignación. Mismas comprobaciones que /ejecutar, y tampoco aquí se escribe nada.
    if (req.body?.mapeo !== undefined) {
      const mapeo = req.body.mapeo;
      if (!mapeoValido(tabla, mapeo)) return res.status(400).json({ error: 'mapeo_no_valido' });
      const excluidas = req.body?.excluidas ?? [];
      if (!Array.isArray(excluidas) || !excluidas.every((n) => Number.isInteger(n))) {
        return res.status(400).json({ error: 'excluidas_no_validas' });
      }
      const plan = planConMapeo(tabla, { filaCabecera: mapeo.filaCabecera ?? null, columnas: mapeo.columnas }, excluidas);
      return res.json({ ok: true, huella: huellaDe(bytes), codificacion: tabla.codificacion, ...plan });
    }
    // En producción el cerebro es «ninguno»: el camino sin IA ES el producto (SCRUM-1879 c.23091).
    const plan = await analizar(tabla, { cerebro: crearCerebro() });
    return res.json({ ok: true, huella: huellaDe(bytes), codificacion: tabla.codificacion, ...plan });
  } catch (err) {
    console.error('[POST /admin/customers/import/analizar]', (err as Error)?.message ?? err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

router.post('/import/ejecutar', requireRole('admin'), async (req, res) => {
  try {
    const base64 = typeof req.body?.fichero === 'string' ? req.body.fichero : '';
    if (!base64) return res.status(400).json({ error: 'sin_fichero' });
    const bytes = Buffer.from(base64, 'base64');
    // La huella ata la ejecución al fichero que la persona VIO en la vista previa.
    if (req.body?.huella !== huellaDe(bytes)) return res.status(409).json({ error: 'fichero_distinto' });
    const tabla = await leerFichero(bytes, req.body?.codificacion as Codificacion | undefined);
    if (tabla.filas.length > MAX_FILAS_IMPORTADOR) return res.status(400).json({ error: 'demasiadas_filas', max: MAX_FILAS_IMPORTADOR });
    const mapeo = req.body?.mapeo;
    if (!mapeoValido(tabla, mapeo)) return res.status(400).json({ error: 'mapeo_no_valido' });
    const excluidas = req.body?.excluidas ?? [];
    if (!Array.isArray(excluidas) || !excluidas.every((n) => Number.isInteger(n))) {
      return res.status(400).json({ error: 'excluidas_no_validas' });
    }
    const plan = planConMapeo(tabla, { filaCabecera: mapeo.filaCabecera ?? null, columnas: mapeo.columnas }, excluidas);
    const r = await ejecutarImportacion(req.merchantId as number, plan, prisma as unknown as BaseDeDatos);
    return res.json({ ok: true, ...r });
  } catch (err) {
    console.error('[POST /admin/customers/import/ejecutar]', (err as Error)?.message ?? err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// ── SCRUM-1941 · BORRAR EN BLOQUE y DESHACER UNA IMPORTACIÓN ────────────────────────────────────
// Las cuatro, `requireRole('admin')` como el borrado de uno (SCRUM-55 D2). La previa NO escribe; el
// borrado recorre la lista con `borrarEnBloque` (una transacción por cliente) y dice qué pasó con
// cada uno. Un cliente en uso (SCRUM-1868: facturas, presupuestos, trabajos, partes, mantenimientos)
// se queda. El comercio sale de la SESIÓN (regla 2); el servidor contesta códigos (regla 39).
router.post('/borrado-en-bloque/previa', requireRole('admin'), async (req, res) => {
  try {
    const ids = idsValidos(req.body?.ids);
    if (!ids) return res.status(400).json({ error: 'ids_no_validos' });
    return res.json(await previaEnBloque(req.merchantId as number, ids));
  } catch (err) {
    console.error('[POST /admin/customers/borrado-en-bloque/previa]', (err as Error)?.message ?? err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

router.post('/borrado-en-bloque', requireRole('admin'), async (req, res) => {
  try {
    const ids = idsValidos(req.body?.ids);
    if (!ids) return res.status(400).json({ error: 'ids_no_validos' });
    return res.json(await borrarEnBloque(req.merchantId as number, ids));
  } catch (err) {
    console.error('[POST /admin/customers/borrado-en-bloque]', (err as Error)?.message ?? err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

router.get('/import/lote/:lote/previa', requireRole('admin'), async (req, res) => {
  try {
    if (!loteValido(req.params.lote)) return res.status(400).json({ error: 'lote_no_valido' });
    const ids = await idsDelLote(req.merchantId as number, req.params.lote);
    if (ids.length === 0) return res.status(404).json({ error: 'not_found' });
    return res.json(await previaEnBloque(req.merchantId as number, ids));
  } catch (err) {
    console.error('[GET /admin/customers/import/lote/:lote/previa]', (err as Error)?.message ?? err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

router.post('/import/lote/:lote/deshacer', requireRole('admin'), async (req, res) => {
  try {
    if (!loteValido(req.params.lote)) return res.status(400).json({ error: 'lote_no_valido' });
    const ids = await idsDelLote(req.merchantId as number, req.params.lote);
    if (ids.length === 0) return res.status(404).json({ error: 'not_found' });
    return res.json(await borrarEnBloque(req.merchantId as number, ids));
  } catch (err) {
    console.error('[POST /admin/customers/import/lote/:lote/deshacer]', (err as Error)?.message ?? err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * GET /admin/customers/:id/historial — SCRUM-980 · el historial de TRABAJO del cliente (hermana de
 * `/detail`, que trae presupuestos y facturas). `?despuesDe=<jobId>` pide la página siguiente.
 * La lógica, con su tenencia y el recorte del técnico, vive en `historialDelCliente`.
 */
router.get('/:id/historial', async (req: any, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id) || id <= 0) return res.status(400).json({ error: 'invalid_id' });
    const despuesDe = req.query.despuesDe === undefined ? null : Number(req.query.despuesDe);
    if (despuesDe !== null && (!cabeEnColumnaInt(despuesDe) || despuesDe <= 0)) {
      return res.status(400).json({ error: 'invalid_cursor' });
    }
    const opciones: { despuesDe: number | null; soloTrabajosDe?: number | null } = { despuesDe };
    if (seesOnlyOwnJobs(req.userRole)) opciones.soloTrabajosDe = req.teamMemberId ?? null;
    const historial = await historialDelCliente(req.merchantId, id, opciones);
    if (!historial) return res.status(404).json({ error: 'not_found' });
    return res.json(historial);
  } catch (err) {
    console.error('[GET /admin/customers/:id/historial]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * GET /admin/customers/:id/whatsapp — SCRUM-1062 (CRM-19) · qué WhatsApp se le han enviado al
 * cliente y en qué estado. Hermana de `/historial`: SOLO LECTURA, `?despuesDe=<id>` pide la
 * página siguiente. No enseña texto de conversación (no se guarda) y no toca el canal (J2).
 *
 * SCRUM-55 (S1, default): a diferencia de `/historial` (los TRABAJOS del cliente, que sí es
 * campo — SCRUM-980), esto es el registro de ENVÍOS/entregas de WhatsApp — más cerca de
 * facturación/comunicación que de la visita en obra. Sin un "por qué de campo" explícito no se
 * inventa el permiso (TECNICO_ALLOWED exige motivo, no es un trámite): se queda en el default,
 * Admin-only.
 */
router.get('/:id/whatsapp', requireRole('admin'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id) || id <= 0) return res.status(400).json({ error: 'invalid_id' });
    const despuesDe = req.query.despuesDe === undefined ? null : Number(req.query.despuesDe);
    if (despuesDe !== null && (!cabeEnColumnaInt(despuesDe) || despuesDe <= 0)) {
      return res.status(400).json({ error: 'invalid_cursor' });
    }
    const historial = await historialWhatsAppDelCliente(req.merchantId, id, { despuesDe });
    if (!historial) return res.status(404).json({ error: 'not_found' });
    return res.json(historial);
  } catch (err) {
    console.error('[GET /admin/customers/:id/whatsapp]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * GET /admin/customers/:id/notes — SCRUM-1036 (CRM-08) · las notas del cliente, de la más nueva a
 * la más antigua, con la «Nota fija» (el texto heredado de `Customer.notes`) al final.
 *
 * SCRUM-55 (S1, default): sin motivo de campo declarado, Admin-only — mismo criterio que
 * `/whatsapp` (registro/anotación, no la visita en sí).
 */
router.get('/:id/notes', requireRole('admin'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id) || id <= 0) return res.status(400).json({ error: 'invalid_id' });
    const notas = await listarNotas(req.merchantId, id);
    if (!notas) return res.status(404).json({ error: 'not_found' });
    return res.json({ notas });
  } catch (err) {
    console.error('[GET /admin/customers/:id/notes]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * POST /admin/customers/:id/notes — SCRUM-1036 (CRM-08) · añade una nota. El autor se resuelve de
 * la SESIÓN (nunca del cuerpo) y se congela como texto en el momento de escribir.
 */
router.post('/:id/notes', requireRole('admin'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id) || id <= 0) return res.status(400).json({ error: 'invalid_id' });
    const texto = typeof req.body?.texto === 'string' ? req.body.texto : '';
    const autor = await resolverAutor(req.merchantId, req.teamMemberId ?? null);
    const nota = await crearNota(req.merchantId, id, texto, autor);
    return res.status(201).json({
      id: nota.id, texto: nota.title, fecha: nota.createdAt, autor: autor.authorName, esFija: false,
    });
  } catch (err: any) {
    if (err?.message === 'nota_vacia') {
      return res.status(400).json({ error: 'nota_vacia', message: 'Escribe algo antes de guardar la nota.' });
    }
    if (err?.message === 'customer_not_found') return res.status(404).json({ error: 'not_found' });
    console.error('[POST /admin/customers/:id/notes]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * GET /admin/customers/:id/sites — SCRUM-1014 (CRM) · la agenda de sitios del cliente.
 * Sólo lista: elegir uno para un documento es una acción del profesional en OTRA pantalla
 * (P2/DOC-12 intacto — nada de aquí escribe `shippingAddress`).
 */
router.get('/:id/sites', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id) || id <= 0) return res.status(400).json({ error: 'invalid_id' });
    const sitios = await listarSitios(req.merchantId, id);
    if (!sitios) return res.status(404).json({ error: 'not_found' });
    return res.json({ sitios });
  } catch (err) {
    console.error('[GET /admin/customers/:id/sites]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// POST /admin/customers/:id/sites — SCRUM-1014 · añade un sitio a la agenda del cliente.
router.post('/:id/sites', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id) || id <= 0) return res.status(400).json({ error: 'invalid_id' });
    const parsed = customerSiteCreateSchema.parse(req.body);
    const sitio = await crearSitio(req.merchantId, id, parsed);
    if (!sitio) return res.status(404).json({ error: 'not_found' });
    return res.status(201).json({ sitio });
  } catch (err: any) {
    if (err?.name === 'ZodError') return res.status(400).json({ error: 'invalid_body', details: err.issues });
    console.error('[POST /admin/customers/:id/sites]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// PUT /admin/customers/:id/sites/:siteId — SCRUM-1014 · edita un sitio existente.
router.put('/:id/sites/:siteId', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const siteId = Number(req.params.siteId);
    if (!cabeEnColumnaInt(id) || id <= 0 || !cabeEnColumnaInt(siteId) || siteId <= 0) {
      return res.status(400).json({ error: 'invalid_id' });
    }
    const parsed = customerSiteUpdateSchema.parse(req.body);
    const sitio = await actualizarSitio(req.merchantId, id, siteId, parsed);
    if (!sitio) return res.status(404).json({ error: 'not_found' });
    return res.json({ sitio });
  } catch (err: any) {
    if (err?.name === 'ZodError') return res.status(400).json({ error: 'invalid_body', details: err.issues });
    console.error('[PUT /admin/customers/:id/sites/:siteId]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * DELETE /admin/customers/:id/sites/:siteId — SCRUM-1014. Sin `requireRole('admin')`: es la
 * agenda de direcciones, no un dato fiscal ni de facturación — mismo nivel que crear/editar un
 * sitio, arriba, y que el alta del propio cliente (`POST /admin/customers`).
 */
router.delete('/:id/sites/:siteId', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const siteId = Number(req.params.siteId);
    if (!cabeEnColumnaInt(id) || id <= 0 || !cabeEnColumnaInt(siteId) || siteId <= 0) {
      return res.status(400).json({ error: 'invalid_id' });
    }
    const borrado = await borrarSitio(req.merchantId, id, siteId);
    if (!borrado) return res.status(404).json({ error: 'not_found' });
    return res.status(204).send();
  } catch (err) {
    console.error('[DELETE /admin/customers/:id/sites/:siteId]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// ═══════════════════════════════════════════════════════════════════════════════════════════
// SCRUM-1833b · EQUIPOS DEL CLIENTE. La lógica vive en `customerAdmin.ts`; aquí, la forma HTTP.
// Contestan CÓDIGOS, ninguna frase (los textos de la pestaña son 1833c, firmados en c.22811).
// Ver, crear y editar: también el técnico (declaradas en `adminRouteDeclarations.ts`). BORRAR un
// equipo, solo admin (decisión del fundador, SCRUM-1833 c.22811 P4 ✅, como Documentos).
// ═══════════════════════════════════════════════════════════════════════════════════════════

/** Los dos ids de la URL, o `null` si alguno no cabe en la columna. */
function idsDeEquipo(req: Request): { id: number; equipoId: number } | null {
  const id = Number(req.params.id);
  const equipoId = Number(req.params.equipoId);
  if (!cabeEnColumnaInt(id) || id <= 0 || !cabeEnColumnaInt(equipoId) || equipoId <= 0) return null;
  return { id, equipoId };
}

router.get('/:id/equipos', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id) || id <= 0) return res.status(400).json({ error: 'invalid_id' });
    const equipos = await listarEquipos(req.merchantId, id);
    if (!equipos) return res.status(404).json({ error: 'not_found' });
    return res.json({ equipos });
  } catch (err) {
    console.error('[GET /admin/customers/:id/equipos]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

router.post('/:id/equipos', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id) || id <= 0) return res.status(400).json({ error: 'invalid_id' });
    const parsed = equipoCreateSchema.parse(req.body);
    const equipo = await crearEquipo(req.merchantId, id, parsed);
    if (!equipo) return res.status(404).json({ error: 'not_found' });
    return res.status(201).json({ equipo });
  } catch (err: any) {
    if (err?.name === 'ZodError') return res.status(400).json({ error: 'invalid_body', details: err.issues });
    console.error('[POST /admin/customers/:id/equipos]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

router.put('/:id/equipos/:equipoId', async (req, res) => {
  try {
    const ids = idsDeEquipo(req);
    if (!ids) return res.status(400).json({ error: 'invalid_id' });
    const parsed = equipoUpdateSchema.parse(req.body);
    const equipo = await actualizarEquipo(req.merchantId, ids.id, ids.equipoId, parsed);
    if (!equipo) return res.status(404).json({ error: 'not_found' });
    return res.json({ equipo });
  } catch (err: any) {
    if (err?.name === 'ZodError') return res.status(400).json({ error: 'invalid_body', details: err.issues });
    console.error('[PUT /admin/customers/:id/equipos/:equipoId]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

router.delete('/:id/equipos/:equipoId', requireRole('admin'), async (req, res) => {
  try {
    const ids = idsDeEquipo(req);
    if (!ids) return res.status(400).json({ error: 'invalid_id' });
    const borrado = await borrarEquipo(req.merchantId, ids.id, ids.equipoId);
    if (!borrado) return res.status(404).json({ error: 'not_found' });
    return res.status(204).send();
  } catch (err) {
    console.error('[DELETE /admin/customers/:id/equipos/:equipoId]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// ═══════════════════════════════════════════════════════════════════════════════════════════
// SCRUM-1005b · DOCUMENTOS ADJUNTOS DEL CLIENTE. La lógica, los topes y los formatos viven en
// `customerAdmin.ts` (decisión del fundador, SCRUM-1005 c.22140). Aquí, la forma HTTP.
// Contestan CÓDIGOS (`FORMATO_NO_ADMITIDO`, `FICHERO_DEMASIADO_GRANDE`, `TOPE_DEL_CLIENTE`…),
// ninguna frase: los textos los firma el fundador con la pestaña (regla 39, 1005c).
// Ver y subir, sin `requireRole`, al mismo nivel que la agenda de sitios de arriba: el operario en la
// obra es quien necesita el boletín o el plano (declaradas en `adminRouteDeclarations.ts`). BORRAR un
// documento, solo admin (decisión del fundador, SCRUM-1005 c.22192): un documento borrado por error en
// la obra no se recupera. Borrar el CLIENTE sigue siendo de admin (`DELETE /:id`).
// ═══════════════════════════════════════════════════════════════════════════════════════════

/** Los dos ids de la ruta, o `null` si alguno no cabe en la columna. */
function idsDeDocumento(req: Request): { id: number; docId: number | null } | null {
  const id = Number(req.params.id);
  if (!cabeEnColumnaInt(id) || id <= 0) return null;
  if (req.params.docId === undefined) return { id, docId: null };
  const docId = Number(req.params.docId);
  if (!cabeEnColumnaInt(docId) || docId <= 0) return null;
  return { id, docId };
}

// GET /admin/customers/:id/documentos — la lista, SIN bytes.
router.get('/:id/documentos', async (req, res) => {
  try {
    const ids = idsDeDocumento(req);
    if (!ids) return res.status(400).json({ error: 'invalid_id' });
    const documentos = await listarDocumentos(req.merchantId, ids.id);
    if (!documentos) return res.status(404).json({ error: 'not_found' });
    // SCRUM-1005d · los topes en BYTES, de las constantes: la pestaña pinta «{mb}» (c.22192) sin escribir la cifra.
    return res.json({ documentos, limites: { porFichero: DOC_MAX_BYTES, porCliente: DOCS_MAX_BYTES_POR_CLIENTE } });
  } catch (err) {
    console.error('[GET /admin/customers/:id/documentos]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * El cuerpo llega en BINARIO (`Content-Type` = el formato del fichero, nombre en la cabecera
 * `X-Nombre-Fichero`, codificado con `encodeURIComponent`). El parser global de `src/app.ts` es
 * `express.json` de 2 MB y no lee estos tipos; por eso el tope lo pone este `express.raw`,
 * derivado de la constante, y un cuerpo que lo pasa contesta el código del tope y no el 413
 * genérico de Express.
 */
const leerCuerpoDocumento = express.raw({ type: () => true, limit: DOC_MAX_BYTES });
function cuerpoDocumento(req: Request, res: Response, next: NextFunction) {
  leerCuerpoDocumento(req, res, (err?: any) => {
    if (!err) return next();
    if (err.type === 'entity.too.large') return res.status(413).json({ error: 'FICHERO_DEMASIADO_GRANDE' });
    return res.status(400).json({ error: 'CUERPO_ILEGIBLE' });
  });
}

// POST /admin/customers/:id/documentos — sube uno. 201 creado · 200 si ya estaba (idempotente).
router.post('/:id/documentos', cuerpoDocumento, async (req, res) => {
  try {
    const ids = idsDeDocumento(req);
    if (!ids) return res.status(400).json({ error: 'invalid_id' });
    const mime = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
    const bytes = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    const r = await subirDocumento(req.merchantId, ids.id, { mime, nombre: req.headers['x-nombre-fichero'], bytes });
    if (!r.ok) return res.status(r.status).json({ error: r.status === 404 ? 'not_found' : r.error });
    return res.status(r.creado ? 201 : 200).json(r.creado ? { documento: r.documento } : { already: true, documento: r.documento });
  } catch (err) {
    console.error('[POST /admin/customers/:id/documentos]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// GET /admin/customers/:id/documentos/:docId — la descarga. Siempre como ADJUNTO y con
// `nosniff`: el navegador no lo abre en nuestro dominio ni adivina otro tipo.
router.get('/:id/documentos/:docId', async (req, res) => {
  try {
    const ids = idsDeDocumento(req);
    if (!ids || ids.docId === null) return res.status(400).json({ error: 'invalid_id' });
    const doc = await leerDocumento(req.merchantId, ids.id, ids.docId);
    if (!doc || !doc.data) return res.status(404).json({ error: 'not_found' });
    const bytes = Buffer.from(doc.data);
    res.setHeader('Content-Type', doc.mime || 'application/octet-stream');
    res.setHeader('Content-Disposition', contentDispositionAdjunto(doc.fileName || `${doc.id}`));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Content-Length', String(bytes.length));
    return res.end(bytes);
  } catch (err) {
    console.error('[GET /admin/customers/:id/documentos/:docId]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// DELETE /admin/customers/:id/documentos/:docId — borra uno. 404 si no es de este cliente/comercio.
router.delete('/:id/documentos/:docId', requireRole('admin'), async (req, res) => {
  try {
    const ids = idsDeDocumento(req);
    if (!ids || ids.docId === null) return res.status(400).json({ error: 'invalid_id' });
    const borrado = await borrarDocumento(req.merchantId, ids.id, ids.docId);
    if (!borrado) return res.status(404).json({ error: 'not_found' });
    return res.status(204).send();
  } catch (err) {
    console.error('[DELETE /admin/customers/:id/documentos/:docId]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// GET /admin/customers/:id/detail — vista 360: historial completo del cliente
router.get('/:id/detail', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) return res.status(400).json({ error: 'invalid_id' });

    const customer = await prisma.customer.findFirst({
      where: { id, merchantId: req.merchantId },
      // SCRUM-590 (CONT-19): `mobile` también aquí — este `select` es distinto del de
      // `customerAdmin.ts` y alimenta la ficha 360. Sin él, la ficha enseñaría el fijo y
      // callaría el número por el que de verdad se le escribe al cliente.
      // SCRUM-983: y los seis con los que el modal «Editar» de la ficha RELLENA sus controles. Sin
      // ellos el modal los pintaba vacíos y, al guardar sólo la nota, los BORRABA (medido en
      // staging el 21-sep-2026). Lo vigila `tests/scrum983-la-ficha-360-carga-lo-que-edita`.
      select: {
        id: true, name: true, phone: true, mobile: true, email: true, notes: true, portalToken: true, createdAt: true, waOptOut: true,
        taxId: true,
        legalName: true,
        companyId: true,
        contactKind: true,
        tipoDestinatario: true,
        billingPeriodicity: true,
        // SCRUM-1033: la cabecera de la ficha 360 enseña etiquetas, dirección y referencia interna.
        tags: true,
        billingAddress: true,
        billingCity: true,
        billingPostalCode: true,
        billingProvince: true,
        billingCountry: true,
        internalRef: true,
      },
    });
    if (!customer) return res.status(404).json({ error: 'not_found' });

    // SCRUM-1403 · la pestaña de documentos de la ficha pasa por las MISMAS puertas que las listas
    // de presupuestos y de facturas: un Técnico ve aquí los suyos (autor, asignado o Trabajo) y el
    // admin, todos (`null` = sin recorte, el `where` sale como salía). La ficha del cliente se le
    // sigue abriendo entera: lo que se recorta son los documentos ajenos, no el cliente.
    // Las CIFRAS (`stats`) y los eventos con importe, más abajo (SCRUM-1403b).
    const quien = quienPideDe(req);
    const [recortePresupuestos, recorteFacturas] = await Promise.all([
      wherePresupuestosVisibles(quien), whereFacturasVisibles(quien),
    ]);
    // Van como `AND: [...]` dentro de un `where` LITERAL (los censos de tenencia y de origen leen el
    // filtro del texto: un `...spread` los deja ciegos). `undefined` = Prisma no recibe el `AND`:
    // la consulta de quien ve todo el negocio es la de siempre.
    const soloSusPresupuestos = recortePresupuestos ? [recortePresupuestos] : undefined;
    const soloSusFacturas = recorteFacturas ? [recorteFacturas] : undefined;

    // SCRUM-1035 · las CIFRAS (`stats`) se agregan en la base sobre TODOS los documentos del cliente;
    // las listas de abajo siguen en 20 (son la pestaña de documentos, no las cifras). Solo lectura.
    const [quotes, invoices, expenses, events, totalQuotes, acceptedQuotes, facturado, cobrado, pendiente, garantias] = await Promise.all([
      prisma.quote.findMany({
        where: { customerId: id, merchantId: req.merchantId, AND: soloSusPresupuestos },
        orderBy: { createdAt: 'desc' },
        take: 20,
        select: { id: true, quoteNumber: true, status: true, total: true, currency: true, createdAt: true, acceptedAt: true },
      }),
      prisma.invoice.findMany({
        where: { customerId: id, merchantId: req.merchantId, AND: soloSusFacturas },
        orderBy: { createdAt: 'desc' },
        take: 20,
        select: { id: true, number: true, status: true, total: true, currency: true, createdAt: true, paidAt: true, pdfUrl: true },
      }),
      prisma.expense.aggregate({
        where: { merchantId: req.merchantId, quote: { customerId: id } },
        _sum: { amount: true },
      }),
      listCustomerEvents(req.merchantId, id, 50),
      // `where` LITERALES a propósito: los censos de tenencia (SCRUM-289/348) leen el filtro del texto.
      prisma.quote.count({ where: { customerId: id, merchantId: req.merchantId } }),
      prisma.quote.count({ where: { customerId: id, merchantId: req.merchantId, status: 'accepted' } }),
      prisma.invoice.aggregate({ where: { customerId: id, merchantId: req.merchantId }, _sum: { total: true } }),
      prisma.invoice.aggregate({ where: { customerId: id, merchantId: req.merchantId, status: 'paid' }, _sum: { total: true } }),
      saldosPendientesPorCliente(req.merchantId, [id]), // SCRUM-1043: la MISMA suma que la lista «quién me debe»
      // SCRUM-1108: la garantía retenida es DINERO — mismo criterio que el saldo de la lista (SCRUM-1043):
      // el técnico no la recibe. Aparte de `totalPending` (facturas `pending`), nunca sumada dentro.
      seesOnlyOwnJobs(req.userRole) ? null : garantiasRetenidasPorCliente(req.merchantId, [id]),
    ]);

    const totalBilled = Number(facturado._sum.total ?? 0);
    const totalPaid   = Number(cobrado._sum.total ?? 0);
    // SCRUM-1390e: el enlace que `portal-url` le niega no se le sirve aquí en crudo. Para él sale
    // como un cliente sin token, que es un estado que la ficha ya pinta (pide el enlace al pulsar).
    if (customer.portalToken && !(await puedeLlevarseElPortal(req, id))) customer.portalToken = null;
    const portalUrl   = customer.portalToken
      ? `${config.PUBLIC_BASE_URL}/cliente/${customer.portalToken}`
      : null;

    // SCRUM-1403b · las cinco cifras de dinero son el panel del negocio repartido por cliente: mismo
    // criterio que el saldo (SCRUM-1043) y la garantía (SCRUM-1108), el técnico no las recibe. Y los
    // eventos que llevan el importe en el texto le llegan sin él. Decisión del fundador, SCRUM-1403
    // c.20375 (salida 1 y «sin el texto del detalle»). La ficha no pinta la tarjeta de una cifra ausente.
    const sinDinero = seesOnlyOwnJobs(req.userRole);

    return res.json({
      customer: { ...customer, portalUrl },
      quotes,
      invoices,
      events: sinDinero ? eventosSinImporte(events) : events,
      stats: {
        totalQuotes,
        acceptedQuotes,
        // SCRUM-1035 · `totalPending` es lo que el cliente debe (facturas `pending`): la misma cifra que la
        // ficha sumaba en el navegador sobre 20 filas. SCRUM-1043 (la lista «quién me debe») reutiliza este cálculo.
        ...(sinDinero ? {} : {
          totalBilled,
          totalPaid,
          totalPending: pendiente.get(id)?.total ?? 0,
          totalExpenses: Number(expenses._sum.amount ?? 0),
          profit: totalPaid - Number(expenses._sum.amount ?? 0),
        }),
        pendingCount: pendiente.get(id)?.count ?? 0,
        // SCRUM-1108 · ausente = no tiene (ausente no es cero). `aviso` = ya se puede reclamar y sigue sin cobrar.
        ...(garantias?.has(id) ? { garantiaRetenida: garantias.get(id)! } : {}),
      },
    });
  } catch (err) {
    console.error('[GET /admin/customers/:id/detail]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// SCRUM-1868a · GET /admin/customers/:id/borrado-previa — la LECTURA del modal «Eliminar cliente»: qué
// se borraría y si algo lo impide, SIN escribir nada. Mismo contador que el DELETE de abajo
// (`contarLoQueSeBorra`), así que no pueden discrepar. Admin, como el borrado (SCRUM-55 D2).
router.get('/:id/borrado-previa', requireRole('admin'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) return res.status(400).json({ error: 'invalid_id' });
    const previa = await previaDeBorrado(req.merchantId, id);
    if (!previa) return res.status(404).json({ error: 'not_found' });
    return res.json(previa);
  } catch (err) {
    console.error('[GET /admin/customers/:id/borrado-previa]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// SCRUM-55 (D2 del fundador): borrado DURO (`customer.deleteMany`) e irreversible,
// que además arrastra el historial del cliente → admin. AA1.4 lo lista como stop
// condition ("datos de clientes: export/borrado").
router.delete('/:id', requireRole('admin'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) return res.status(400).json({ error: 'invalid_id' }); // SCRUM-1456: `1.5` borraba el 1
    // SCRUM-1571: un cliente de otro comercio (o que no existe) no casa el `where` y el borrado toca
    // 0 filas. Contestar 204 ahí afirmaba un borrado que no hubo; se contesta lo mismo que `GET /:id`.
    const { count } = await deleteCustomer(req.merchantId, id);
    if (count === 0) return res.status(404).json({ error: 'not_found' });
    res.status(204).send();
  } catch (err) {
    // SCRUM-1868a · con presupuestos o facturas no se borra: 409 con el motivo y la cuenta, como la
    // fusión. Antes, la FK RESTRICT de `quotes`/`invoices` daba un 500. Códigos, nunca frases (regla 39).
    if (err instanceof BorradoBloqueado) {
      return res.status(409).json({ error: err.motivos[0], motivos: err.motivos, cuenta: err.cuenta });
    }
    console.error('[DELETE /admin/customers/:id]', err);
    res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * GET /admin/customers/:id/fusion-preview?con=<id> — SCRUM-1057 (CRM-16) · qué se conserva (el
 * principal, `:id`) y qué se movería (aceptación 2), SIN escribir nada. `requireRole('admin')`:
 * operación destructiva, GO del fundador (22-sep-2026, citado en el ticket).
 */
router.get('/:id/fusion-preview', requireRole('admin'), async (req, res) => {
  try {
    const principalId = Number(req.params.id);
    const fusionadoId = Number(req.query.con);
    if (!cabeEnColumnaInt(principalId) || principalId <= 0 || !cabeEnColumnaInt(fusionadoId) || fusionadoId <= 0) {
      return res.status(400).json({ error: 'invalid_id' });
    }
    const preview = await previsualizarFusion(req.merchantId, principalId, fusionadoId);
    return res.json(preview);
  } catch (err) {
    console.error('[GET /admin/customers/:id/fusion-preview]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * POST /admin/customers/:id/fusionar — SCRUM-1057 (CRM-16) · ejecuta la fusión: `:id` es el
 * PRINCIPAL (lo que se conserva), `{ con }` es el que desaparece. Transaccional (aceptación 4).
 * `requireRole('admin')`: operación destructiva, GO del fundador citado arriba.
 */
router.post('/:id/fusionar', requireRole('admin'), async (req, res) => {
  try {
    const principalId = Number(req.params.id);
    const fusionadoId = Number(req.body?.con);
    if (!cabeEnColumnaInt(principalId) || principalId <= 0 || !cabeEnColumnaInt(fusionadoId) || fusionadoId <= 0) {
      return res.status(400).json({ error: 'invalid_id' });
    }
    const resultado = await fusionarClientes(req.merchantId, principalId, fusionadoId);
    return res.json(resultado);
  } catch (err: any) {
    const motivo = String(err?.message || '');
    if (motivo === 'mismo_cliente' || motivo === 'cliente_no_encontrado' || motivo === 'factura_emitida') {
      return res.status(409).json({ error: motivo });
    }
    console.error('[POST /admin/customers/:id/fusionar]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

export default router;
