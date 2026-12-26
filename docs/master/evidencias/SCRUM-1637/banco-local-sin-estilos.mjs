// SCRUM-1637j · 1637l · 1637n · 1637o · 1637p · 1637q · 1637r · 1637s · BANCO LOCAL: los esqueletos de carga (`api.js`), Proveedores, Facturas recibidas, Informes, Descargas, Productos, Solicitudes, el buscador de arriba, Plantillas, el editor de presupuestos (tramos, conceptos, plantillas e IA), Revisiones, la ficha del Trabajo, Partes por valorar, «Trabajo nuevo», el armazón, el alta de un gasto el estado de la firma (albarán y parte) y la ficha del presupuesto, ANTES y DESPUÉS de
// sacar sus `style="…"` a clases. Compara lo mismo que `banco-panel-sin-estilos.mjs`: ① la captura entera, píxel a píxel;
// ② todos los estilos calculados de todos los elementos del <body>; ③ los avisos de la política CSP, por fichero.
//
// Sin yaqu.app, sin sesión y sin red: el panel lo sirve este proceso y lo que pide `fetch` se contesta aquí con datos
// inventados. En los estados `cargando-*` la lista no contesta nunca: el esqueleto se queda quieto para la foto. La política
// es la de `src/core/http/csp.ts` (compilada), en modo informe.
// Un estado que no enseña lo que dice medir es CIEGO (salida 2), no «0 diferencias».
//   npm run build && node docs/master/evidencias/SCRUM-1637/banco-local-sin-estilos.mjs <salida> <árbol-antes> <árbol-después>
//   (árbol = carpeta que contiene public/) · ESTADOS=cargando filtra por el principio del nombre · ANCHOS=390,768,1280
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import { PNG } from 'pngjs';
import { lanzarNavegador } from '../../../../scripts/_navegador.mjs';
import { levantarServidor } from '../../../../scripts/_servidor.mjs';
import { contratoDe } from '../../../../scripts/_datos-del-censo.mjs';
import { CLIENTE_DE_PASO, abrirConceptos } from '../../../../scripts/_abrir-conceptos.mjs';
import { CABECERA_CSP_INFORME, POLITICA_CSP } from '../../../../dist/core/http/csp.js';

const [OUT, ANTES, DESPUES] = process.argv.slice(2);
if (!DESPUES) { console.error('uso: node banco-local-sin-estilos.mjs <salida> <antes> <después>'); process.exit(3); }
fs.mkdirSync(OUT, { recursive: true });
const ANCHOS = (process.env.ANCHOS || '390,768,1280').split(',').map(Number);
const TIPO = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png' };

const LARGO = 'Suministros eléctricos y climatización de la Constitución de Villanueva, sociedad limitada';
const YO = { id: 1, email: 'demo@ejemplo.test', name: 'Ejemplo', plan: 'pro', role: 'admin', userRole: 'admin', onboardingCompleted: true, subscriptionStatus: 'active', voiceEnabled: false, modoEmision: 'fiscal' };
const PROVEEDORES = [
  { id: 1, name: 'Gestoría Sol', phone: '600111222', email: 'sol@ejemplo.test', taxId: 'B12345674', isActive: true },
  { id: 23456, name: LARGO, phone: null, email: 'administracion.proveedores.villanueva@ejemplo-muy-largo.test', isActive: false },
];
const FACTURA = { fechaApunte: '2026-12-01', nombreProveedor: LARGO, nifProveedor: 'B12345674', base: 9999.99, cuota: 2100, total: 12099.99, moneda: 'EUR' };
const LIBRO = { filas: [FACTURA, { ...FACTURA, nombreProveedor: null, nifProveedor: null, base: 1 }], miradas: 2, avisos: ['Formato provisional.'] };
// Informes: todas sus tarjetas con datos, incluida la del borrador 111/115. `PERDIDA` da la vuelta a los signos.
const casilla = (n, valor) => ({ casilla: n, valor });
const MES = (month, label, revenue, expenses) => ({ month, label, revenue, expenses, profit: revenue - expenses, maintenance: 0 });
const PERSONA = (key, label, revenue, expenses, mas) => ({ key, label, revenue, expenses, profit: revenue - expenses, ...mas });
const PL = (meses, prevYear) => { const revenue = meses.reduce((a, m) => a + m.revenue, 0), expenses = meses.reduce((a, m) => a + m.expenses, 0);
  return { year: 2026, currency: 'EUR', months: meses, prevYear, byEmployee: [PERSONA('1', 'Marta', revenue, 0, { esPropietario: true }), PERSONA('sin', 'Sin asignar', 0, expenses, { esSinAsignar: true })],
    totals: { revenue, expenses, profit: revenue - expenses, maintenance: 120, revenueBase: revenue / 1.21, expensesBase: expenses / 1.21, profitBase: (revenue - expenses) / 1.21, revenueWithVat: revenue, expensesWithVat: expenses,
      revenueSinDesglose: { count: 1, importe: 50 }, expensesSinClasificar: { count: 2, importe: 80 } } }; };
const EMBUDO = (sent, accepted, invoiced, collected) => ({ sent, accepted, rejected: 1, awaiting: 1, invoiced, collected, avgResponseHours: 5 });
const INFORMES = {
  '/admin/reports/pl': PL([MES(1, 'ene', 9999.99, 2100), MES(2, 'feb', 0, 0), MES(3, 'mar', 1200, 3200)], { revenue: 5000, expenses: 9000, profit: 1000 }),
  '/admin/reports/vat': { year: 2026, quarter: 4, from: '2026-10-01', to: '2026-12-31', currency: 'EUR', rates: [{ rate: 21, base: 8264.45, cuota: 1735.54 }, { rate: 10, base: 100, cuota: 10 }], totals: { base: 8364.45, cuota: 1745.54 }, invoiceCount: 3, excluded: { count: 1, total: 99 } },
  '/admin/reports/resumen-trimestre': { año: 2026, trimestre: 4, ivaRepercutido: { porTipo: [], totalBase: 8364.45, totalCuota: 1745.54 }, ivaSoportado: { porTipo: [], totalBaseDeducible: 0, totalCuotaDeducible: 210, noDeducible: { count: 1, importe: 10 }, sinClasificar: { count: 1, importe: 20 } },
    diferencia: 1535.54, retenciones: { disponible: false, motivo: 'sin_datos' }, borradorParaAsesor: true, from: '2026-10-01', to: '2026-12-31', facturasSinDesglose: { count: 1, importe: 99 }, invoiceCount: 3, expenseCount: 2, gastosNoDeducibleDeclarados: 1, avisosLibroRecibidas: [] },
  '/admin/libros/recibidas.json': LIBRO,
  '/admin/reports/x2': { year: 2026, byMethod: [{ method: 'transfer', eur: 900, count: 2 }, { method: 'bizum_auto', eur: 300, count: 1 }], marcadosAMano: { count: 2, eur: 900 }, reminderEur: 300, aging: [{ bucket: '0-30', label: '0–30 días', eur: 100, count: 1 }, { bucket: '60+', label: 'Más de 60 días', eur: 9999.99, count: 2 }], pendingTotal: 10099.99 },
  '/admin/metrics/funnel': { current: EMBUDO(8, 4, 3, 1), previous: EMBUDO(5, 6, 3, 0), rejectionReasons: [{ reason: 'Precio', count: 2 }, { reason: 'Plazo', count: 1 }], acceptanceRate: 50 },
  '/admin/metrics/services': { services: [['Reparación', 80], ['Instalación', 30], [LARGO, 5]].map(([name, acceptanceRate]) => ({ name, quoted: 4, accepted: 2, acceptanceRate, revenue: 9999.99, avgPrice: 1234.5 })) },
  '/admin/metrics/whatsapp': { month: { sent: 40, delivered: 34, read: 20, failed: 6, total: 40, costEur: 2.4 }, byTemplate: [{ templateName: 'presupuesto_enviado', enviados: 40, entregados: 34, deliveryRate: 85 }, { templateName: 'recordatorio', enviados: 0, entregados: 0, deliveryRate: null }], alert: { active: true, deliveryRate7d: 85, sample: 40, minimo: 10 }, channel: { templateToday: 1, windowToday: 2, windowMonth: 5, savedEurMonth: 0.3 } },
  '/admin/metrics/platform-funnel': { steps: { registered: 9, firstQuote: 6, sent: 5, accepted: 3, collected: 1 }, paidVia: { transfer: { count: 1, amount: 900 } }, quoteCreatedVia: { panel: 5 }, bySource: [{ source: 'demo', registered: 9, activated: 6, collected: 1 }],
    merchants: [{ id: 71, name: 'Reformas de Ejemplo', acquisitionSource: 'demo', plan: 'pro', quotes: 5, sent: 4, accepted: 3, collectedAmount: 9999.99 }, { id: 72, name: LARGO, acquisitionSource: null, plan: 'free', quotes: 0, sent: 0, accepted: 0, collectedAmount: 0 }] },
  '/admin/plataforma/consultoria': { solicitudes: [], hayMas: false },
  '/admin/retenciones': { año: 2026, trimestre: 4, desde: '2026-09-30T22:00:00.000Z', hasta: '2026-12-31T22:59:59.999Z', moneda: 'EUR',
    modelo111: { fuente: 'x', actividadesEconomicasDinerarias: { perceptores: casilla('07', 1), importe: casilla('08', 9999.99), retenciones: casilla('09', 1500) }, sumaRetenciones: casilla('28', 1500), aDeducir: casilla('29', 0), resultado: casilla('30', 1500) },
    modelo115: { fuente: 'x', perceptores: casilla('1', 1), base: casilla('2', 800), retenciones: casilla('3', 152), aDeducir: casilla('4', 0), resultado: casilla('5', 152), vacioPorque: null },
    sinClasificar: [], miradas: 4, sinRetencion: 1, sinDatoDeRetencion: 1, motivosParaNoFiarse: [], avisoObligatorio: 'Borrador para tu asesor', hayRetencionAnotadaEnElAño: true },
};
const PERDIDA = { ...INFORMES, '/admin/reports/pl': PL([MES(1, 'ene', 1000, 9999.99), MES(2, 'feb', 500, 100)], { revenue: 9000, expenses: 500, profit: 8500 }),
  '/admin/metrics/whatsapp': { ...INFORMES['/admin/metrics/whatsapp'], alert: { active: false, deliveryRate7d: null, sample: 3, minimo: 10 } } };
const VACIO = { '/admin/reports/pl': { ...PL([], { revenue: 0, expenses: 0, profit: 0 }), byEmployee: [] }, '/admin/reports/vat': { ...INFORMES['/admin/reports/vat'], rates: [], totals: { base: 0, cuota: 0 }, excluded: { count: 0, total: 0 } },
  '/admin/metrics/services': { services: [] }, '/admin/metrics/funnel': { current: EMBUDO(0, 0, 0, 0), previous: EMBUDO(0, 0, 0, 0), rejectionReasons: [], acceptanceRate: null }, '/admin/reports/x2': { ...INFORMES['/admin/reports/x2'], byMethod: [], reminderEur: 0, marcadosAMano: { count: 0, eur: 0 } } };
const FALLO = Object.fromEntries(Object.keys(INFORMES).map((k) => [k, { __estado: 500 }]));
const pulsa = (texto) => { [...document.querySelectorAll('#view-container button')].filter((b) => b.textContent.trim() === texto).forEach((b) => b.click()); };
const PRODUCTOS = { ok: true, items: [
  { id: 1, name: 'Grifo monomando', description: 'Incluye latiguillos', price: 9999.99, cost: 60, vat: 0.21, isActive: true, provider: { id: 1, name: 'Gestoría Sol' }, providerId: 1 },
  { id: 23456, name: LARGO, description: LARGO, price: 1, cost: null, vat: null, isActive: false, provider: null, providerId: null }] };
const CATALOGO = { '/admin/products': PRODUCTOS, '/admin/providers': { ok: true, items: PROVEEDORES }, '/admin/products/frequent-concepts': { ok: true, items: [] } };
const CATALOGO_VACIO = { ...CATALOGO, '/admin/products': { ok: true, items: [] }, '/admin/products/load-catalog': { __estado: 400, error: 'trade_required' } };
const RECUENTO = { '/admin/exports/datos.zip/info': { facturas: 3, maximo: 500, excede: false } };
const SOLICITUD = (id, status, mas) => ({ id, merchantId: 71, customerId: 1, description: `Gotea el grifo.\n${LARGO}`, status, zone: 'Valencia', source: 'whatsapp', createdAt: '2026-12-01T09:00:00.000Z', customer: { id: 1, name: LARGO, phone: '600111222', email: 'marta@ejemplo.test' }, attachments: [], ...mas });
const SOLICITUDES = [SOLICITUD(1, 'pending', { attachments: [1, 2].map((id) => ({ id, kind: 'photo', url: '/favicon.svg' })) }), SOLICITUD(2, 'read', { customer: { id: 2, name: 'Marta', phone: null, email: 'marta@ejemplo.test' } }), SOLICITUD(3, 'done')];
const HALLAZGO = { customers: [{ id: 1, name: 'Marta Soler', phone: '600111222', email: 'marta@ejemplo.test' }], quotes: [{ id: 1, numeroVisible: 'P-2026-0011', customer: { name: LARGO }, total: 9999.99, currency: 'EUR', status: 'sent' }, { id: 2, numeroVisible: null, customer: { name: 'Marta' }, total: 1, currency: 'EUR', status: 'accepted' }],
  invoices: [{ id: 1, number: 'F-2026-0021', customer: { name: 'Marta' }, total: 100, currency: 'EUR', status: 'paid' }], jobs: [{ id: 1, titulo: 'Baño de Marta', customer: { name: 'Marta' }, status: 'en_curso' }], partes: [{ id: 1, numero: 'PT-2026-0041', customer: { name: 'Marta' }, obra: 'Ático' }], expenses: [{ id: 1, concept: 'Martillo', amount: 12.5, currency: 'EUR' }] };
const NADA = { customers: [], quotes: [], invoices: [], jobs: [], partes: [], expenses: [] };
const busca = async () => { const i = document.getElementById('global-search-input'); i.value = 'mart'; i.dispatchEvent(new Event('input')); await new Promise((r) => setTimeout(r, 400)); };
const buscaYApunta = async () => { const i = document.getElementById('global-search-input'); i.value = 'mart'; i.dispatchEvent(new Event('input')); await new Promise((r) => setTimeout(r, 400));
  const f = document.querySelectorAll('.gs-item'); f[0].dispatchEvent(new MouseEvent('mouseenter')); f[1].dispatchEvent(new MouseEvent('mouseenter')); f[1].dispatchEvent(new MouseEvent('mouseleave')); };
const PLANTILLA = (id, name, n, mas) => ({ id, name, currency: 'EUR', updatedAt: '2026-12-01T09:00:00.000Z', lines: Array.from({ length: n }, (_, i) => ({ concept: i ? LARGO : 'Grifo', qty: 1, price: 10, tax: 0.21 })), ...mas });
const PLANTILLAS = [PLANTILLA(1, 'Baño', 1), PLANTILLA(2, LARGO, 5), PLANTILLA(3, 'Sin líneas', 0)];
const EDITOR = { '/admin/customers': [CLIENTE_DE_PASO], '/admin/templates': PLANTILLAS, '/admin/products/frequent-concepts': { ok: true, items: [] }, '/admin/products/autocomplete': { ok: true, items: [] } };
const REVISION = (id, revision, mas) => ({ id, revision, numero: revision ? `P7.${revision}` : 'P7', status: 'draft', firmado: false, total: '100.00', createdAt: '2026-09-20T10:00:00.000Z', vigente: false, ...mas });
const PRESUPUESTO = (revisiones) => ({ '/admin/quotes/1': { id: 1, number: 7, quoteNumber: 7, revision: 0, numeroConRevision: 'P7', revisiones, vigenteId: 9, status: 'accepted', total: '100.00', currency: 'EUR', payToken: 'tok1',
  lines: [{ concept: 'Punto de luz', qty: 2, price: 50, tax: 0.21 }], createdAt: '2026-09-20T10:00:00.000Z', updatedAt: '2026-09-20T10:00:00.000Z', customer: { id: 3, name: 'Marta', phone: '600111222', email: null, notes: null },
  merchant: { id: 1, name: 'Ejemplo', legalName: null, taxId: null, address: null, whatsappPhone: null, defaultCurrency: 'EUR', logoUrl: null }, charge: null, invoices: [],
  decision: { acceptedAt: '2026-09-20T10:00:00.000Z', rejectedAt: null, decisionChannel: 'backoffice', decisionComment: null, rejectionReason: null, paymentTerms: 'FULL_UPFRONT', evidence: null },
  billingPlan: [], nextStage: null, hasCustomPlan: false, asignados: [], waDelivery: null, tags: null, internalNotes: null, signatureUrl: null, firmaConTrazo: false } });
const TRES = [REVISION(1, 0, { status: 'accepted', firmado: true }), REVISION(8, 1), REVISION(9, 2, { vigente: true })];
const boton = (t) => { [...document.querySelectorAll('#view-container button')].find((b) => b.textContent.includes(t)).click(); };
const escribeConcepto = async () => { const i = document.querySelector('.quote-line__concept input'); i.focus(); i.value = 'zzz'; i.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, 700)); };
const pideIa = async (texto) => { window.openAiSuggestModal(() => {}); await new Promise((r) => setTimeout(r, 150)); document.getElementById('ai-description').value = texto; document.getElementById('ai-suggest-btn').click(); await new Promise((r) => setTimeout(r, 200)); };
const IA = { lines: [{ concept: 'Grifo', qty: 1, price: 9999.99, tax: 0.21, supuestos: ['qty', 'price'] }, { concept: LARGO, qty: 2, price: 1, tax: 0.1 }], descartadas: [{ concept: 'Sifón' }] };
const censo = (ruta) => contratoDe(ruta).dato();
const TRABAJO = censo('/admin/jobs/1');
const FICHA = (mas) => ({ '/admin/jobs/1': { ...TRABAJO, ...mas }, '/admin/team': [], '/admin/jobs/1/gastos': { gastos: [] }, '/admin/jobs/1/fotos': { grupos: [] }, '/admin/jobs/1/historial': { movimientos: [] } });
const ALBARAN = (id, fecha) => ({ ...censo('/admin/albaranes/31'), id, numero: `A-2026-00${id}`, fecha, estado: 'firmado', firmadoAt: fecha });
const SUELTAS = FICHA({ tipoOperacion: 'OPERACIONES_SUELTAS', albaranes: [ALBARAN(31, '2026-10-05T09:00:00.000Z'), ALBARAN(32, '2026-11-05T09:00:00.000Z')] });
const consolida = async () => { const b = (t) => [...document.querySelectorAll('#view-container button')].find((x) => x.textContent.includes(t)); [...document.querySelectorAll('[role="tab"]')].find((x) => x.textContent === 'Albaranes').click(); b('Consolidar en factura').click();
  document.querySelectorAll('#view-container input[type="checkbox"]').forEach((c) => { if (c.checkVisibility()) c.click(); }); b('Consolidar seleccionados').click(); };
const abreTipo = () => { [...document.querySelectorAll('[role="tab"]')].find((x) => x.textContent === 'El trabajo').click(); document.querySelectorAll('#view-container details').forEach((d) => { d.open = true; }); };
// La hoja de dictar pide micrófono y permiso: aquí se da por bueno, que lo que se mide es la hoja.
const dicta = async (alb) => { window.appVoiceAlbaranEnabled = true; window.voiceSupportProbe = () => true; window.openAlbEditorSheet(alb, { refresh() {}, setStatus() {}, job: {} });
  await new Promise((f) => setTimeout(f, 200)); [...document.querySelectorAll('button')].find((b) => b.textContent.includes('Dictar el parte')).click(); await new Promise((f) => setTimeout(f, 200));
  if (document.getElementById('voz-txt')) { document.getElementById('voz-txt').value = 'dos grifos'; document.getElementById('voz-gen').click(); } await new Promise((f) => setTimeout(f, 200)); };
const DICTADO = { lines: [{ concepto: 'Grifo', cantidad: 2, unidad: 'ud', precioUnitario: 85, tipoIvaRechazado: 'fuera de rango (0 a 1): 100' }, { concepto: LARGO, cantidad: 3, unidad: 'h' }] };
const BORRADOR = censo('/admin/albaranes/31');
const ENTREGADO = { ...ALBARAN(31, '2026-10-05T09:00:00.000Z'), pendientes: [{ index: 0, concepto: 'Grifo', servida: 5, unidad: 'ud', facturada: 2, pendiente: 3 }, { index: 1, concepto: LARGO, servida: 1, unidad: null, facturada: 0, pendiente: 1 }] };
const OFICINA = { '/admin/partes/oficina/pendientes': censo('/admin/partes/oficina/pendientes'), '/admin/partes/41/oficina': censo('/admin/partes/41/oficina') };
const TALLER = { '/admin/providers': { ok: true, items: PROVEEDORES }, '/admin/jobs': [] };
const GASTO = { ...censo('/admin/expenses/51').item, tieneFoto: true };
// El modal del gasto, sin guardar nada. La foto del 52 existe y la del 51 no (la sirve `lado`). `con.foto` elige un fichero de mentira.
const abreGasto = async (con) => {
  const espera = (ms) => new Promise((f) => setTimeout(f, ms));
  window.appRetencionPracticadaOpciones = [{ tipo: 15, rotulo: '15 %' }];
  window.openExpenseModal(con.gasto || null, con.trabajo ? { job: con.trabajo } : undefined); await espera(200);
  document.getElementById('exp-leer-ticket').hidden = false; // la IA no contesta aquí: se mide el botón, que es lo que tiene estilo
  if (con.foto) { const d = new DataTransfer(); d.items.add(new File([await (await fetch('/icons/icon-192.png')).blob()], 'ticket.png', { type: 'image/png' })); const i = document.getElementById('exp-receipt'); i.files = d.files; i.dispatchEvent(new Event('change')); await espera(200); }
  if (con.pulsa) { document.getElementById(con.pulsa).click(); await espera(100); }
};
const FIRMADO = { '/admin/albaranes/31': { ...censo('/admin/albaranes/31'), estado: 'firmado', firmadoAt: '2026-10-05T09:00:00.000Z', firmadoPorNombre: 'Marta' } };
// Una firma guardada en el móvil: la cola se dobla y la ficha se vuelve a abrir.
const conFirmaEnCola = async ({ vista, args, firmas }) => { window.leerFirmasPendientes = async () => ({ estado: window.GUARDADO, firmas }); window.renderAppView(vista, args); await new Promise((f) => setTimeout(f, 400)); };
// La ficha del presupuesto: sus opciones, su firma, sus totales, su margen y su recordatorio de mantenimiento.
const FICHAP = (mas, margen) => ({ '/admin/quotes/1': { ...PRESUPUESTO(TRES)['/admin/quotes/1'], ...mas }, '/admin/quotes/1/fotos': { editable: true, fotos: [] }, ...(margen ? { '/admin/expenses/margin/1': margen } : {}) });
const MARGEN = (margin, expenses) => ({ ok: true, revenue: 9999.99, totalExpenses: 9999.99 - margin, margin, marginPct: Math.round(margin / 100), currency: 'EUR', expenses });
const OPCIONES = [{ id: 'good', label: 'Básico', total: 100 }, { id: 'better', label: 'Estándar', total: 200, recommended: true }, { id: 'best', label: 'Premium', total: 9999.99 }];
const FIRMA = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="300" height="90"%3E%3Cpath d="M5 80 90 9 160 80 290 9" stroke="black" fill="none"/%3E%3C/svg%3E'.replace(/"/g, "'");
const SUGERENCIA = { enabled: true, suggestion: { matchedConcept: 'Caldera', intervalMonths: 12, title: 'Revisión de caldera' } };
const PLAN = { enabled: true, plan: { id: 1, title: LARGO, intervalMonths: 12, nextDueAt: '2027-10-01T09:00:00.000Z' } };
// `api`: qué contesta cada ruta (además de /admin/me y /admin/merchant). Lo que no está aquí no contesta nunca.
const ESTADOS = [
  // La FILA cuenta: a 390, en las tablas que se apilan (Clientes, Proveedores…), el hueco gris mide 0 de ancho, antes y después.
  ...['customers', 'quotes-list', 'invoices', 'jobs', 'expenses', 'products', 'providers', 'quote-requests', 'partes-oficina', 'team']
    .map((vista) => ({ n: `cargando-${vista}`, vista, ve: '#view-container :is(.skeleton-row, .skeleton)' })),
  // La ficha de un operario y el parte de la oficina llaman a la misma pieza con otra cantidad: aquí, de 1 a 4 y sueltas.
  { n: 'cargando-tarjetas-sueltas', vista: 'plans', ve: '#view-container .skeleton', haz: () => {
    const c = document.getElementById('view-container'); c.innerHTML = '';
    for (const n of [1, 2, 4]) { const d = document.createElement('div'); c.appendChild(d); window.uiSkeletonCards(d, n); }
  } },
  { n: 'proveedores-con-datos', vista: 'providers', api: { '/admin/providers': { ok: true, items: PROVEEDORES } }, ve: '#view-container .cell-actions .btn-danger' },
  { n: 'proveedores-vacio', vista: 'providers', api: { '/admin/providers': { ok: true, items: [] } }, ve: '#view-container .empty-state' },
  { n: 'proveedores-error', vista: 'providers', api: { '/admin/providers': { ok: true, items: PROVEEDORES } }, ve: '#view-container .alert.error',
    haz: () => { document.getElementById('pf-create-provider').click(); } },
  { n: 'proveedores-editar', vista: 'providers', api: { '/admin/providers': { ok: true, items: PROVEEDORES } }, ve: '#pf-prov-edit-save',
    haz: () => { [...document.querySelectorAll('#view-container .cell-actions button')].find((b) => b.textContent === 'Editar').click(); } },
  { n: 'recibidas-con-datos', vista: 'facturas-recibidas', api: { '/admin/libros/recibidas.json': LIBRO }, ve: '#view-container tr[data-fila]' },
  { n: 'recibidas-vacio', vista: 'facturas-recibidas', api: { '/admin/libros/recibidas.json': { filas: [], miradas: 0, avisos: [] } }, ve: '.fr-empty' },
  { n: 'informes-cargando', vista: 'reports', ve: '#view-container .customers-card p' },
  { n: 'informes-con-datos', vista: 'reports', api: INFORMES, ve: '#view-container .borrador-ret-num' },
  { n: 'informes-sobre-la-base', vista: 'reports', api: INFORMES, ve: '#view-container .alert.warning', haz: pulsa, con: 'Sobre la base' },
  { n: 'informes-perdida', vista: 'reports', api: PERDIDA, ve: '#view-container .borrador-ret-num' },
  { n: 'informes-sin-nadie', vista: 'reports', api: PERDIDA, ve: '#view-container td[colspan="4"]', haz: () => { document.querySelectorAll('#view-container [role="group"] button[aria-pressed="true"]').forEach((b) => b.click()); } },
  { n: 'informes-vacio', vista: 'reports', api: VACIO, ve: '#view-container .report-vat-empty' },
  { n: 'informes-error', vista: 'reports', api: FALLO, ve: '#view-container .customers-card p' },
  { n: 'descargas-fiscal', vista: 'export', api: RECUENTO, ve: '#paquete-trimestre-card' },
  { n: 'descargas-sin-paquete', vista: 'export', api: { ...RECUENTO, '/admin/me': { ...YO, modoEmision: 'receipt' } }, ve: '#portabilidad-card' },
  { n: 'productos-con-datos', vista: 'products', api: CATALOGO, ve: '#view-container td .status-pill-accepted' },
  { n: 'productos-vacio', vista: 'products', api: CATALOGO_VACIO, ve: '#products-empty-catalog' },
  { n: 'productos-elegir-oficio', vista: 'products', api: CATALOGO_VACIO, ve: '#products-trade-ok', haz: () => { document.getElementById('products-empty-catalog').click(); } },
  { n: 'productos-editar', vista: 'products', api: CATALOGO, ve: '#pf-edit-save', haz: () => { [...document.querySelectorAll('#view-container td button')].find((b) => b.textContent === 'Editar').click(); } },
  { n: 'solicitudes-con-datos', vista: 'quote-requests', api: { '/admin/quote-requests': SOLICITUDES }, ve: '#view-container .solicitud-acciones button' },
  { n: 'solicitudes-vacio', vista: 'quote-requests', api: { '/admin/quote-requests': [] }, ve: '#view-container .empty-state' },
  { n: 'solicitudes-error', vista: 'quote-requests', api: { '/admin/quote-requests': { __estado: 500 } }, ve: '#view-container p' },
  // Por debajo de 601 px el buscador de arriba no existe: no se mide ahí.
  { n: 'buscador-con-datos', desde: 601, vista: 'plans', api: { '/admin/search': HALLAZGO }, ve: '#global-search-dropdown .gs-item', haz: buscaYApunta },
  { n: 'buscador-sin-nada', desde: 601, vista: 'plans', api: { '/admin/search': NADA }, ve: '#global-search-dropdown strong', haz: busca },
  { n: 'plantillas-con-datos', vista: 'templates', api: { '/admin/templates': PLANTILLAS }, ve: '#view-container .cell-actions button' },
  { n: 'plantillas-vacio', vista: 'templates', api: { '/admin/templates': [] }, ve: '#view-container .empty-state' },
  { n: 'plantillas-error', vista: 'templates', api: { '/admin/templates': { __estado: 500 } }, ve: '#view-container td[colspan="5"]' },
  { n: 'plantillas-renombrar', foco: true, vista: 'templates', api: { '/admin/templates': PLANTILLAS }, ve: '#rename-tpl-input:focus', haz: boton, con: 'Renombrar' },
  { n: 'editor-tramos', vista: 'quotes-new', api: EDITOR, ve: '#view-container .btn-icon', haz: async () => {
    const s = [...document.querySelectorAll('#view-container select')].find((x) => [...x.options].some((o) => o.value === 'CUSTOM')); s.value = 'CUSTOM'; s.dispatchEvent(new Event('change', { bubbles: true }));
    document.querySelectorAll('.quote-paso, .quote-paso-parte').forEach((b) => b.classList.remove('is-cerrado')); for (let p = s; p.id !== 'view-container'; p = p.parentElement) p.hidden = false; } },
  { n: 'editor-buscando', foco: true, paso: abrirConceptos, vista: 'quotes-new', api: { ...EDITOR, '/admin/products/autocomplete': undefined }, ve: '.pf-autocomplete > div', haz: escribeConcepto },
  { n: 'editor-sin-resultados', foco: true, paso: abrirConceptos, vista: 'quotes-new', api: EDITOR, ve: '.pf-autocomplete > div', haz: escribeConcepto },
  { n: 'editor-usar-plantilla', vista: 'quotes-new', api: EDITOR, ve: '#tpl-list button', haz: boton, con: 'Usar plantilla' },
  { n: 'editor-guardar-plantilla', foco: true, vista: 'quotes-new', api: EDITOR, ve: '#save-tpl-btn', haz: () => {
    document.querySelector('.quote-line__concept input').value = 'Grifo'; document.querySelector('.quote-line__price input').value = '10'; document.querySelector('[aria-label="Más acciones"]')?.click(); [...document.querySelectorAll('button')].find((b) => b.textContent.includes('Guardar como plantilla')).click(); } },
  { n: 'ia-abierta', foco: true, vista: 'quotes-new', api: EDITOR, ve: '#ai-description:focus', haz: () => { window.openAiSuggestModal(() => {}); } },
  { n: 'ia-sin-descripcion', vista: 'quotes-new', api: EDITOR, ve: '#ai-alert.error', haz: pideIa, con: '' },
  { n: 'ia-sugerencias', vista: 'quotes-new', api: { ...EDITOR, '/admin/ai/suggest-quote': IA }, ve: '.ai-linea-supuesta', haz: pideIa, con: 'Cambiar el grifo' },
  { n: 'revisiones-varias', vista: 'quotes-detail', args: { quoteId: 1 }, api: PRESUPUESTO(TRES), ve: '[data-revisiones-lista] a' },
  { n: 'revisiones-unica', vista: 'quotes-detail', args: { quoteId: 1 }, api: PRESUPUESTO([REVISION(1, 0, { vigente: true })]), ve: '[data-revisiones-unica]' },
  { n: 'revisiones-ciega', vista: 'quotes-detail', args: { quoteId: 1 }, api: PRESUPUESTO([]), ve: '[data-revisiones-ciego]' },
  // Con su título puesto: la ficha no lo pide (pone el suyo), pero la pieza lo sabe pintar.
  { n: 'revisiones-con-titulo', vista: 'plans', ve: '[data-revisiones-lista] a', con: TRES, haz: (filas) => { const c = document.getElementById('view-container'); c.innerHTML = ''; window.pintarRevisiones(c, { revisiones: filas }, 1); } },
  { n: 'trabajo-cargando', vista: 'jobs-detail', args: { jobId: 1 }, ve: '#view-container .detail-section p' },
  { n: 'trabajo-tipo', vista: 'jobs-detail', args: { jobId: 1 }, api: FICHA(), ve: '#view-container button[aria-pressed]', haz: abreTipo },
  { n: 'trabajo-consolidar', vista: 'jobs-detail', args: { jobId: 1 }, api: SUELTAS, ve: 'ul li strong', haz: consolida },
  { n: 'trabajo-dictar', vista: 'plans', api: { '/admin/ai/suggest-albaran-lines': DICTADO }, ve: '#voz-res [data-aviso-iva]', haz: dicta, con: BORRADOR },
  { n: 'trabajo-dictar-nada', vista: 'plans', api: { '/admin/ai/suggest-albaran-lines': { lines: [] } }, ve: '#voz-err', haz: dicta, con: BORRADOR },
  // Se abre la hoja y ya: aquí no se pulsa nada que facture.
  { n: 'trabajo-facturar-entregado', vista: 'plans', ve: '.modal input[type="number"]', con: ENTREGADO, haz: (alb) => { window.openFacturarParcialSheet(alb, { refresh() {}, setStatus() {} }); } },
  { n: 'porvalorar-lista', vista: 'partes-oficina', api: OFICINA, ve: '#po-lista button' },
  { n: 'porvalorar-parte', vista: 'partes-oficina', api: OFICINA, ve: '#po-detalle input', haz: () => { document.querySelector('#po-lista button').click(); } },
  { n: 'porvalorar-vacio', vista: 'partes-oficina', api: { '/admin/partes/oficina/pendientes': { firmadosLeidos: 0, pendientes: [] } }, ve: '#po-lista .empty-state' },
  { n: 'nuevo-abierto', vista: 'plans', api: { '/admin/customers': [CLIENTE_DE_PASO] }, ve: '#tn-crear', haz: () => { window.abrirModalTrabajoNuevo(() => {}); } },
  { n: 'nuevo-sin-cliente', vista: 'plans', api: { '/admin/customers': [CLIENTE_DE_PASO] }, ve: '#tn-alert.error', haz: async () => { window.abrirModalTrabajoNuevo(() => {}); await new Promise((f) => setTimeout(f, 200)); document.getElementById('tn-crear').click(); } },
  { n: 'armazon-barra-cobrado', vista: 'plans', ve: '#view-container .progress-fill', haz: () => { document.getElementById('view-container').innerHTML = window.progressBar(40, 'Parcial', { cobrado: 400, aceptado: 1000 }) + window.progressBar(100, 'Pagado', { cobrado: 9999.99, aceptado: 9999.99 }); } },
  { n: 'armazon-pago-pendiente', vista: 'plans', api: { '/admin/me': { ...YO, subscriptionStatus: 'past_due' } }, ve: '#pastdue-portal' },
  { n: 'gasto-alta', vista: 'plans', api: TALLER, ve: '#exp-btn-camara', haz: abreGasto, con: {} },
  { n: 'gasto-alta-foto', vista: 'plans', api: TALLER, ve: '#exp-foto-preview', haz: abreGasto, con: { foto: true } },
  { n: 'gasto-alta-foto-quitada', vista: 'plans', api: TALLER, ve: '#exp-btn-archivo', haz: abreGasto, con: { foto: true, pulsa: 'exp-foto-quitar' } },
  { n: 'gasto-alta-sin-ticket', foco: true, vista: 'plans', api: TALLER, ve: '#exp-concept:focus', haz: abreGasto, con: { pulsa: 'exp-btn-sin-foto' } },
  { n: 'gasto-alta-error', vista: 'plans', api: TALLER, ve: '#exp-error', haz: abreGasto, con: { pulsa: 'exp-save' } },
  { n: 'gasto-desde-trabajo', vista: 'plans', api: TALLER, ve: '#exp-job-fixed', haz: abreGasto, con: { trabajo: { id: 1, quoteId: 11, titulo: LARGO } } },
  { n: 'gasto-editar-con-foto', vista: 'plans', api: TALLER, ve: '#exp-foto-preview', haz: abreGasto, con: { gasto: { ...GASTO, id: 52 } } },
  { n: 'gasto-editar-foto-rota', vista: 'plans', api: TALLER, ve: '#exp-foto-ver', haz: abreGasto, con: { gasto: { ...GASTO, id: 51 } } },
  { n: 'firma-albaran-a-salvo', vista: 'albaran-detail', args: { albaranId: 31 }, api: FIRMADO, ve: '.albaran-caja-firma p' },
  { n: 'firma-albaran-en-el-movil', vista: 'albaran-detail', args: { albaranId: 31 }, api: { '/admin/albaranes/31': { ...BORRADOR, estado: 'emitido' } }, ve: '[data-firma-guardada-aqui] p', haz: conFirmaEnCola,
    con: { vista: 'albaran-detail', args: { albaranId: 31 }, firmas: [{ albaranId: 31, tipo: 'albaran', claveIdempotencia: 'firma:albaran:31' }] } },
  { n: 'firma-parte-en-el-movil', vista: 'parte-detail', args: { parteId: 41 }, api: { '/admin/partes/41': censo('/admin/partes/41') }, ve: '[data-parte-firma-guardada] p', haz: conFirmaEnCola,
    con: { vista: 'parte-detail', args: { parteId: 41 }, firmas: [{ claveIdempotencia: 'firma:parte:41' }] } },
  { n: 'ficha-completa', vista: 'quotes-detail', args: { quoteId: 1 }, api: FICHAP({ tiers: OPCIONES, selectedTierId: 'best', signatureUrl: FIRMA, firmaConTrazo: true, maintenance: SUGERENCIA }, MARGEN(5000, [{ concept: 'Grifo', amount: 12.5 }, { concept: LARGO, amount: 4987.49 }])), ve: '.margin-grid' },
  { n: 'ficha-pierde-dinero', vista: 'quotes-detail', args: { quoteId: 1 }, api: FICHAP({ tiers: OPCIONES, maintenance: PLAN }, MARGEN(-500, [])), ve: '.margin-grid' },
  { n: 'ficha-sin-cliente', vista: 'quotes-detail', args: { quoteId: 1 }, api: FICHAP({ customer: { id: 3 } }), ve: '.detail-dl dd' },
  { n: 'ficha-margen-error', vista: 'quotes-detail', args: { quoteId: 1 }, api: FICHAP({ status: 'sent' }, { __estado: 500 }), ve: '.detail-section p' },
  { n: 'recibidas-error', vista: 'facturas-recibidas', api: { '/admin/libros/recibidas.json': {} }, ve: '.fr-alert' },
].filter((e) => e.n.startsWith(process.env.ESTADOS || ''));
const SIEMPRE = {
  '/admin/me': YO,
  '/admin/merchant': { id: 1, name: 'Ejemplo', defaultCurrency: 'EUR', onboardingCompleted: true },
};

const navegador = await lanzarNavegador(puppeteer, { headless: 'new', args: ['--disable-gpu', '--disable-lcd-text', '--disable-partial-raster'] });
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));

async function lado(etiqueta, arbol, w) {
  const srv = http.createServer((req, res) => {
    const u = req.url.split('?')[0];
    const f = path.join(arbol, 'public', u === '/admin/expenses/52/foto' ? 'icons/icon-192.png' : u.endsWith('/') ? `${u}index.html` : u);
    if (!fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404); return res.end(); }
    const cab = { 'content-type': TIPO[path.extname(f)] || 'application/octet-stream' };
    if (f.endsWith('.html')) cab[CABECERA_CSP_INFORME] = POLITICA_CSP;
    res.writeHead(200, cab);
    return res.end(fs.readFileSync(f));
  });
  const puerto = await levantarServidor(srv, 0);
  const r = {};
  for (const e of ESTADOS.filter((x) => w >= (x.desde || 0))) {
    const page = await navegador.newPage();
    const errores = [];
    page.on('pageerror', (x) => errores.push(String(x.message || x)));
    await page.setBypassServiceWorker(true);
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await page.setViewport({ width: w, height: w < 800 ? 844 : 900, isMobile: w < 800, hasTouch: w < 800 });
    await page.evaluateOnNewDocument((api) => {
      localStorage.clear(); // el editor guarda borrador y se colaba en el estado siguiente
      window.__csp = [];
      document.addEventListener('securitypolicyviolation', (x) => window.__csp.push(`${x.effectiveDirective} ${String(x.sourceFile || 'documento').split('/').pop().split('?')[0] || 'documento'}`));
      const real = window.fetch.bind(window);
      window.fetch = (u, o) => {
        const ruta = new URL(typeof u === 'string' ? u : u.url, location.href).pathname;
        if (ruta in api) return Promise.resolve(new Response(JSON.stringify(api[ruta]), { status: api[ruta].__estado || 200, headers: { 'content-type': 'application/json' } }));
        return /^\/(admin|api|auth)\//.test(ruta) ? new Promise(() => {}) : real(u, o);
      };
    }, { ...SIEMPRE, ...e.api });
    await page.goto(`http://127.0.0.1:${puerto}/dashboard/`, { waitUntil: 'load' });
    await page.waitForFunction(() => typeof window.renderAppView === 'function' && window.appUserRole === 'admin', { timeout: 15000 });
    // Hoja construida y no `<style>`: así el banco no añade un aviso CSP suyo a la cuenta.
    await page.evaluate(() => { const h = new CSSStyleSheet(); h.replaceSync('*,*::before,*::after{transition:none!important;animation:none!important;caret-color:transparent!important}'); document.adoptedStyleSheets = [...document.adoptedStyleSheets, h]; });
    await page.evaluate((v, a) => { window.__csp.length = 0; window.renderAppView(v, a || undefined); }, e.vista, e.args || null);
    await pausa(300);
    const cerrado = e.paso ? await e.paso(page) : null;
    if (cerrado) errores.push(cerrado);
    if (e.haz) await page.evaluate(e.haz, e.con);
    // ALGUNO a la vista, no el primero: en una tabla puede caer en una columna escondida.
    const visto = await page.waitForFunction((q) => [...document.querySelectorAll(q)].some((x) => x.checkVisibility({ visibilityProperty: true }) && x.getBoundingClientRect().width > 0), { timeout: 8000 }, e.ve).then(() => true, () => false);
    await page.evaluate(async (foco) => { if (!foco) document.activeElement?.blur?.(); await document.fonts.ready; }, !!e.foco);
    await pausa(250);
    const foto = path.join(OUT, `${w}-${e.n}-${etiqueta}.png`);
    await page.screenshot({ path: foto, fullPage: true });
    r[e.n] = { visto, foto, errores, ...(await page.evaluate(() => ({
      csp: window.__csp, clases: [...new Set([...document.querySelectorAll('[class]')].flatMap((x) => [...x.classList]))],
      enLinea: document.querySelectorAll('#view-container [style], .modal-overlay [style]').length, esqueletos: document.querySelectorAll('.skeleton').length,
      els: [...document.body.querySelectorAll('*')].filter((x) => x.tagName !== 'SCRIPT').map((x) => { const c = getComputedStyle(x); const s = {}; for (const p of c) s[p] = c.getPropertyValue(p); return { q: x.tagName.toLowerCase() + (x.id ? `#${x.id}` : ''), s }; }),
    }))) };
    await page.close();
  }
  srv.close();
  return r;
}

function pixeles(a, b) {
  const [x, y] = [a, b].map((f) => PNG.sync.read(fs.readFileSync(f)));
  if (x.width !== y.width || x.height !== y.height) return `tamaño ${x.width}x${x.height} → ${y.width}x${y.height}`;
  let n = 0;
  for (let i = 0; i < x.data.length; i += 4) if (x.data.readUInt32LE(i) !== y.data.readUInt32LE(i)) n++;
  return n;
}
const FICHEROS = ['api.js', 'providersView.js', 'facturasRecibidasView.js', 'reportsView.js', 'borradorRetenciones.js', 'exportView.js', 'productsView.js', 'quoteRequestsView.js', 'globalSearch.js', 'templatesView.js', 'quotesView.js', 'aiQuoteAssistant.js', 'quoteRevisiones.js', 'jobDetailView.js', 'parteOficinaView.js', 'jobNuevoModal.js', 'app.js', 'expensesView.js', 'albaranDetailView.js', 'estadoFirma.js', 'quotesDetailView.js'];
const salida = { cuando: new Date().toISOString(), filas: [], diferencias: [] };
const clases = new Set();
let mal = 0, ciegos = 0;
try {
  for (const w of ANCHOS) {
    const a = await lado('antes', ANTES, w), d = await lado('despues', DESPUES, w);
    for (const e of ESTADOS.filter((z) => w >= (z.desde || 0))) {
      const [x, y] = [a[e.n], d[e.n]];
      y.clases.forEach((c) => clases.add(c));
      let estilos = 0;
      if (x.els.length !== y.els.length) estilos = `elementos ${x.els.length} → ${y.els.length}`;
      else x.els.forEach((el, i) => { for (const p in el.s) if (el.s[p] !== y.els[i].s[p]) { estilos++; if (salida.diferencias.length < 60) salida.diferencias.push(`${w} ${e.n} ${el.q} ${p}: ${el.s[p]} → ${y.els[i].s[p]}`); } });
      const de = (l, f) => l.csp.filter((v) => v.endsWith(` ${f}`)).length;
      const fila = { ancho: w, estado: e.n, elementos: x.els.length, esqueletos: x.esqueletos, pixelesDistintos: pixeles(x.foto, y.foto), estilosDistintos: estilos,
        csp: `${x.csp.length} → ${y.csp.length}`, porFichero: Object.fromEntries(FICHEROS.map((f) => [f, `${de(x, f)} → ${de(y, f)}`]).filter(([, v]) => v !== '0 → 0')) };
      if (!x.visto || !y.visto) { fila.CIEGO = `no se vio «${e.ve}»`; ciegos++; }
      if (x.errores.length || y.errores.length) fila.errores = [x.errores, y.errores];
      if (fila.pixelesDistintos !== 0 || estilos !== 0 || (y.errores.length > x.errores.length)) mal++;
      salida.filas.push(fila);
    }
  }
} finally { await navegador.close(); fs.writeFileSync(path.join(OUT, 'medida.json'), `${JSON.stringify(salida, null, 1)}\n`); }
for (const f of salida.filas) console.log(JSON.stringify(f));
console.log(salida.diferencias.slice(0, 20).join('\n'));
const nuevas = [...new Set([...fs.readFileSync(path.join(DESPUES, 'public/dashboard/css/styles.css'), 'utf8').matchAll(/\.((?:skeleton-(?:linea|tarjeta|w)|prov-|fr-periodo|inf-|desc-|prod-|sol-|gs-|plant-|pq-|ia-(?!procedencia)|revi-|trabf-|pov-|tnm-|pcobro-|topbar-rol|galta-|albf-|efirma-|pfic-)[\w-]*)/g)].map((m) => m[1]))];
console.log(`clases nuevas ${nuevas.length}, sin ejercitar: ${nuevas.filter((c) => !clases.has(c)).join(' ') || 'ninguna'}`);
console.log(`${salida.filas.length} pasadas · ${mal} con diferencias · ${ciegos} ciegas`);
process.exit(ciegos ? 2 : mal ? 1 : 0);
