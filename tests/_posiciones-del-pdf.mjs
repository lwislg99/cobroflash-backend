// tests/_posiciones-del-pdf.mjs — SCRUM-1921 · DÓNDE cae cada texto y cada imagen de un PDF de pdfkit.
//
// Complemento de `_texto-del-pdf.mjs`, que dice QUÉ se imprime: éste dice DÓNDE. No adivina: escucha a
// pdfkit mientras pinta (`_fragment`, `image` y `lineTo`), que es quien coloca. Sólo LEE (regla 38).
// Todo en puntos y desde arriba a la izquierda. `anclar`: 'fin' si el texto va pegado a la derecha.
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

/** Corre `pintar` y devuelve `{ textos, imagenes, rayas, paginas }` de los PDF que se pinten dentro. */
export async function posicionesAlPintar(pintar) {
  const PDFDocument = require('pdfkit');
  const P = PDFDocument.prototype;
  const antes = { _fragment: P._fragment, image: P.image, lineTo: P.lineTo, addPage: P.addPage };
  if (Object.values(antes).some((f) => typeof f !== 'function')) throw new Error('CIEGO: pdfkit ya no tiene por dentro lo que se escucha');
  const r = { textos: [], imagenes: [], rayas: [], paginas: 0 };
  P.addPage = function (...a) { r.paginas++; return antes.addPage.apply(this, a); };
  P._fragment = function (texto, x, y, o) {
    const escrito = [];
    const suyo = this.addContent;
    this.addContent = function (c) { escrito.push(String(c)); return suyo.call(this, c); };
    try { antes._fragment.call(this, texto, x, y, o); } finally { this.addContent = suyo; }
    const tm = escrito.map((c) => /^1 0 0 1 (\S+) (\S+) Tm$/.exec(c)).find(Boolean);
    if (!tm) return;
    const ancho = this.widthOfString(String(texto).trimEnd());
    const alto = this.currentLineHeight();
    r.textos.push({
      pagina: r.paginas, texto: String(texto).trimEnd(), x: Number(tm[1]), base: this.page.height - Number(tm[2]),
      ancho, arriba: y, abajo: y + alto, cuerpo: this._fontSize, negrita: /Bold/.test(this._font.name),
    });
  };
  P.image = function (src, x, y, o) {
    const img = this.openImage(src);
    // En el orden de pdfkit: con `width` o `height`, no mira `fit` (SCRUM-1921d).
    const k = o.width || o.height ? null : Math.min(o.fit[0] / img.width, o.fit[1] / img.height);
    const ancho = k ? img.width * k : o.width || o.height * img.width / img.height;
    const alto = k ? img.height * k : o.height || o.width * img.height / img.width;
    r.imagenes.push({ pagina: r.paginas, x, y, ancho, alto });
    return antes.image.call(this, src, x, y, o);
  };
  P.lineTo = function (x, y) { r.rayas.push({ pagina: r.paginas, hasta: x, y }); return antes.lineTo.call(this, x, y); };
  try { await pintar(); } finally { Object.assign(P, antes); }
  return r;
}
