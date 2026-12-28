// src/modules/jobs/infra/partePdfLista.ts — SCRUM-2198k
//
// LA LISTA DE COMPROBACIÓN EN EL PAPEL DEL PARTE: qué lista y con qué norma, qué instalación, los puntos de ESTA visita
// con su resultado y las piezas cambiadas. La llama `partePdf.service.ts` solo si el parte lleva lista.
//
// Solo pinta lo que el parte guarda y se firmó. No dice que la revisión esté completa ni que cumpla la norma.
import { formatNumeroEs } from '../../../core/utils/utils';
import { listaParaVer, type ListaDelParte } from '../domain/listaComprobacion';
import { sinContestar, type Casilla, type ResultadoPunto } from '../domain/listasDeAlarmas';

/** APROBADOS por el orquestador por delegación del fundador el 27-dic-2026 (SCRUM-2198 comentario 25126); «Bien», «Mal» y «No aplica», en el 25086. */
export const LISTA_PDF_ROTULOS = {
  titulo: 'Lista de comprobación',
  lista: 'Lista: ',
  version: '{nombre} · versión {version}',
  norma: 'Norma de referencia: ',
  fechaNorma: '{norma} · texto del {fecha}',
  instalacion: 'Instalación: ',
  // SCRUM-2198ai · APROBADOS por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25352)
  marcaYModelo: 'Marca y modelo',
  serie: 'Número de serie',
  aparatos: 'Aparatos de la instalación',
  aparato: 'Aparato',
  noConsta: 'No consta',
  autorizacion: 'Nº de autorización: ',
  resumen: 'Resultado: ',
  soloPendientes: 'En esta visita solo se miran los puntos que quedaron pendientes.',
  punto: 'Punto',
  resultado: 'Resultado',
  resultados: { bien: 'Bien', mal: 'Mal', no_aplica: 'No aplica' } satisfies Record<ResultadoPunto, string>,
  sinContestar: 'Sin contestar',
  malSinNota: 'Falta decir qué falla: cuenta como sin contestar.',
  nota: 'Nota: ',
  fotos: 'Fotos: ',
  foto: 'Foto {n}',
  puntoDeLaFoto: 'Punto: {punto}', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25303)
  fotoIlegible: 'Esta foto no se puede imprimir.',
  piezas: 'Piezas cambiadas',
  pagina: 'Página {n} de {total}',
} as const;

const R = LISTA_PDF_ROTULOS;

/** Lo que presta el papel del parte: su documento, sus colores y sus piezas de siempre. */
export interface Lienzo {
  doc: PDFKit.PDFDocument;
  margen: number;
  ancho: number;
  color: { tinta: string; texto: string; suave: string; borde: string; fondo: string };
  abajo: () => number;
  tituloDeSeccion: (t: string, conLoSuyo?: number) => void;
  rotuloYValor: (rotulo: string, valor: string, ...mas: [rotulo: string, valor: string][]) => void;
  rellenar: (plantilla: string, datos: Record<string, string>) => string;
  /** «AAAA-MM-DD» → «DD/MM/AAAA». */
  fecha: (iso: string) => string;
  /** Los de las tablas del parte, para que digan lo mismo. */
  rotulos: { cantidad: string; descripcion: string; vacio: string };
}

const PAD = 6;
const CABECERA = 20;

const clave = (c: Casilla) => `${c.puntoId}/${c.elementoId ?? ''}`;
const pendientesDe = (l: ListaDelParte) => new Set((listaParaVer({ checklist: l }).checklist?.faltan ?? []).map(clave));

const marcaYModelo = (e: ListaDelParte['elementos'][number]) => [e.marca, e.modelo].filter(Boolean).join(' ') || R.noConsta;

/** Qué lista, de qué instalación y cuántos hay de cada. Va al empezar, y otra vez sobre las firmas si caen solas en una hoja. */
export function pintarResumen(l: ListaDelParte, z: Lienzo, conNorma = false): void {
  const pendientes = pendientesDe(l);
  z.rotuloYValor(R.lista, z.rellenar(R.version, { nombre: l.lista.nombre, version: String(l.lista.version) }));
  if (conNorma && l.lista.norma) {
    z.rotuloYValor(R.norma, l.lista.fechaNorma ? z.rellenar(R.fechaNorma, { norma: l.lista.norma, fecha: z.fecha(l.lista.fechaNorma) }) : l.lista.norma);
  }
  if (l.instalacion) z.rotuloYValor(R.instalacion, [l.instalacion.nombre, l.instalacion.ubicacion].filter(Boolean).join(' · '));
  // SCRUM-2198ai · solo al empezar: sobre las firmas basta con decir qué instalación es.
  if (conNorma && l.instalacion && l.autorizacion !== undefined) {
    z.rotuloYValor(`${R.marcaYModelo}: `, `${marcaYModelo(l.instalacion)} · `, [`${R.serie}: `, l.instalacion.serie || R.noConsta]);
  }
  const cuantos = (r: ResultadoPunto) => l.respuestas.filter((x) => x.resultado === r && !pendientes.has(clave(x))).length;
  z.rotuloYValor(R.resumen, [
    ...(['bien', 'mal', 'no_aplica'] as const).map((r) => `${R.resultados[r]}: ${cuantos(r)}`),
    `${R.sinContestar}: ${pendientes.size}`,
  ].join(' · '));
}

/** SCRUM-2198af · De qué punto es cada foto, para decirlo debajo de ella. La que no es de ninguno no sale aquí. */
export function puntosDeCadaFoto(l: ListaDelParte): Map<number, string[]> {
  const de = new Map<number, string[]>();
  for (const r of l.respuestas) {
    const punto = l.lista.items.find((p) => p.id === r.puntoId);
    if (!punto) continue;
    const equipo = l.elementos.find((e) => e.id === r.elementoId);
    const dice = R.puntoDeLaFoto.replace('{punto}', () => [punto.texto, equipo?.nombre, equipo?.ubicacion].filter(Boolean).join(' · '));
    for (const f of r.fotos) de.set(f.id, [...(de.get(f.id) ?? []), dice]);
  }
  return de;
}

/** @param numeroDeFoto el número con el que sale cada foto en el apartado «Fotos» del mismo papel. */
export function pintarLista(l: ListaDelParte, numeroDeFoto: ReadonlyMap<number, number>, z: Lienzo): void {
  const { doc, margen: M, ancho: W, color } = z;
  const respuestas = new Map(l.respuestas.map((r) => [clave(r), r]));
  const pendientes = pendientesDe(l);
  const equipo = (id: number | null) => {
    const e = l.elementos.find((x) => x.id === id);
    return e ? [e.nombre, e.ubicacion].filter(Boolean).join(' · ') : '';
  };

  // ── Qué lista, con qué norma y de qué instalación ────────────────────────────────────────────
  z.tituloDeSeccion(R.titulo);
  pintarResumen(l, z, true);
  if (l.casillas.length < sinContestar(l.lista.items, l.elementos.map((e) => e.id), []).length) {
    doc.fontSize(9).font('Helvetica').fillColor(color.suave).text(R.soloPendientes, M, doc.y, { width: W });
  }
  doc.y += 8;

  const altoDe = (txt: string, ancho: number, tam: number, fuente = 'Helvetica') => doc.fontSize(tam).font(fuente).heightOfString(txt, { width: ancho });
  const raya = (y: number) => doc.moveTo(M, y).lineTo(M + W, y).strokeColor(color.borde).lineWidth(0.5).stroke();
  const banda = (pintar: (y: number) => void) => {
    const y = doc.y;
    doc.save(); doc.rect(M, y, W, CABECERA).fill(color.fondo); doc.restore();
    doc.fontSize(9).font('Helvetica-Bold').fillColor(color.suave);
    pintar(y + 6);
    doc.y = y + CABECERA;
  };

  // ── Los aparatos, con lo que decía su ficha al firmar (SCRUM-2198ai) ─────────────────────────
  if (l.autorizacion !== undefined && l.elementos.length) {
    const anchos = [W - 300, 170, 130];
    const equis = [M, M + anchos[0], M + anchos[0] + anchos[1]];
    const celdas = (textos: string[], y: number) => textos.forEach((t, i) => doc.text(t, equis[i] + PAD, y, { width: anchos[i] - PAD * 2 }));
    const filas = l.elementos.map((e) => {
      const textos = [equipo(e.id), marcaYModelo(e), e.serie || R.noConsta];
      return { textos, alto: Math.max(...textos.map((t, i) => altoDe(t, anchos[i] - PAD * 2, 10))) + 8 };
    });
    z.tituloDeSeccion(R.aparatos, CABECERA + filas[0].alto);
    filas.forEach(({ textos, alto }, i) => {
      const salta = doc.y + (i === 0 ? CABECERA : 0) + alto > z.abajo();
      if (salta) doc.addPage();
      if (salta || i === 0) banda((y) => celdas([R.aparato, R.marcaYModelo, R.serie], y));
      const y = doc.y;
      doc.fontSize(10).font('Helvetica').fillColor(color.texto);
      celdas(textos, y + 4);
      raya(y + alto);
      doc.y = y + alto;
    });
    doc.x = M;
    doc.y += 12;
  }

  // ── Los puntos de esta visita ────────────────────────────────────────────────────────────────
  const colRes = 86;
  const cabecera = () => banda((y) => {
    doc.text(R.punto, M + PAD, y, { width: W - colRes - PAD * 2 });
    doc.text(R.resultado, M + W - colRes + PAD, y, { width: colRes - PAD * 2 });
  });
  /** Un título dentro de la tabla: la sección, o el punto que se repite por cada detector. */
  const rotulo = (txt: string, tam: number, fuente: string, pintar: boolean): number => {
    const alto = altoDe(txt, W - PAD * 2, tam, fuente) + 9;
    if (pintar) {
      const y = doc.y;
      doc.fillColor(color.tinta).text(txt, M + PAD, y + 6, { width: W - PAD * 2 });
      doc.y = y + alto;
    }
    return alto;
  };
  const seccionDe = (txt: string, pintar: boolean) => rotulo(txt, 10, 'Helvetica-Bold', pintar);
  const puntoDe = (txt: string, pintar: boolean) => rotulo(txt, 10, 'Helvetica', pintar);

  let seccion: string | null = null;
  let puntoAbierto: string | null = null;
  for (const [i, c] of l.casillas.entries()) {
    const punto = l.lista.items.find((p) => p.id === c.puntoId);
    if (!punto) continue;
    const r = respuestas.get(clave(c));
    const pendiente = pendientes.has(clave(c));
    const resultado = r?.resultado ? R.resultados[r.resultado] : R.sinContestar;
    const numeros = (r?.fotos ?? []).flatMap((f) => numeroDeFoto.get(f.id) ?? []).sort((a, b) => a - b);
    const detalle = [
      r?.resultado && pendiente ? R.malSinNota : null,
      r?.nota ? R.nota + r.nota : null,
      numeros.length ? R.fotos + numeros.join(', ') : null,
    ].filter((x): x is string => x !== null);

    const porElemento = c.elementoId !== null;
    const texto = porElemento ? equipo(c.elementoId) : punto.texto;
    const x = M + PAD + (porElemento ? 12 : 0);
    const ancho = W - colRes - PAD - (x - M);
    const altos = detalle.map((d) => altoDe(d, ancho, 9) + 2);
    const altoTexto = altoDe(texto, ancho, 10);
    const alto = altoTexto + altos.reduce((a, b) => a + b, 0) + 8;

    // Un título no se queda solo al pie: cuenta con su primera fila. Al saltar de página se repite todo.
    const abreSeccion = punto.seccion !== seccion;
    const abrePunto = porElemento && punto.id !== puntoAbierto;
    const altoTitulos = (abreSeccion ? seccionDe(punto.seccion, false) : 0) + (abrePunto ? puntoDe(punto.texto, false) : 0);
    const salta = doc.y + (i === 0 ? CABECERA : 0) + altoTitulos + alto > z.abajo();
    if (salta) doc.addPage();
    if (salta || i === 0) cabecera();
    if (salta || abreSeccion) seccionDe(punto.seccion, true);
    if (porElemento && (salta || abrePunto)) puntoDe(punto.texto, true);
    seccion = punto.seccion;
    puntoAbierto = porElemento ? punto.id : null;

    const y = doc.y;
    const destaca = pendiente || r?.resultado === 'mal';
    doc.fontSize(10).font('Helvetica').fillColor(color.texto).text(texto, x, y + 4, { width: ancho });
    doc.font(destaca ? 'Helvetica-Bold' : 'Helvetica').fillColor(destaca ? color.tinta : color.texto)
      .text(resultado, M + W - colRes + PAD, y + 4, { width: colRes - PAD * 2 });
    let yd = y + 4 + altoTexto + 2;
    detalle.forEach((d, i) => {
      doc.fontSize(9).font('Helvetica').fillColor(color.suave).text(d, x, yd, { width: ancho });
      yd += altos[i];
    });
    raya(y + alto);
    doc.y = y + alto;
  }
  doc.x = M;

  // ── Las piezas cambiadas: como las tablas del parte, y debajo de cada una, de qué aparato ────
  const colCant = 70;
  const anchoDesc = W - colCant - PAD * 2;
  const altoDePieza = (p: ListaDelParte['piezas'][number]) => {
    const donde = equipo(p.elementoId);
    return altoDe(p.descripcion, anchoDesc, 10) + (donde ? altoDe(donde, anchoDesc, 9) + 2 : 0) + 8;
  };
  z.tituloDeSeccion(R.piezas, l.piezas.length ? CABECERA + altoDePieza(l.piezas[0]) : 0); // el título, con su primera pieza
  if (!l.piezas.length) {
    doc.fontSize(10).font('Helvetica').fillColor(color.suave).text(z.rotulos.vacio, M, doc.y);
    return;
  }
  const cabeceraPiezas = () => banda((y) => {
    doc.text(z.rotulos.cantidad, M + PAD, y, { width: colCant - PAD * 2, align: 'right' });
    doc.text(z.rotulos.descripcion, M + colCant + PAD, y, { width: anchoDesc });
  });
  l.piezas.forEach((p, i) => {
    const donde = equipo(p.elementoId);
    const altoTexto = altoDe(p.descripcion, anchoDesc, 10);
    const alto = altoDePieza(p);
    const salta = doc.y + (i === 0 ? CABECERA : 0) + alto > z.abajo();
    if (salta) doc.addPage();
    if (salta || i === 0) cabeceraPiezas();
    const y = doc.y;
    doc.fontSize(10).font('Helvetica').fillColor(color.texto).text(formatNumeroEs(p.cantidad), M + PAD, y + 4, { width: colCant - PAD * 2, align: 'right' });
    doc.fillColor(color.tinta).text(p.descripcion, M + colCant + PAD, y + 4, { width: anchoDesc });
    if (donde) doc.fontSize(9).fillColor(color.suave).text(donde, M + colCant + PAD, y + 4 + altoTexto + 2, { width: anchoDesc });
    raya(y + alto);
    doc.y = y + alto;
  });
  doc.x = M;
}

/**
 * Con lista el papel tiene varias hojas: cada una dice de qué parte es, también la de las firmas, y cuántas son.
 * Pide `bufferPages`, y va lo último: escribe en los márgenes de hojas ya cerradas.
 */
export function numerarHojas(parte: string, l: ListaDelParte, z: Lienzo): void {
  const { doc, margen: M, ancho: W, color } = z;
  const { count } = doc.bufferedPageRange();
  if (count < 2) return;
  for (let i = 0; i < count; i++) {
    doc.switchToPage(i);
    const { bottom } = doc.page.margins;
    doc.page.margins.bottom = 0; // si no, pdfkit abre otra hoja al escribir en el margen
    doc.fontSize(8).font('Helvetica').fillColor(color.suave);
    if (i > 0) doc.text(`${parte} · ${l.lista.nombre}`, M, 26, { width: W, height: 10, ellipsis: true });
    doc.text(z.rellenar(R.pagina, { n: String(i + 1), total: String(count) }), M, doc.page.height - 32, { width: W, align: 'right' });
    doc.page.margins.bottom = bottom;
  }
}
