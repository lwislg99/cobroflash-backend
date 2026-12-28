// src/modules/jobs/infra/partePdf.service.ts — SCRUM-1952 · EL PARTE DE TRABAJO, EN PDF.
//
// Pedido del fundador (4-dic-2026): ver el parte firmado «rollo en un PDF de firma». El MOTOR es el de la
// casa —pdfkit, A4, los tokens del PDF del albarán (`albaranPdf.service.ts`, que a su vez calca el del
// presupuesto)— y no uno nuevo. Fichero PROPIO, como el albarán tiene el suyo:
//   · `albaranPdf.service.ts` NO se toca: sus papeles salen byte a byte como salían;
//   · del módulo de documentos fiscales sólo se IMPORTA `loadLogoBuffer`, igual que ya hace el albarán
//     (regla 38: se lee, no se modifica).
//
// 🔴 LO QUE ESTE PAPEL NO LLEVA, Y POR QUÉ:
//   · NI UN IMPORTE. Las líneas son las del técnico (`lineasParaElTecnico`): en el parte real firmado la
//     columna IMPORTE va en blanco, y quien firma en la obra no acepta precios.
//   · NADA FISCAL. Un parte es un documento de trabajo hecho y firmado; no se nombra a Hacienda, ni a
//     ningún documento de cobro, ni siquiera para descartarlo (el pie legal del albarán no se calca). Lo
//     vigila `tests/scrum1952-firma-y-pdf-del-parte.test.mjs` sobre el papel Y sobre este fuente.
//   · NADA QUE NO ESTÉ GUARDADO. Sólo LEE: el parte firmado no cambia y su sello (`contenidoHash`) se
//     imprime tal cual, sin recalcularlo.
//
// No se guarda en disco: se genera en cada petición (un parte firmado no cambia, y así no hay copia vieja
// que servir si el disco efímero de Railway se vacía).
import PDFDocument from 'pdfkit';
import { CAJA_DEL_LOGO, TOPE_DEL_LOGO, pintarLogoElegido } from '../../../core/documentos/tamanoDelLogo'; // SCRUM-1921
import { exigirImagenLegible, firmaLegible } from '../../../core/imagenes/imagenLegible'; // SCRUM-2196
import { loadLogoBuffer } from '../../invoicing/infra/pdf/pdf.service';
import { formatNumeroEs } from '../../../core/utils/utils';
import { ALBARAN_ROTULOS } from '../domain/albaranFirmante';
import type { FirmaParaVer, FirmasParaVer } from '../domain/firmasDelParte';
import { textoParaDocumento } from '../../../core/documentos/sinMarcadorPendiente'; // SCRUM-903
import type { ListaDelParte } from '../domain/listaComprobacion'; // SCRUM-2198k
import { puntosDeCadaFoto, LISTA_PDF_ROTULOS, numerarHojas, pintarLista, pintarResumen, type Lienzo } from './partePdfLista';

// ═══ LOS RÓTULOS DEL PAPEL ═══════════════════════════════════════════════════════════════════════════
// Cada uno con SU firma en su línea (regla 39). Los NUEVOS son los cinco de SCRUM-1952, firmados por el
// orquestador por delegación del fundador (SCRUM-1656 comentario 23199, uso nº53); el resto son literales ya firmados que
// aquí sólo estrenan sitio. Constan en `docs/microcopy/2026-12-04-SCRUM-1952-firma-y-pdf-del-parte.md`.
export const PARTE_PDF_ROTULOS = {
  titulo: 'PARTE DE TRABAJO', // APROBADO por el orquestador por delegación del fundador el 4-dic-2026 (SCRUM-1656 comentario 23199, uso nº53) · R2
  subtitulo: 'Parte {numero} · {fecha}', // APROBADO por el orquestador por delegación del fundador el 4-dic-2026 (SCRUM-1656 comentario 23199, uso nº53) · R3
  cliente: 'Cliente: ', // APROBADO por el orquestador por delegación del fundador el 4-dic-2026 (SCRUM-1656 comentario 23199, uso nº53) · R4
  huella: 'Huella del contenido (SHA-256): {hash}', // APROBADO por el orquestador por delegación del fundador el 4-dic-2026 (SCRUM-1656 comentario 23199, uso nº53) · R5
  // R1, el mismo literal que la ficha del parte; su sitio en el PDF lo confirmó el firmante (SCRUM-1656 comentario 23199, uso nº53).
  firmadoEl: 'Firmado el {fecha} a las {hora}', // APROBADO por el orquestador por delegación del fundador el 4-dic-2026 (SCRUM-1656 comentario 23199, uso nº53) · R1

  // ── Reutilizados del PDF del albarán (`albaranPdf.service.ts`) ─────────────────────────────────
  emisor: 'Emisor: ',
  nif: 'NIF: ',
  whatsapp: 'WhatsApp ',
  pie: 'Generado con YaQu · yaqu.app',
  firmadoPor: ALBARAN_ROTULOS.pdfFirmadoPor, // 'Firmado por: ' (asesor, 5-ago-2026)
  enCalidadDe: ALBARAN_ROTULOS.pdfEnCalidadDe, // 'En calidad de: ' (asesor, 5-ago-2026)

  // ── Reutilizados de la ficha del parte (`parteDetailView.js`, `TEXTOS`, cada uno con su firma allí) ──
  obra: 'Dirección de la obra',
  referencia: 'REF',
  tituloTipo: 'Tipo de intervención',
  tecnicos: 'Técnicos',
  entrada: 'Entrada',
  salida: 'Salida',
  desplazamiento: 'Desplazamientos (nº de viajes)',
  kilometros: 'Kilómetros',
  sinApuntar: 'Sin apuntar',
  manoObra: 'Mano de obra',
  materiales: 'Materiales',
  cantidad: 'Cant.', // APROBADO por el orquestador por delegación del fundador el 23-dic-2026 (SCRUM-1656 comentario 23940)
  // La cabecera de antes de SCRUM-1683: la conservan los partes que ya estaban firmados (`cabeceraDeCantidad`).
  unds: 'UNDS',
  descripcion: 'Descripción',
  sinLineasCerrado: 'No se apuntó nada en este apartado.',
  notas: 'Notas',
  tiempoEnLaObra: 'Tiempo en la obra',
  tramosTotal: 'Total',
  tramoAMano: 'a mano',
  fotos: 'Fotos', // la palabra del albarán, confirmada para el parte en SCRUM-1938 (uso nº48)
  firmasTitulo: 'Firmas',
  firmaCliente: 'Firma del cliente',
  firmaTecnico: 'Firma del técnico',
  faltaCliente: 'Falta la firma del cliente.',
  faltaTecnico: 'Falta la firma del técnico.',
  tipos: {
    reparacion_asistencia: 'Reparación / asistencia',
    mantenimiento: 'Mantenimiento',
    instalacion: 'Instalación',
  } as Record<string, string>,

  lista: LISTA_PDF_ROTULOS, // SCRUM-2198k
} as const;

export interface LineaDelPapel { bloque: string; unds: number | null; descripcion: string }
export interface TramoDelPapel {
  dia: string; inicioHora: string | null; finHora: string | null; duracionMin: number | null;
  origen: string; corriendo: boolean; minutos?: number | null;
}
export interface FotoDelPapel { id?: number; data: Buffer | Uint8Array | null; mime: string | null; texto: string | null; createdAt: Date | string }

export interface PartePdfParams {
  numero: string;
  fecha: Date | string;
  /** La zona del negocio (`zonaDelMerchant`): las fechas del papel son las de SU día. */
  zona: string;
  emisor: { nombre: string | null; nif: string | null; direccion: string | null; telefono: string | null; logoUrl: string | null; logoTamano?: number; logoConTope?: boolean };
  cliente: { nombre: string | null; nif: string | null };
  obra: string | null;
  referencia: string | null;
  tipo: string | null;
  tecnicos: string[];
  entrada: string | null;
  salida: string | null;
  desplazamientos: number | null;
  kilometros: number | null;
  /** Las del técnico: `{bloque, unds, descripcion}`. Ni un precio. */
  lineas: LineaDelPapel[];
  notas: string | null;
  /** `vistaDeTramos`, o `null` si no se pudo leer (entonces la sección no sale). */
  tiempo: { tramos: TramoDelPapel[]; totalCerradosMin: number } | null;
  fotos: FotoDelPapel[];
  firmas: FirmasParaVer;
  contenidoHash: string | null;
  /** SCRUM-2198k · la lista de comprobación que se firmó. Sin ella, el papel es el de siempre, byte a byte. */
  lista?: ListaDelParte | null;
  /** SCRUM-2198ai · el DNI que se copió al firmar el técnico; `null` = no consta. Sin la clave, el papel no lo nombra. */
  dniDelTecnico?: string | null;
}

/**
 * SCRUM-1683 · DESDE CUÁNDO LA CANTIDAD SE ROTULA «Cant.»: el 28-dic-2026 a las 00:00 de Madrid.
 *
 * Condición de la firma (SCRUM-1656 comentario 23940): el PDF de los partes YA FIRMADOS no cambia. Este papel
 * no se guarda —se genera en cada petición—, así que la diferencia tiene que salir del propio parte, y lo que
 * dice cuándo quedó cerrado su contenido es su PRIMERA firma. La fecha va por DELANTE del despliegue a
 * propósito: con una anterior, un parte firmado entre ella y el despliegue habría salido con «UNDS» y después
 * con «Cant.». No se mueve hacia atrás nunca, y hacia delante sólo antes de que llegue.
 */
const CANTIDAD_DESDE = Date.parse('2026-12-27T23:00:00.000Z');

function cabeceraDeCantidad(firmas: FirmasParaVer): string {
  const instantes = [firmas?.cliente?.at, firmas?.tecnico?.at].filter((at): at is string => !!at).map((at) => Date.parse(at));
  return instantes.length && Math.min(...instantes) < CANTIDAD_DESDE ? PARTE_PDF_ROTULOS.unds : PARTE_PDF_ROTULOS.cantidad;
}

/** «1 h 15 min» — la misma forma que la ficha del parte (`enHorasYMinutos`). */
function enHorasYMinutos(minutos: number): string {
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  if (h && m) return `${h} h ${m} min`;
  if (h) return `${h} h`;
  return `${m} min`;
}

function rellenar(plantilla: string, datos: Record<string, string>): string {
  return plantilla.replace(/\{(\w+)\}/g, (_, k) => (k in datos ? datos[k] : `{${k}}`));
}

/**
 * SCRUM-903 · Lo que este papel imprime de una FUENTE —sus rótulos y el «en calidad de» de cada firma—
 * pasa por el filtro de marcadores, como en el albarán. Se mira ANTES de abrir el documento y fuera de
 * todo `try`: el bloque de firma lleva un `catch` para el trazo, y un error tragado ahí sería un parte
 * firmado sin su firma. Un marcador encontrado aquí no se imprime: el PDF no se genera.
 * (Una línea de calidad desconocida ya llega a `null` desde `firmasDelParte.ts`; esto es lo que impide
 * que otra vía la traiga cruda.)
 */
function sinMarcadoresEnElPapel(p: PartePdfParams): void {
  const recorrer = (v: unknown, donde: string): void => {
    if (typeof v === 'string') textoParaDocumento(v, donde);
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) recorrer(x, `${donde}.${k}`);
  };
  recorrer(PARTE_PDF_ROTULOS, 'parte · rótulo');
  textoParaDocumento(p.firmas?.cliente?.calidad, 'parte · en calidad de (cliente)');
  textoParaDocumento(p.firmas?.tecnico?.calidad, 'parte · en calidad de (técnico)');
}

export async function generatePartePdf(p: PartePdfParams): Promise<Buffer> {
  sinMarcadoresEnElPapel(p);
  const R = PARTE_PDF_ROTULOS;
  // Tokens de DESIGN.md adaptados a papel (los mismos del PDF del albarán).
  const INK = '#0f1c17';
  const BODY = '#3f4a45';
  const MUTED = '#6b756f';
  const BORDER = '#e7e9e5';
  const BG = '#f6f7f5';
  const BRAND = '#16a34a';

  const logoBuf = await loadLogoBuffer(p.emisor.logoUrl);
  const doc = new PDFDocument({ size: 'A4', margin: 50, bufferPages: !!p.lista });
  const trozos: Buffer[] = [];
  doc.on('data', (t: Buffer) => trozos.push(t));
  const acabado = new Promise<Buffer>((ok, mal) => {
    doc.on('end', () => ok(Buffer.concat(trozos)));
    doc.on('error', mal);
  });

  const M = 50;
  const W = doc.page.width - M * 2;
  const abajo = () => doc.page.height - doc.page.margins.bottom;
  const sitio = (alto: number) => { if (doc.y + alto > abajo()) doc.addPage(); };

  function brandBand() {
    const px = doc.x, py = doc.y;
    doc.save();
    doc.rect(0, 0, doc.page.width, 5).fill(BRAND);
    doc.restore();
    doc.fillColor('#000');
    doc.x = px; doc.y = py;
  }
  brandBand();
  doc.on('pageAdded', brandBand);

  const fmtDia = (d: Date | string) =>
    new Date(d).toLocaleDateString('es-ES', { timeZone: p.zona, day: '2-digit', month: '2-digit', year: 'numeric' });
  // Un `dia` de tramo ya viene como «AAAA-MM-DD» en la zona del negocio: se reordena, no se vuelve a convertir.
  const fmtDiaISO = (iso: string) => (/^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : iso);

  const rotuloYValor: Lienzo['rotuloYValor'] = (rotulo, valor, ...mas) => {
    doc.fontSize(10).font('Helvetica-Bold').fillColor(INK).text(rotulo, M, doc.y, { continued: true })
      .font('Helvetica').fillColor(BODY).text(valor, { continued: mas.length > 0 });
    mas.forEach(([r, v], i) => doc.font('Helvetica-Bold').fillColor(INK).text(r, { continued: true })
      .font('Helvetica').fillColor(BODY).text(v, { continued: i < mas.length - 1 }));
  };
  /** `conLoSuyo`: lo que tiene que caber debajo del título para que no se quede solo al pie (SCRUM-2198af). Sin decirlo, lo de siempre. */
  const tituloDeSeccion = (t: string, conLoSuyo = 0) => {
    sitio(40 + conLoSuyo);
    doc.moveDown(0.6);
    doc.fontSize(11).font('Helvetica-Bold').fillColor(INK).text(t, M, doc.y);
    doc.moveDown(0.3);
  };

  // ── Cabecera: logo a la izquierda, título a la derecha (patrón del albarán) ──────────────────
  const hY = doc.y;
  // SCRUM-1921 · con otro tamaño lo pinta esta línea; al 100, la de siempre.
  const subtitulo = rellenar(R.subtitulo, { numero: p.numero, fecha: fmtDia(p.fecha) });
  const deLogo = pintarLogoElegido(doc, logoBuf, p.emisor.logoTamano, CAJA_DEL_LOGO.documento, M, hY,
    { conTope: p.emisor.logoConTope, tope: TOPE_DEL_LOGO.parte, cabecera: [[16, R.titulo], [11, subtitulo]] });
  if (logoBuf && deLogo.enNormal) {
    try { exigirImagenLegible(logoBuf); doc.image(logoBuf, M, hY, { height: 40, fit: [110, 40] }); } catch { /* logo inválido: sale sin él */ }
  }
  const wTexto = M + W - deLogo.xTexto;
  doc.fontSize(16).font('Helvetica-Bold').fillColor(INK).text(R.titulo, deLogo.xTexto, hY, { width: wTexto, align: 'right' });
  doc.fontSize(11).font('Helvetica').fillColor(MUTED)
    .text(subtitulo, { width: wTexto, align: 'right' });
  doc.y = Math.max(doc.y, hY + deLogo.hueco);
  doc.x = M;
  doc.moveDown(1);

  // ── Emisor y cliente ─────────────────────────────────────────────────────────────────────────
  rotuloYValor(R.emisor, p.emisor.nombre || '—');
  if (p.emisor.nif) doc.fontSize(10).font('Helvetica').fillColor(BODY).text(`${R.nif}${p.emisor.nif}`);
  if (p.lista?.autorizacion) doc.fontSize(10).font('Helvetica').fillColor(BODY).text(`${R.lista.autorizacion}${p.lista.autorizacion}`); // SCRUM-2198ai
  if (p.emisor.direccion) doc.fontSize(10).font('Helvetica').fillColor(BODY).text(p.emisor.direccion);
  if (p.emisor.telefono) doc.fontSize(10).font('Helvetica').fillColor(BODY).text(`${R.whatsapp}${p.emisor.telefono}`);
  doc.moveDown(0.5);
  rotuloYValor(R.cliente, p.cliente.nombre || '—');
  if (p.cliente.nif) doc.fontSize(10).font('Helvetica').fillColor(BODY).text(`${R.nif}${p.cliente.nif}`);
  doc.moveDown(0.5);

  // ── Datos del parte: lo que no está apuntado NO se inventa ───────────────────────────────────
  if (p.obra) rotuloYValor(`${R.obra}: `, p.obra);
  if (p.referencia) rotuloYValor(`${R.referencia}: `, p.referencia);
  if (p.tipo && R.tipos[p.tipo]) rotuloYValor(`${R.tituloTipo}: `, R.tipos[p.tipo]);
  if (p.tecnicos.length) rotuloYValor(`${R.tecnicos}: `, p.tecnicos.join(', '));
  const oSinApuntar = (v: string | null) => (v && String(v).trim() ? String(v) : R.sinApuntar);
  rotuloYValor(`${R.entrada}: `, oSinApuntar(p.entrada));
  rotuloYValor(`${R.salida}: `, oSinApuntar(p.salida));
  rotuloYValor(`${R.desplazamiento}: `, p.desplazamientos === null || p.desplazamientos === undefined ? R.sinApuntar : String(p.desplazamientos));
  rotuloYValor(`${R.kilometros}: `, p.kilometros === null || p.kilometros === undefined ? R.sinApuntar : formatNumeroEs(p.kilometros));

  // ── La lista de comprobación (SCRUM-2198k): es lo que se vino a hacer, así que va antes que las líneas ──
  const fotos = p.fotos.filter((f) => f && f.data && (f.data as any).length);
  const lienzo: Lienzo = {
    doc, margen: M, ancho: W, abajo, tituloDeSeccion, rotuloYValor, rellenar, fecha: fmtDiaISO,
    color: { tinta: INK, texto: BODY, suave: MUTED, borde: BORDER, fondo: BG },
    rotulos: { cantidad: R.cantidad, descripcion: R.descripcion, vacio: R.sinLineasCerrado },
  };
  if (p.lista) pintarLista(p.lista, new Map(fotos.flatMap((f, i) => (f.id === undefined ? [] : [[f.id, i + 1] as const]))), lienzo);

  // ── Las líneas, por bloque y en el orden del papel: mano de obra y después materiales ────────
  const colUnds = 70;
  const rotuloCantidad = cabeceraDeCantidad(p.firmas);
  const pad = 6;
  for (const [bloque, rotulo] of [['mano_obra', R.manoObra], ['materiales', R.materiales]] as const) {
    const suyas = p.lineas.filter((l) => l && l.bloque === bloque);
    const altoDeLinea = (desc: string) => Math.max(20, doc.fontSize(10).font('Helvetica').heightOfString(desc, { width: W - colUnds - pad * 2 }) + 10);
    tituloDeSeccion(rotulo, p.lista && suyas.length ? 20 + altoDeLinea(String(suyas[0].descripcion ?? '')) : 0);
    if (!suyas.length) {
      doc.fontSize(10).font('Helvetica').fillColor(MUTED).text(R.sinLineasCerrado, M, doc.y);
      continue;
    }
    sitio(40);
    const yCab = doc.y;
    doc.save(); doc.rect(M, yCab, W, 20).fill(BG); doc.restore();
    doc.fontSize(9).font('Helvetica-Bold').fillColor(MUTED);
    doc.text(rotuloCantidad, M + pad, yCab + 6, { width: colUnds - pad * 2, align: 'right' });
    doc.text(R.descripcion, M + colUnds + pad, yCab + 6, { width: W - colUnds - pad * 2 });
    doc.y = yCab + 20;
    for (const l of suyas) {
      const desc = String(l.descripcion ?? '');
      const alto = altoDeLinea(desc);
      sitio(alto);
      const y = doc.y;
      doc.fillColor(BODY).text(l.unds === null || l.unds === undefined ? '' : formatNumeroEs(Number(l.unds)), M + pad, y + 5, { width: colUnds - pad * 2, align: 'right' });
      doc.fillColor(INK).text(desc, M + colUnds + pad, y + 5, { width: W - colUnds - pad * 2 });
      doc.moveTo(M, y + alto).lineTo(M + W, y + alto).strokeColor(BORDER).lineWidth(0.5).stroke();
      doc.y = y + alto;
    }
    doc.x = M;
  }

  if (p.notas && p.notas.trim()) {
    tituloDeSeccion(R.notas);
    doc.fontSize(10).font('Helvetica').fillColor(BODY).text(p.notas, M, doc.y, { width: W });
  }

  // ── El tiempo (SCRUM-1939): sólo lo cerrado; un parte firmado no tiene tramo corriendo ───────
  const tramos = (p.tiempo?.tramos ?? []).filter((t) => !t.corriendo);
  if (tramos.length) {
    tituloDeSeccion(R.tiempoEnLaObra);
    for (const t of tramos) {
      sitio(16);
      const esRato = t.inicioHora === null && t.finHora === null;
      const cuando = esRato ? `+ ${enHorasYMinutos(t.duracionMin ?? 0)}` : `${t.inicioHora ?? ''} – ${t.finHora ?? ''}`;
      const cuanto = esRato ? '' : ` · ${enHorasYMinutos(t.duracionMin ?? 0)}`;
      const aMano = t.origen === 'manual' ? ` · ${R.tramoAMano}` : '';
      doc.fontSize(10).font('Helvetica').fillColor(BODY).text(`${fmtDiaISO(t.dia)} · ${cuando}${cuanto}${aMano}`, M, doc.y);
    }
    doc.moveDown(0.2);
    doc.fontSize(10).font('Helvetica-Bold').fillColor(INK).text(`${R.tramosTotal}: `, M, doc.y, { continued: true })
      .text(enHorasYMinutos(p.tiempo?.totalCerradosMin ?? 0));
  }

  // ── Las fotos, en miniatura (SCRUM-1938) ─────────────────────────────────────────────────────
  // pdfkit lee JPEG y PNG; una foto que no sabe abrir (WebP) o sin bytes se salta sin tumbar el papel.
  // Con lista van numeradas, que es como las nombra cada punto; y la que no se puede abrir deja su hueco dicho.
  if (fotos.length) {
    const lado = 110;
    const hueco = 12;
    const porFila = Math.max(1, Math.floor((W + hueco) / (lado + hueco)));
    const suyos = p.lista ? puntosDeCadaFoto(p.lista) : null; // SCRUM-2198af
    const pieDe = (f: (typeof fotos)[number], i: number) => {
      const pie = [p.lista ? rellenar(R.lista.foto, { n: String(i + 1) }) : null, f.texto && String(f.texto).trim() ? String(f.texto).trim() : null, fmtDia(f.createdAt)].filter(Boolean).join(' · ');
      return [pie, ...((f.id !== undefined && suyos?.get(f.id)) || [])].join('\n');
    };
    /** Lo que ocupan los pies de la fila que empieza en `i`. Con lista son largos: dicen el punto entero. */
    const altoDePies = (i: number) => Math.max(...fotos.slice(i, i + porFila).map((f, k) => doc.fontSize(8).font('Helvetica').heightOfString(pieDe(f, i + k), { width: lado })));
    tituloDeSeccion(R.fotos, p.lista ? lado + 3 + altoDePies(0) : 0);
    let col = 0;
    let yFila = doc.y;
    let altoFila = 0;
    for (const [i, f] of fotos.entries()) {
      if (col === 0) {
        if (yFila + lado + (p.lista ? 3 + altoDePies(i) : 30) > abajo()) { doc.addPage(); yFila = doc.y; }
        altoFila = 0;
      }
      const x = M + col * (lado + hueco);
      let puesta = false;
      try {
        exigirImagenLegible(f.data as any); // SCRUM-2196
        doc.image(Buffer.from(f.data as any), x, yFila, { fit: [lado, lado], align: 'center', valign: 'center' });
        puesta = true;
      } catch { /* formato que pdfkit no lee */ }
      if (!puesta && p.lista) {
        doc.fontSize(8).font('Helvetica').fillColor(MUTED).text(R.lista.fotoIlegible, x + 8, yFila + lado / 2 - 8, { width: lado - 16, align: 'center' });
        puesta = true;
      }
      if (puesta) {
        doc.rect(x, yFila, lado, lado).strokeColor(BORDER).lineWidth(0.5).stroke();
        doc.fontSize(8).font('Helvetica').fillColor(MUTED).text(pieDe(f, i), x, yFila + lado + 3, { width: lado });
        altoFila = Math.max(altoFila, doc.y - yFila);
        col++;
      }
      if (col === porFila) { col = 0; yFila += altoFila + hueco; }
    }
    doc.x = M;
    doc.y = col === 0 ? yFila : yFila + altoFila + hueco;
  }

  // ── Las dos firmas: las del papel, «FIRMA CLIENTE» y «FIRMA TÉCNICO» (SCRUM-653) ────────────
  // SCRUM-1993 (fundador, 9-dic, con su PDF real: «salen las firmas en lista no horizontales»). Iban una
  // DEBAJO de otra, y con 2 fotos y el tiempo la del técnico caía SOLA a la página 2 con la huella. Ahora:
  //   ① DOS COLUMNAS lado a lado, 50/50 (el PDF del presupuesto lleva una sola firma: no hay patrón de
  //     columnas que calcar). Cada celda, lo que ya llevaba: trazo, «Firmado por», «En calidad de», fecha.
  //   ② El bloque —título, las dos celdas, la huella y el pie— NO se parte: se MIDE antes de pintar, con la
  //     misma función que pinta (`celdaDeFirma` con `pintar = false`), y si no cabe salta ENTERO de página.
  //   ③ La huella SHA-256 y «Generado con YaQu» son el pie de ese bloque: van con él.
  // Cero rótulos nuevos: los mismos literales de SCRUM-1952, en otro sitio.
  const HUECO_FIRMAS = 20;
  const colFirma = (W - HUECO_FIRMAS) / 2;
  const ALTO_TRAZO = 80;
  /**
   * Pinta (o sólo mide, con `pintar = false`) una celda de firma en `x`, empezando en `y`; devuelve su alto.
   * Las alturas salen de `heightOfString` y el cursor se fija a mano en cada paso, así que medir y pintar
   * recorren el MISMO camino y no pueden divergir. El rótulo de «Firmado por» / «En calidad de» se mide en
   * negrita entero: algo más ancho que lo que se pinta, así que la medida nunca se queda corta.
   */
  const celdaDeFirma = (x: number, y0: number, rotulo: string, f: FirmaParaVer | null, falta: string, pintar: boolean, dni?: string | null): number => {
    let y = y0;
    const linea = (txt: string, tam: number, fuente: string, color: string) => {
      doc.fontSize(tam).font(fuente);
      const alto = doc.heightOfString(txt, { width: colFirma });
      if (pintar) doc.fillColor(color).text(txt, x, y, { width: colFirma });
      y += alto;
    };
    const rotuloValor = (rot: string, valor: string) => {
      doc.fontSize(9).font('Helvetica-Bold');
      const alto = doc.heightOfString(rot + valor, { width: colFirma });
      if (pintar) {
        doc.fillColor(INK).text(rot, x, y, { width: colFirma, continued: true })
          .font('Helvetica').fillColor(BODY).text(valor);
      }
      y += alto;
    };
    linea(rotulo, 10, 'Helvetica-Bold', INK);
    y += 4;
    if (!f) {
      linea(falta, 10, 'Helvetica', MUTED);
      return y - y0;
    }
    if (f.trazo) {
      // Mismo cuidado que el albarán (SCRUM-1589): con `y` explícito pdfkit no baja el cursor tras la
      // imagen, así que se baja a la caja entera. Un trazo corrupto no tumba el papel: sale sin imagen.
      if (!pintar) y += ALTO_TRAZO + 4;
      else {
        try {
          if (!firmaLegible(f.trazo)) throw new Error('imagen_ilegible'); // SCRUM-2196
          doc.image(Buffer.from(f.trazo.replace(/^data:image\/\w+;base64,/, ''), 'base64'), x, y, { fit: [Math.min(200, colFirma), ALTO_TRAZO] });
          y += ALTO_TRAZO + 4;
        } catch { /* trazo corrupto: la celda sale sin imagen */ }
      }
    }
    if (f.nombre) rotuloValor(R.firmadoPor, f.nombre);
    if (dni !== undefined) rotuloValor(R.nif, dni || R.lista.noConsta); // SCRUM-2198ai
    if (f.calidad) rotuloValor(R.enCalidadDe, f.calidad);
    linea(rellenar(R.firmadoEl, { fecha: f.fecha, hora: f.hora }), 8, 'Helvetica', MUTED);
    return y - y0;
  };
  const huella = p.contenidoHash ? rellenar(R.huella, { hash: p.contenidoHash }) : null;
  const altoCeldas = Math.max(
    celdaDeFirma(M, 0, R.firmaCliente, p.firmas.cliente, R.faltaCliente, false),
    celdaDeFirma(M + colFirma + HUECO_FIRMAS, 0, R.firmaTecnico, p.firmas.tecnico, R.faltaTecnico, false, p.dniDelTecnico),
  );
  doc.fontSize(11).font('Helvetica-Bold');
  const altoTitulo = doc.heightOfString(R.firmasTitulo, { width: W }) + doc.currentLineHeight(true);
  doc.fontSize(7).font('Helvetica');
  const altoHuella = huella ? doc.heightOfString(huella, { width: W }) + 10 : 0;
  doc.fontSize(8).font('Helvetica');
  const altoPie = doc.currentLineHeight(true) * 2 + 10;
  // Holgura (16): los `moveDown` del título usan la altura de línea de la fuente que haya en ese momento.
  const altoBloque = altoTitulo + altoCeldas + altoHuella + altoPie + 16;
  // Salta entero si no cabe… salvo que ya esté arriba del todo: un bloque que no cabe ni en una página
  // limpia no ganaría nada con otra en blanco delante.
  const hojaDeAntes = doc.page;
  if (doc.y + altoBloque > abajo() && doc.y > doc.page.margins.top) doc.addPage();
  // SCRUM-2198k · solas en su hoja no dirían qué se firma: van con el resumen de la lista.
  if (p.lista && doc.page !== hojaDeAntes) pintarResumen(p.lista, lienzo);

  tituloDeSeccion(R.firmasTitulo);
  const yFirmas = doc.y;
  const altoCli = celdaDeFirma(M, yFirmas, R.firmaCliente, p.firmas.cliente, R.faltaCliente, true);
  const altoTec = celdaDeFirma(M + colFirma + HUECO_FIRMAS, yFirmas, R.firmaTecnico, p.firmas.tecnico, R.faltaTecnico, true, p.dniDelTecnico);
  doc.x = M;
  doc.y = yFirmas + Math.max(altoCli, altoTec);

  // ── La huella del contenido, tal cual se selló (no se recalcula): pie del bloque de firmas ──────
  if (huella) {
    doc.y += 10;
    doc.fontSize(7).font('Helvetica').fillColor(MUTED).text(huella, M, doc.y, { width: W });
  }

  // ── Pie ──────────────────────────────────────────────────────────────────────────────────────
  doc.moveDown(1);
  doc.fontSize(8).font('Helvetica').fillColor(MUTED).text(R.pie, M, doc.y, { width: W, align: 'center' });

  if (p.lista) numerarHojas(rellenar(R.subtitulo, { numero: p.numero, fecha: fmtDia(p.fecha) }), p.lista, lienzo);
  doc.end();
  return acabado;
}
