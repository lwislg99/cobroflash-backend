import { cabeEnColumnaInt } from '../../../../core/validation/enteroDeColumna'; // SCRUM-1379
import { Router } from 'express';
import {
  listExpenses, getExpense, createExpense, updateExpense, deleteExpense,
  getExpenseSummary, getQuoteMargin, EXPENSE_CATEGORIES, ExpenseRefError, ExpenseCategoryError,
  queFueDelNif, // SCRUM-937
} from '../../domain/expenses.service';
import { requireRole } from '../../../../core/http/authMiddleware';
import { prisma } from '../../../../core/db/prisma';
// SCRUM-324 (E3) · la regla fiscal vive en el dominio, no en cada pantalla que da de alta un gasto.
import { clasificarJustificante } from '../../domain/justificante';
// SCRUM-912 · leer la foto del ticket. Gemini directo: sin respaldo con Claude (ver el dominio).
import { isGeminiConfigured } from '../../../../integrations/gemini';
import { hitRateLimit } from '../../../../core/http/rateLimit';
import {
  parsearImagen, leerTicket, LECTURAS_TICKET_POR_DIA, hoyDelComercio, corteDeCuota, ERROR_POR_CORTE,
} from '../../domain/lecturaTicket';
import { zonaDelMerchant } from '../../../../core/zonaDelMerchant';
import { leerRetencionPracticada } from '../../domain/retencionPracticadaEntrada'; // SCRUM-1721
import { puedeVerElGasto, destinoPermitido, puedeTocarSuGasto } from '../../domain/accesoAlGasto'; // SCRUM-1898
import { seesAllJobs } from '../../../../core/http/roleCapabilities'; // SCRUM-1898 · SCRUM-164: sin gate de rol a mano

const router = Router();

// SCRUM-107 (D del fundador): este router se PARTE POR VERBO, no se cierra en bloque.
// Crear un gasto es trabajo de campo (compra un codo de 12 € en el almacén y lo registra
// desde la furgoneta; cerrarlo le obliga a llamar al jefe). Leer el conjunto NO lo es:
// la lista completa, los totales del mes y el margen por presupuesto son economía del
// negocio. De ahí que POST y /categories queden abiertos y la lista, los totales y el
// margen vayan a admin.
//
// SCRUM-1898 (decisión del fundador c.23115) · PUT y DELETE ya NO son solo admin. Eran admin
// por un motivo que dejó de ser cierto en SCRUM-109: la autoría SÍ existe (`teamMemberId`, lo
// escribe el alta con el de la sesión). Ahora el técnico corrige o borra SU gasto —solo el
// suyo— MIENTRAS NO ESTÉ VALORADO (`puedeTocarSuGasto`, `accesoAlGasto.ts`). El de un
// compañero, el del jefe, el valorado o el que no se puede medir siguen dándole el 403 de
// siempre, con el mismo cuerpo que `requireRole('admin')`. El admin, como estaba.
// Y la FOTO se le abre con el candado del trabajo del gasto, igual que la lista
// `GET /admin/jobs/:id/gastos` (SCRUM-370): ver la foto no puede ser más que ver la fila.

// SCRUM-135: referencia a una cotización/proveedor que no es de este merchant → 400, no 500.
// Es entrada inválida, no un fallo del servidor. El mensaje NO distingue "no existe" de "no
// es tuya" (ver assertRefsOwned): con el selector de Trabajos esto ya no debería verse nunca
// desde la UI — queda como red para llamadas directas al endpoint.
function refErrorBody(err: ExpenseRefError) {
  return {
    ok: false,
    error: err.code,
    // SCRUM-1898 · `job_not_found` dice lo mismo que `quote_not_found`: los dos son «ese trabajo».
    message: err.code === 'quote_not_found' || err.code === 'job_not_found'
      ? 'Ese trabajo no existe en tu cuenta.'
      : 'Ese proveedor no existe en tu cuenta.',
  };
}

// SCRUM-1898 · el 403 de quien no puede tocar un gasto: EL MISMO cuerpo que daba `requireRole('admin')`
// cuando PUT/DELETE eran solo admin. Para el técnico, nada cambia salvo en su propio gasto sin valorar.
function prohibido(res: any) {
  return res.status(403).json({ error: 'forbidden', required_role: 'admin' });
}

function quienLlama(req: any) {
  return { merchantId: req.merchantId as number, userRole: req.userRole, teamMemberId: req.teamMemberId ?? null };
}

// GET /admin/expenses?month=2026-05&category=materiales&quoteId=5
router.get('/', requireRole('admin'), async (req, res) => {
  try {
    const { month, category, quoteId } = req.query;
    // SCRUM-1379 · el id de la query va a la base: si no cabe en la columna, 400 y no 500.
    const quoteIdNum = quoteId ? Number(quoteId) : undefined;
    if (quoteIdNum !== undefined && !cabeEnColumnaInt(quoteIdNum)) return res.status(400).json({ error: 'invalid_id' });
    const items = await listExpenses(req.merchantId, {
      month:    month    ? String(month)    : undefined,
      category: category ? String(category) : undefined,
      quoteId:  quoteIdNum,
    });
    return res.json({ ok: true, items });
  } catch (err) {
    console.error('[GET /admin/expenses]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// GET /admin/expenses/summary?month=2026-05
router.get('/summary', requireRole('admin'), async (req, res) => {
  try {
    const month = req.query.month ? String(req.query.month) : undefined;
    const summary = await getExpenseSummary(req.merchantId, month);
    return res.json({ ok: true, ...summary });
  } catch (err) {
    console.error('[GET /admin/expenses/summary]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// GET /admin/expenses/categories
router.get('/categories', (_req, res) => {
  return res.json({ ok: true, categories: EXPENSE_CATEGORIES });
});

// GET /admin/expenses/margin/:quoteId
router.get('/margin/:quoteId', requireRole('admin'), async (req, res) => {
  try {
    const quoteId = Number(req.params.quoteId);
    if (!cabeEnColumnaInt(quoteId)) return res.status(400).json({ error: 'invalid_id' });
    const margin = await getQuoteMargin(req.merchantId, quoteId);
    if (!margin) return res.status(404).json({ error: 'quote_not_found' });
    return res.json({ ok: true, ...margin });
  } catch (err) {
    console.error('[GET /admin/expenses/margin/:quoteId]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * GET /admin/expenses/:id/foto — SCRUM-964 · LA FOTO DEL TICKET, DE UNA EN UNA.
 *
 * Existe porque la lista dejó de llevarlas: `GET /admin/expenses` devolvía las 200 fotos del mes
 * (hasta 300 MiB medidos) para pintar una tabla que no enseña ninguna. La lista dice ahora
 * `tieneFoto`, y quien quiera verla la pide por aquí.
 *
 * 🔴 SALE COMO IMAGEN, NO COMO JSON, y eso no es estética: el data-URI guardado es base64 (+33 %
 * de bulto) y dentro de un JSON se escapa otra vez. En binario, el navegador la pinta con un
 * `<img src="…">` —la cookie `pf_session` viaja sola, es `same-origin`— sin cargar la cadena en
 * memoria ni pasarla por el parser de JSON.
 *
 * MISMO PERMISO QUE LA FILA DE LA QUE SALE: la foto es una columna de la fila, y no puede tener una
 * puerta más abierta que la lista que la enseña. El admin la ve como siempre (su lista es la global).
 * SCRUM-1898: el técnico la ve si el gasto sale en la lista de un trabajo SUYO
 * (`GET /admin/jobs/:id/gastos`, autor o asignado): `puedeVerElGasto`. El filtro por `merchantId`
 * es el de la regla 2 y decide: el gasto de otro negocio da **404**, el mismo que un id que no
 * existe y el de un trabajo ajeno — distinguirlos convertiría la ruta en un oráculo de ids ajenos.
 *
 * `no-store` a propósito: la foto de un gasto se puede REEMPLAZAR desde el modal de edición, y no
 * hay `ETag` que lo delate todavía. Antes servir una foto vieja por un cacheo de 5 minutos que
 * ahorrar una petición.
 */
router.get('/:id/foto', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) return res.status(400).json({ ok: false, error: 'invalid_id' });
    const gasto = await prisma.expense.findFirst({
      where: { id, merchantId: req.merchantId },
      select: { receiptData: true, jobId: true, quoteId: true },
    });
    // «No es tuyo», «no existe», «no tiene foto» y (SCRUM-1898) «no es de un trabajo tuyo» dan lo
    // mismo: no hay nada que servir. El candado va ANTES de leer un solo byte de la foto.
    if (!gasto || !(await puedeVerElGasto(quienLlama(req), gasto))) {
      return res.status(404).json({ ok: false, error: 'not_found' });
    }
    if (!gasto.receiptData) return res.status(404).json({ ok: false, error: 'not_found' });

    // El MISMO parser que valida la foto al leer el ticket (`parsearImagen`): un solo sitio decide
    // qué es una foto admitida, así que no se puede servir por aquí algo que allí se rechazaría.
    const imagen = parsearImagen(gasto.receiptData);
    // Código PROPIO y distinto del 404: la fila SÍ tiene contenido, lo que pasa es que no es una
    // imagen que sepamos servir (filas anteriores al tope de tipos). `tieneFoto` dijo la verdad.
    if (!imagen.ok) return res.status(415).json({ ok: false, error: 'foto_no_legible' });

    const bytes = Buffer.from(imagen.data, 'base64');
    res.setHeader('Content-Type', imagen.mimeType);
    res.setHeader('Content-Length', String(bytes.length));
    res.setHeader('Cache-Control', 'no-store');
    // El tipo sale de la fila, así que se prohíbe que el navegador adivine otro (`parsearImagen`
    // solo admite cinco tipos de imagen, pero la prohibición no depende de esa lista).
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.end(bytes);
  } catch (err) {
    console.error('[GET /admin/expenses/:id/foto]', err);
    return res.status(500).json({ ok: false, error: 'internal_error' });
  }
});

/**
 * GET /admin/expenses/:id — SCRUM-1156b · LA FICHA DE LECTURA DE UN GASTO.
 *
 * La MISMA fila que la lista (`getExpense` comparte su `select`, su `tieneFoto` y su `job`), sin la
 * foto, que sigue saliendo por `/:id/foto`. Existe para que la ficha viva en el hash (`DETALLES` de
 * `app.js`, SCRUM-832): sin una ruta que la devuelva sola, abrirla borraba la lista del historial.
 *
 * MISMO PERMISO QUE LA LISTA (`admin`), y por el mismo motivo que la foto: una fila que sólo lee un
 * admin no puede tener una puerta más abierta que la lista de la que sale. El gasto de otro negocio
 * da 404, igual que uno que no existe. Va DETRÁS de `/summary`, `/categories` y `/margin/:quoteId`:
 * delante, `/:id` se los comería.
 */
router.get('/:id', requireRole('admin'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) return res.status(400).json({ ok: false, error: 'invalid_id' });
    const item = await getExpense(req.merchantId, id);
    if (!item) return res.status(404).json({ ok: false, error: 'not_found' });
    return res.json({ ok: true, item });
  } catch (err) {
    console.error('[GET /admin/expenses/:id]', (err as Error)?.message || err);
    return res.status(500).json({ ok: false, error: 'internal_error' });
  }
});

// POST /admin/expenses
router.post('/', async (req, res) => {
  try {
    // SCRUM-324 (E3) · los cinco del desglose. Sin ellos el gasto se guarda igual, pero el libro
    // de facturas recibidas lo EXCLUYE (`libroRecibidas.ts:98`) y sale sin un solo asiento.
    const { quoteId, jobId, providerId, concept, amount, currency, category, date, notes, receiptData, nifProveedor,
            baseAmount, vatRate, vatAmount, providerInvoiceNumber, providerInvoiceDate,
            retencionPracticadaTipo, retencionPracticadaCuota } = req.body || {};
    if (!concept || typeof concept !== 'string') return res.status(400).json({ error: 'concept_required' });
    if (amount == null || Number.isNaN(Number(amount))) return res.status(400).json({ error: 'amount_required' });
    if (Number(amount) <= 0) return res.status(400).json({ error: 'amount_invalid' });

    // SCRUM-1379 · los ids del CUERPO van a la base igual que el de la URL.
    const quoteIdNum = quoteId ? Number(quoteId) : null;
    const jobIdNum = jobId ? Number(jobId) : null; // SCRUM-1898
    const providerIdNum = providerId ? Number(providerId) : null;
    if ((quoteIdNum !== null && !cabeEnColumnaInt(quoteIdNum)) || (providerIdNum !== null && !cabeEnColumnaInt(providerIdNum))
        || (jobIdNum !== null && !cabeEnColumnaInt(jobIdNum))) {
      return res.status(400).json({ error: 'invalid_id' });
    }
    // SCRUM-1898 · 🔴 EL CANDADO DE LA FICHA, también al apuntar: un técnico solo cuelga un gasto en
    // un trabajo que puede abrir (autor o asignado), ni por `jobId` ni por el presupuesto de otro.
    const destino = await destinoPermitido(quienLlama(req), { jobId: jobIdNum, quoteId: quoteIdNum });
    if (destino) return res.status(400).json(refErrorBody(new ExpenseRefError(destino)));
    // SCRUM-1721 · ①③ la retención de IRPF que el profesional PRACTICA (111/115). Antes no se leía
    // y el borrador salía a cero (SCRUM-1066 c.21634). Solo códigos de error: los textos son de S2.
    // La opción «No» (④, `retencionPracticadaDeclarada`) va aparte, en SCRUM-1721b.
    const retencion = leerRetencionPracticada({ retencionPracticadaTipo, retencionPracticadaCuota });
    if (!retencion.ok) return res.status(400).json({ ok: false, error: retencion.error });

    const expense = await createExpense(req.merchantId, {
      quoteId:    quoteIdNum,
      jobId:      jobIdNum,
      providerId: providerIdNum,
      concept:    String(concept).trim(),
      amount:     Number(amount),
      currency:   currency ? String(currency).toUpperCase() : undefined,
      category:   category ? String(category) as any : undefined,
      date:       date     ? new Date(date) : undefined,
      notes:      notes    ? String(notes) : null,
      receiptData: receiptData ? String(receiptData) : null,
      // SCRUM-109: autoría — quien registra el gasto AHORA, no heredada de nada (a
      // diferencia de Job.operarioId, que se congela desde el presupuesto en el accept).
      teamMemberId: req.teamMemberId ?? null,
      nifProveedor: nifProveedor ? String(nifProveedor) : null,
      // SCRUM-324 (E3) · EL DESGLOSE. `?? null` y no `x ? … : null`: un **0** legítimo —tipo 0%,
      // operación exenta— es falsy, y el atajo lo convertiría en «no se sabe». Cero y vacío no son
      // el mismo dato, y aquí la diferencia decide si el asiento entra en el libro.
      baseAmount:  baseAmount  ?? null,
      vatRate:     vatRate     ?? null,
      vatAmount:   vatAmount   ?? null,
      providerInvoiceNumber: providerInvoiceNumber ? String(providerInvoiceNumber) : null,
      providerInvoiceDate:   providerInvoiceDate ? new Date(providerInvoiceDate) : null,
      ...retencion.campos,
    });

    // SCRUM-324 (E3) · el veredicto viaja CON el gasto recién creado.
    //
    // Se calcula aquí y no en el navegador porque es una regla fiscal: si viviera en el front,
    // cada pantalla que diera de alta un gasto tendría su propia copia y se desincronizarían — y el
    // día que difieran, una le diría a un profesional que puede deducir algo que no puede.
    //
    // El NIF se lee del PROVEEDOR, que es donde vive, y no de lo que acaba de teclear el usuario:
    // si el proveedor ya tenía uno, ese es el bueno (ver `guardarNifDelProveedor`).
    const proveedor = expense.providerId
      ? await prisma.provider.findFirst({
          where: { id: expense.providerId, merchantId: req.merchantId },
          select: { taxId: true },
        })
      : null;
    const justificante = clasificarJustificante({
      amount: expense.amount,
      date: expense.date,
      nifProveedor: proveedor?.taxId ?? null,
      vatRate: expense.vatRate,
      vatAmount: expense.vatAmount,
      providerInvoiceNumber: expense.providerInvoiceNumber,
      vatDeducible: expense.vatDeducible,
    });
    // SCRUM-937 · y qué fue del NIF tecleado. Sin proveedor no tiene dónde ir, y el veredicto de
    // arriba dirá que falta; esto dice POR QUÉ, en vez de dejar que el profesional crea que lo dio.
    const destinoDelNif = queFueDelNif({
      nifTecleado: nifProveedor ? String(nifProveedor) : null,
      providerId: expense.providerId,
      nifDeLaFicha: proveedor?.taxId ?? null,
    });
    return res.status(201).json({ ok: true, item: expense, justificante, destinoDelNif });
  } catch (err) {
    if (err instanceof ExpenseRefError) return res.status(400).json(refErrorBody(err));
    // SCRUM-943 · entrada inválida, no fallo del servidor. Sin `message`: el selector de la pantalla
    // sólo ofrece las cinco, así que esto es la red para llamadas directas al endpoint, y un texto
    // nuevo para el usuario tendría que estar firmado. Se devuelve la lista válida para quien llame.
    if (err instanceof ExpenseCategoryError) {
      return res.status(400).json({ ok: false, error: err.code, categories: EXPENSE_CATEGORIES });
    }
    console.error('[POST /admin/expenses]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// POST /admin/expenses/leer-ticket — SCRUM-912
// Body: { imagen: 'data:image/jpeg;base64,…' } → { ok, propuesta, descartados, justificante }
//
// LEE y NO GUARDA: ni la foto ni lo leído, y nada de ello va al log (lleva NIF y nombre de un
// tercero). El gasto se guarda después con el POST de arriba, cuando el profesional lo ha mirado.
// Mismo permiso que el alta: es trabajo de campo, el técnico está en el almacén con el ticket.
// Solo CÓDIGOS de error: los textos los firma el fundador (regla 30).
// La foto viaja por el parser global de 2 MB (medido en staging el 18-sep: 2,2 MB → 413 antes de
// la auth): la pantalla manda la misma foto reducida que luego guarda (SCRUM-947).
router.post('/leer-ticket', async (req, res) => {
  if (!isGeminiConfigured()) return res.status(503).json({ ok: false, error: 'ai_not_configured' });

  const imagen = parsearImagen(req.body?.imagen);
  if (!imagen.ok) return res.status(400).json({ ok: false, error: imagen.error });

  // Por día natural DEL COMERCIO (SCRUM-1622; antes, Madrid fijo): la clave lleva la fecha, así que
  // al cambiar de día el contador es otro. Se cuenta DESPUÉS de validar la foto: un cuerpo malo no
  // gasta cuota de Google.
  const ahora = new Date();
  try {
    const zona = zonaDelMerchant(await prisma.merchant.findUnique({
      where: { id: req.merchantId }, select: { timezone: true },
    }));
    if (hitRateLimit(`leer-ticket:${req.merchantId}:${hoyDelComercio(ahora, zona)}`, LECTURAS_TICKET_POR_DIA, 24 * 60 * 60_000)) {
      return res.status(429).json({ ok: false, error: 'lecturas_agotadas' });
    }

    const lectura = await leerTicket({
      merchantId: req.merchantId,
      imagen: { mimeType: imagen.mimeType, data: imagen.data },
      zona,
      ahora,
    });
    return res.json({ ok: true, ...lectura });
  } catch (err: any) {
    const codigo = String(err?.code || err?.message || '');
    // Solo el código: `providerDetail` de Google puede citar el contenido de la petición.
    console.error('[POST /admin/expenses/leer-ticket]', codigo || 'error desconocido');
    // Cuota de Google agotada: código PROPIO, distinto de «no configurado» y de nuestro tope
    // (`lecturas_agotadas`), y diciendo si es de hoy o de este minuto (orquestador, 18-sep).
    if (codigo === 'gemini_rate_limited') {
      return res.status(429).json({ ok: false, error: ERROR_POR_CORTE[corteDeCuota(err?.quotaIds)] });
    }
    if (codigo === 'gemini_not_configured') return res.status(503).json({ ok: false, error: 'ai_not_configured' });
    if (codigo === 'gemini_bad_key') return res.status(503).json({ ok: false, error: 'ai_bad_key' });
    if (codigo === 'ai_invalid_json' || codigo === 'ai_invalid_format') {
      return res.status(422).json({ ok: false, error: 'ai_could_not_parse' });
    }
    if (codigo.startsWith('gemini_')) return res.status(502).json({ ok: false, error: 'ai_provider_error' });
    return res.status(500).json({ ok: false, error: 'internal_error' });
  }
});

// PUT /admin/expenses/:id
// SCRUM-1898 · admin: como siempre. Técnico: solo SU gasto y sin valorar (`puedeTocarSuGasto`), y si
// lo mueve de trabajo o de presupuesto, con el mismo candado que el alta (`destinoPermitido`).
router.put('/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) return res.status(400).json({ error: 'invalid_id' });
    // Antes que leer el cuerpo: el técnico que no puede tocarlo recibe el 403 de siempre, sin más pistas.
    // `seesAllJobs` (lista blanca: sólo 'admin') es exactamente la pregunta de `requireRole('admin')`,
    // que era el gate de esta ruta; la regla de rol vive en roleCapabilities.ts (SCRUM-164).
    const esAdmin = seesAllJobs(req.userRole);
    if (!esAdmin && !(await puedeTocarSuGasto(quienLlama(req), id))) return prohibido(res);
    const { concept, amount, currency, category, date, notes, quoteId, jobId, providerId, receiptData,
            baseAmount, vatRate, vatAmount, providerInvoiceNumber, providerInvoiceDate, nifProveedor,
            retencionPracticadaTipo, retencionPracticadaCuota } = req.body || {};
    const patch: any = {};
    if (concept     !== undefined) patch.concept     = String(concept).trim();
    if (amount      !== undefined) patch.amount      = Number(amount);
    if (currency    !== undefined) patch.currency    = String(currency).toUpperCase();
    if (category    !== undefined) patch.category    = String(category);
    if (date        !== undefined) patch.date        = new Date(date);
    if (notes       !== undefined) patch.notes       = notes ? String(notes) : null;
    if (quoteId     !== undefined) patch.quoteId     = quoteId ? Number(quoteId) : null;
    if (jobId       !== undefined) patch.jobId       = jobId ? Number(jobId) : null; // SCRUM-1898
    if (providerId  !== undefined) patch.providerId  = providerId ? Number(providerId) : null;
    // SCRUM-1379 · los ids del CUERPO van a la base igual que el de la URL.
    if ((patch.quoteId != null && !cabeEnColumnaInt(patch.quoteId)) || (patch.providerId != null && !cabeEnColumnaInt(patch.providerId))
        || (patch.jobId != null && !cabeEnColumnaInt(patch.jobId))) {
      return res.status(400).json({ error: 'invalid_id' });
    }
    if (!esAdmin) {
      const destino = await destinoPermitido(quienLlama(req), { jobId: patch.jobId, quoteId: patch.quoteId });
      if (destino) return res.status(400).json(refErrorBody(new ExpenseRefError(destino)));
    }
    if (receiptData !== undefined) patch.receiptData = receiptData ? String(receiptData) : null;
      // SCRUM-324 (E3) · en la edición se distingue «no lo mandes» (`undefined`, no se toca) de
      // «bórralo» (`null`). Sin esa distinción, abrir el modal y guardar borraría el desglose.
      if (baseAmount  !== undefined) patch.baseAmount  = baseAmount  ?? null;
      if (vatRate     !== undefined) patch.vatRate     = vatRate     ?? null;
      if (vatAmount   !== undefined) patch.vatAmount   = vatAmount   ?? null;
      if (providerInvoiceNumber !== undefined) patch.providerInvoiceNumber = providerInvoiceNumber ? String(providerInvoiceNumber) : null;
      if (providerInvoiceDate   !== undefined) patch.providerInvoiceDate   = providerInvoiceDate ? new Date(providerInvoiceDate) : null;
    // SCRUM-937 · el modal de edición manda el NIF igual que el alta, y aquí no se leía: se tiraba.
    if (nifProveedor !== undefined) patch.nifProveedor = nifProveedor ? String(nifProveedor) : null;
    // SCRUM-1721 · ② la retención practicada, con la misma regla: solo viajan las claves que llegan
    // (`undefined` = no se toca; `null` = se borra). La validación, en `leerRetencionPracticada`.
    const retencionPut = leerRetencionPracticada({ retencionPracticadaTipo, retencionPracticadaCuota });
    if (!retencionPut.ok) return res.status(400).json({ ok: false, error: retencionPut.error });
    Object.assign(patch, retencionPut.campos);
    if (!Object.keys(patch).length) return res.status(400).json({ error: 'empty_update' });
    const updated = await updateExpense(req.merchantId, id, patch);
    if (!updated) return res.status(404).json({ error: 'not_found' });
    // Lo que quedó en la ficha DESPUÉS de guardar: el destino es un hecho, no una predicción.
    const fichaTrasEditar = patch.nifProveedor && updated.providerId
      ? await prisma.provider.findFirst({
          where: { id: updated.providerId, merchantId: req.merchantId },
          select: { taxId: true },
        })
      : null;
    const destinoDelNif = queFueDelNif({
      nifTecleado: patch.nifProveedor ?? null,
      providerId: updated.providerId,
      nifDeLaFicha: fichaTrasEditar?.taxId ?? null,
    });
    return res.json({ ok: true, item: updated, destinoDelNif });
  } catch (err) {
    if (err instanceof ExpenseRefError) return res.status(400).json(refErrorBody(err));
    // SCRUM-943 · entrada inválida, no fallo del servidor. Sin `message`: el selector de la pantalla
    // sólo ofrece las cinco, así que esto es la red para llamadas directas al endpoint, y un texto
    // nuevo para el usuario tendría que estar firmado. Se devuelve la lista válida para quien llame.
    if (err instanceof ExpenseCategoryError) {
      return res.status(400).json({ ok: false, error: err.code, categories: EXPENSE_CATEGORIES });
    }
    console.error('[PUT /admin/expenses/:id]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// DELETE /admin/expenses/:id
// SCRUM-1898 · admin: como siempre. Técnico: solo SU gasto y sin valorar; si no, el 403 de siempre.
router.delete('/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) return res.status(400).json({ error: 'invalid_id' });
    if (!seesAllJobs(req.userRole) && !(await puedeTocarSuGasto(quienLlama(req), id))) return prohibido(res);
    const deleted = await deleteExpense(req.merchantId, id);
    if (!deleted) return res.status(404).json({ error: 'not_found' });
    return res.json({ ok: true });
  } catch (err) {
    console.error('[DELETE /admin/expenses/:id]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

export default router;
