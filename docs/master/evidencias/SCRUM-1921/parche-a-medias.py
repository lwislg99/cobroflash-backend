import re,shutil
S='C:/Users/Admin/AppData/Local/Temp/claude/1db085263a9cb7b5/ed676fd1-feb4-4658-bda2-01f4bf9fb3fc/scratchpad/'
shutil.copy(S+'tamanoDelLogo.ts','src/core/documentos/tamanoDelLogo.ts')
class F:
    def __init__(s,p): s.p=p; s.t=open(p,encoding='utf8',newline='').read()
    def r(s,a,b,n=1):
        assert s.t.count(a)==n,(s.p,s.t.count(a),a[:90]); s.t=s.t.replace(a,b); return s
    def w(s): open(s.p,'w',encoding='utf8',newline='').write(s.t)
f=F('prisma/schema.prisma')
f.r('''  logoUrl                    String?   @map("logo_url")
''','''  logoUrl                    String?   @map("logo_url")
  // SCRUM-1921 · el tamaño del logo en los documentos: `pequeno` | `normal` | `grande`. NULL = normal, como
  // siempre. `logoTamanoDesde` es cuándo se eligió: lo emitido o firmado antes se pinta en normal (regla 29).
  logoTamano                 String?   @map("logo_tamano")
  logoTamanoDesde            DateTime? @map("logo_tamano_desde")
''').w()
f=F('src/modules/invoicing/infra/pdf/pdf.service.ts')
f.r('''import { pintarHojaDeFotos,''','''import { pintarLogoConTamano, HUECO_DEL_LOGO, type TamanoDelLogo } from '../../../../core/documentos/tamanoDelLogo'; // SCRUM-1921
import { pintarHojaDeFotos,''')
f.r('''logoUrl?: string | null; phone?: string | null; email?: string | null };
''','''logoUrl?: string | null; logoTamano?: TamanoDelLogo; phone?: string | null; email?: string | null };
''')
f.r('''    logoUrl?: string | null;
''','''    logoUrl?: string | null;
    logoTamano?: TamanoDelLogo; // SCRUM-1921 · ausente = normal
''')
f.r('''  // Logo a la izquierda (si existe)
  if (logoBuf) {
    try {
      exigirImagenLegible(logoBuf);
      doc.image(logoBuf, M, headerY, { height: 44, fit: [120, 44] });
''','''  // Logo a la izquierda (si existe). SCRUM-1921: en «normal», la línea de siempre.
  const tamano = params.merchant.logoTamano ?? 'normal';
  let deLogo = { hueco: logoBuf ? HUECO_DEL_LOGO : 0, xTexto: M };
  if (logoBuf) {
    try {
      exigirImagenLegible(logoBuf);
      if (tamano === 'normal') doc.image(logoBuf, M, headerY, { height: 44, fit: [120, 44] });
      else deLogo = pintarLogoConTamano(doc, logoBuf, tamano, M, headerY);
''')
f.r(".text(docTitle, M, headerY, { width: W, align: 'right' });",".text(docTitle, deLogo.xTexto, headerY, { width: M + W - deLogo.xTexto, align: 'right' });")
f.r("doc.y = Math.max(doc.y, headerY + (logoBuf ? 46 : 0));","doc.y = Math.max(doc.y, headerY + deLogo.hueco);")
f.r('''  if (logoBuf) {
    try { exigirImagenLegible(logoBuf); doc.image(logoBuf, M, hY, { height: 40, fit: [110, 40] }); }
    catch { /* logo inválido */ }
  }
''','''  // SCRUM-1921 · en «normal», la línea de siempre.
  const tamano = params.merchant.logoTamano ?? 'normal';
  let deLogo = { hueco: logoBuf ? HUECO_DEL_LOGO : 0, xTexto: M };
  if (logoBuf) {
    try {
      exigirImagenLegible(logoBuf);
      if (tamano === 'normal') doc.image(logoBuf, M, hY, { height: 40, fit: [110, 40] });
      else deLogo = pintarLogoConTamano(doc, logoBuf, tamano, M, hY);
    } catch { /* logo inválido */ }
  }
''')
f.r(".text(QUOTE_LABEL, M, hY, { width: W, align: 'right' });",".text(QUOTE_LABEL, deLogo.xTexto, hY, { width: M + W - deLogo.xTexto, align: 'right' });")
f.r('''  doc.y = Math.max(doc.y, hY + (logoBuf ? 46 : 0));
''','''  doc.x = M;
  doc.y = Math.max(doc.y, hY + deLogo.hueco);
''')
f.w()
def alb(p,campo,logo2):
    f=F(p)
    f.r("hY + (logoBuf ? 46 : 0)","hY + deLogo.hueco")
    m=re.search(r"  if \(logoBuf\) \{\n    try \{ exigirImagenLegible\(logoBuf\); doc\.image\(logoBuf, M, hY, \{ height: 40, fit: \[110, 40\] \}\); \} catch (\{.*?\})\n  \}\n",f.t)
    f.t=f.t.replace(m.group(0),'''  // SCRUM-1921 · en «normal», la línea de siempre.
  const tamano = %s ?? 'normal';
  let deLogo = { hueco: logoBuf ? HUECO_DEL_LOGO : 0, xTexto: M };
  if (logoBuf) {
    try {
      exigirImagenLegible(logoBuf);
      if (tamano === 'normal') doc.image(logoBuf, M, hY, { height: 40, fit: [110, 40] });
      else deLogo = pintarLogoConTamano(doc, logoBuf, tamano, M, hY);
    } catch %s
  }
  const wTexto = M + W - deLogo.xTexto;
'''%(campo,m.group(1)))
    return f
f=alb('src/modules/jobs/infra/albaranPdf.service.ts','params.merchant.logoTamano',0)
f.r(".text('ALBARÁN / PARTE DE TRABAJO', M, hY, { width: W,",".text('ALBARÁN / PARTE DE TRABAJO', deLogo.xTexto, hY, { width: wTexto,")
f.r("Versión ${params.version}`, { width: W,","Versión ${params.version}`, { width: wTexto,")
f.r("${fmtInstante(params.fecha)}`, { width: W,","${fmtInstante(params.fecha)}`, { width: wTexto,")
f.r("  doc.y = Math.max(doc.y, hY + deLogo.hueco);\n","  doc.x = M;\n  doc.y = Math.max(doc.y, hY + deLogo.hueco);\n")
f.r("    logoUrl?: string | null;\n","    logoUrl?: string | null;\n    logoTamano?: TamanoDelLogo; // SCRUM-1921 · ausente = normal\n")
imp="import { pintarLogoConTamano, HUECO_DEL_LOGO, type TamanoDelLogo } from '../../../core/documentos/tamanoDelLogo'; // SCRUM-1921\n"
i=f.t.index("import { exigirImagenLegible"); f.t=f.t[:i]+imp+f.t[i:]
f.w()
f=alb('src/modules/jobs/infra/partePdf.service.ts','p.emisor.logoTamano',0)
f.r(".text(R.titulo, M, hY, { width: W, align: 'right' });",".text(R.titulo, deLogo.xTexto, hY, { width: wTexto, align: 'right' });")
f.r("fecha: fmtDia(p.fecha) }), { width: W, align: 'right' });","fecha: fmtDia(p.fecha) }), { width: wTexto, align: 'right' });")
f.r("logoUrl: string | null };","logoUrl: string | null; logoTamano?: TamanoDelLogo };")
i=f.t.index("import { exigirImagenLegible"); f.t=f.t[:i]+imp+f.t[i:]
f.w()
f=F('src/lib/invoicing.ts')
f.r("      merchant: { ...emisor, name: emisor.name },\n","      // SCRUM-1921 · el tamaño del logo, según lo elegido ANTES de emitir esta factura; si no, normal (regla 29).\n      merchant: { ...emisor, name: emisor.name, logoTamano: tamanoDelLogoEnDocumento(inv.merchant, inv.createdAt) },\n")
i=f.t.index("import "); f.t=f.t[:i]+"import { tamanoDelLogoEnDocumento } from '../core/documentos/tamanoDelLogo'; // SCRUM-1921\n"+f.t[i:]
f.w()
f=F('src/modules/quotes/domain/presupuestoParaPdf.ts')
f.r("      logoUrl: merchant.logoUrl ?? null,\n","      logoUrl: merchant.logoUrl ?? null,\n      // SCRUM-1921 · uno firmado antes de elegir el tamaño se queda como estaba.\n      logoTamano: estaFirmado(quote) ? tamanoDelLogoEnDocumento(merchant, quote.acceptedAt ?? new Date(0)) : tamanoDelLogoEnDocumento(merchant, null),\n")
i=f.t.index("import "); f.t=f.t[:i]+"import { tamanoDelLogoEnDocumento } from '../../../core/documentos/tamanoDelLogo'; // SCRUM-1921\n"+f.t[i:]
f.w()
f=F('src/modules/jobs/app/routes/partes.routes.ts')
f.r("whatsappPhone: true, logoUrl: true, timezone: true, country: true },","whatsappPhone: true, logoUrl: true, logoTamano: true, logoTamanoDesde: true, timezone: true, country: true },")
f.r("      logoUrl: merchant?.logoUrl ?? null,\n","      logoUrl: merchant?.logoUrl ?? null,\n      logoTamano: tamanoDelLogoEnDocumento(merchant, parte.firmadoAt), // SCRUM-1921\n")
i=f.t.index("import "); f.t=f.t[:i]+"import { tamanoDelLogoEnDocumento } from '../../../../core/documentos/tamanoDelLogo'; // SCRUM-1921\n"+f.t[i:]
f.w()
f=F('src/modules/jobs/domain/albaran.service.ts')
f.r("address: true, logoUrl: true, whatsappPhone: true, timezone: true, country: true },","address: true, logoUrl: true, logoTamano: true, logoTamanoDesde: true, whatsappPhone: true, timezone: true, country: true },")
f.r("    merchant: merchant ?? { address: null, logoUrl: null, whatsappPhone: null, timezone: null, country: null },\n","    merchant: merchant\n      ? { ...merchant, logoTamano: tamanoDelLogoEnDocumento(merchant, albaran.firmadoAt) } // SCRUM-1921\n      : { address: null, logoUrl: null, whatsappPhone: null, timezone: null, country: null },\n")
i=f.t.index("import "); f.t=f.t[:i]+"import { tamanoDelLogoEnDocumento } from '../../../core/documentos/tamanoDelLogo'; // SCRUM-1921\n"+f.t[i:]
f.w()
f=F('src/core/validation/schemas.ts')
f.r("  whatsappPhone: z.string().min(6).max(20).optional(),\n  // C1-4: móvil para Bizum","  logoTamano: z.enum(TAMANOS_DEL_LOGO).optional(), // SCRUM-1921\n  whatsappPhone: z.string().min(6).max(20).optional(),\n  // C1-4: móvil para Bizum")
f.r("import { logoLegible }","import { TAMANOS_DEL_LOGO } from '../documentos/tamanoDelLogo'; // SCRUM-1921\nimport { logoLegible }")
f.w()
f=F('src/modules/system/merchantAdmin.ts')
f.r("      logoUrl: true,\n","      logoUrl: true,\n      logoTamano: true, // SCRUM-1921\n")
f.r("  logoUrl?: string | null;\n","  logoUrl?: string | null;\n  logoTamano?: TamanoDelLogo; // SCRUM-1921\n")
f.r("import { prisma } from '../../core/db/prisma';\n","import { prisma } from '../../core/db/prisma';\nimport { leerTamanoDelLogo, type TamanoDelLogo } from '../../core/documentos/tamanoDelLogo'; // SCRUM-1921\n")
f.r("  const { profileZones, ...rest } = data;\n","""  // SCRUM-1921 · el tamaño del logo se guarda con SU fecha, y sólo si cambia: el formulario lo manda siempre, y
  // mover la fecha en cada guardado devolvería a «normal» lo emitido desde la elección de verdad.
  if (data.logoTamano !== undefined) {
    const actual = await prisma.merchant.findUnique({ where: { id: merchantId }, select: { logoTamano: true } });
    if (leerTamanoDelLogo(actual?.logoTamano) === data.logoTamano) delete data.logoTamano;
    else (data as Record<string, unknown>).logoTamanoDesde = new Date();
  }

  const { profileZones, ...rest } = data;
""")
f.w()
# ---- pantalla
f=F('public/dashboard/js/settingsView.js')
f.r("  marca: 'Ejemplo',\n};","""  marca: 'Ejemplo',
  tamano: 'Tamaño del logo',
  pequeno: 'Pequeño',
  normal: 'Normal',
  grande: 'Grande',
};
// SCRUM-1921 · cuánto baja lo que va debajo de la cabecera cuando el logo es alto: las cajas y el aire son los
// de `src/core/documentos/tamanoDelLogo.ts`, y el mismo test los ata.
const LOGO_CAJAS = { pequeno: [76, 28], grande: [180, 70] };
function bajadaPorElLogo(tamano, ancho, alto, finDeCabecera) {
  const caja = LOGO_CAJAS[tamano];
  if (!caja || !(ancho > 0) || !(alto > 0)) return 0;
  return Math.max(0, 50 + alto * Math.min(caja[0] / ancho, caja[1] / alto) + 6 - finDeCabecera);
}""")
f.r("titulo: TEXTOS_LOGO.titulo, raya: 220.9,","titulo: TEXTOS_LOGO.titulo, raya: 220.9, finDeCabecera: 96,")
f.r("titulo: TEXTOS_HOJA.tituloFactura, raya: 221.8,","titulo: TEXTOS_HOJA.tituloFactura, raya: 221.8, finDeCabecera: 96.9,")
f.r("function dibujarHojaDeEjemplo(tipo) {","function dibujarHojaDeEjemplo(tipo, bajada) {")
f.r("y1: hoja.raya, y2: hoja.raya,","y1: hoja.raya + bajada, y2: hoja.raya + bajada,")
f.r("      x, y, 'font-size': cuerpo,","      x, y: y > hoja.finDeCabecera ? y + bajada : y, 'font-size': cuerpo,")
f.r("    let logoDocPapel = null;\n","    let logoDocPapel = null;\n    let logoDocTipo = \"presupuesto\";\n    let logoTamano = \"normal\";\n    let logoTamanoGuardado = \"normal\";\n")
f.r("      const hoja = HOJAS_DE_EJEMPLO[tipo];\n      logoDocTitulo","      const hoja = HOJAS_DE_EJEMPLO[tipo];\n      logoDocTipo = tipo;\n      logoDocTitulo")
f.r('''"logo-doc__hoja--factura", tipo === "factura");
''','''"logo-doc__hoja--factura", tipo === "factura");
      logoDocHoja.classList.toggle("logo-doc__hoja--pequeno", logoTamano === "pequeno");
      logoDocHoja.classList.toggle("logo-doc__hoja--grande", logoTamano === "grande");
''')
f.r("logoDocPapel = dibujarHojaDeEjemplo(tipo);","logoDocPapel = dibujarHojaDeEjemplo(tipo, fLogoUrl.input.value ? bajadaPorElLogo(logoTamano, logoDocImg.naturalWidth, logoDocImg.naturalHeight, hoja.finDeCabecera) : 0);")
a=f.t.index('    ["presupuesto", "factura"].forEach((tipo) => {'); b=f.t.index('    logoDocCual.append(logoDocLeyenda, logoDocOpciones);')
f.t=f.t[:a]+'''    function opcionesDeHoja(grupo, valores, elegido, alElegir) {
      const radios = valores.map((valor) => {
        const opcion = document.createElement("label");
        opcion.className = "segmented-option";
        const radio = document.createElement("input");
        radio.type = "radio";
        radio.name = grupo;
        radio.value = valor;
        radio.className = "segmented-input";
        radio.checked = valor === elegido;
        radio.addEventListener("change", () => { if (radio.checked) alElegir(valor); });
        const rotulo = document.createElement("span");
        rotulo.textContent = TEXTOS_HOJA[valor];
        opcion.append(radio, rotulo);
        return { opcion, radio };
      });
      return radios;
    }
    opcionesDeHoja("logo-hoja", ["presupuesto", "factura"], "presupuesto", ponerHoja)
      .forEach((o) => logoDocOpciones.appendChild(o.opcion));
    const logoDocTamano = document.createElement("fieldset");
    logoDocTamano.className = "segmented-field logo-doc__cual";
    const logoDocTamanoLeyenda = document.createElement("legend");
    logoDocTamanoLeyenda.className = "segmented-legend";
    logoDocTamanoLeyenda.textContent = TEXTOS_HOJA.tamano;
    const logoDocTamanos = document.createElement("div");
    logoDocTamanos.className = "segmented";
    const radiosDeTamano = opcionesDeHoja("logo-tamano", ["pequeno", "normal", "grande"], "normal", (t) => { logoTamano = t; refreshLogoUI(); });
    radiosDeTamano.forEach((o) => logoDocTamanos.appendChild(o.opcion));
    logoDocTamano.append(logoDocTamanoLeyenda, logoDocTamanos);
    function ponerTamanoGuardado(t) {
      logoTamano = logoTamanoGuardado = LOGO_CAJAS[t] ? t : "normal";
      radiosDeTamano.forEach((o) => { o.radio.checked = o.radio.value === logoTamano; });
    }
'''+f.t[b:]
f.r("logoDoc.append(logoDocCual, logoDocTitulo,","logoDoc.append(logoDocTamano, logoDocCual, logoDocTitulo,")
f.r('    logoDocImg.addEventListener("load", () => marcarTamanoLogo(logoDocImg.naturalWidth));','    logoDocImg.addEventListener("load", () => { marcarTamanoLogo(logoDocImg.naturalWidth); ponerHoja(logoDocTipo); });')
f.r("logoDocPendiente.hidden = v === logoGuardado;","logoDocPendiente.hidden = v === logoGuardado && logoTamano === logoTamanoGuardado;\n      logoDocTamano.hidden = !v; // sin logo no hay tamaño que elegir")
f.r('else { logoDocImg.removeAttribute("src"); marcarTamanoLogo(0); }','else { logoDocImg.removeAttribute("src"); marcarTamanoLogo(0); }\n      ponerHoja(logoDocTipo);')
f.r("        logoGuardado = fLogoUrl.input.value; // SCRUM-1896: lo cargado ES lo guardado\n","        logoGuardado = fLogoUrl.input.value; // SCRUM-1896: lo cargado ES lo guardado\n        ponerTamanoGuardado(merchant.logoTamano); // SCRUM-1921\n")
f.r("        logoUrl: fLogoUrl.input.value.trim() || null,\n","        logoUrl: fLogoUrl.input.value.trim() || null,\n        logoTamano: logoTamano, // SCRUM-1921\n")
f.r("        logoGuardado = fLogoUrl.input.value;\n        refreshLogoUI();","        logoGuardado = fLogoUrl.input.value;\n        logoTamanoGuardado = payload.logoTamano;\n        refreshLogoUI();")
f.r("    // El TAMAÑO del logo en el PDF no se elige aquí: es SCRUM-1921 (columna nueva + generadores, S1).\n","    // SCRUM-1921 · y el TAMAÑO se elige aquí encima: la hoja cambia al momento y viaja con «Guardar cambios».\n")
f.w()
f=F('public/dashboard/css/styles.css')
f.r(".logo-doc__papel { position","""/* SCRUM-1921 · el tamaño elegido: la misma caja en los cuatro documentos (`CAJA_DEL_LOGO`). */
.logo-doc__hoja--pequeno .logo-doc__caja.logo-doc__caja { width: calc(76 * var(--pt)); height: calc(28 * var(--pt)); }
.logo-doc__hoja--grande .logo-doc__caja.logo-doc__caja { width: calc(180 * var(--pt)); height: calc(70 * var(--pt)); }
.logo-doc__papel { position""")
f.w()
