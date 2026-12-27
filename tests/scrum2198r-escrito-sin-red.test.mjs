// tests/scrum2198r-escrito-sin-red.test.mjs — SCRUM-2198r
//
// LO ESCRITO EN UN PARTE SIN COBERTURA. Salir del parte se lo llevaba: los nueve campos, las líneas y el punto de
// «Qué hay que hacer». Aquí se monta la ficha REAL en el banco de vistas y se dobla el servidor. «Cerrar la app» es
// otra carga del panel con el mismo `localStorage`.
// Lo que NO mide: cajas, teclado y la copia del parte en IndexedDB. Está medido en navegador (`docs/master/SCRUM-2198.md`).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cargarDashboard, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'window.localStorage.setItem(`yaqu_parte_escrito_${n}`', a: 'void (`yaqu_parte_escrito_${n}`', cae: '① cada campo' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'g.cuenta === cuenta && ', a: '', cae: '① ni en otra cuenta' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (escrito.campos[nombre] === mio) delete escrito.campos[nombre];', a: 'if (true) delete escrito.campos[nombre];', cae: '① lo que se escribe mientras' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'enDuda.push(nombre);', a: 'suyo.antes = parte[nombre]; guardarCampo(nombre, valor, true);', cae: '② otro ha cambiado el mismo campo' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'esIgual(fresco)) return', a: 'true) return', cae: '② con el parte abierto' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'seEstaEscribiendo() || hayPadDeFirmaAbierto()) return', a: 'false) return', cae: '② no se repinta' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'previo && !previo.choque ? previo.antes', a: 'previo ? previo.antes', cae: '② otro ha cambiado el mismo campo' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "'si' : await sigueComoEstaba(function (f) { return mismasLineas(f, parte); });\n          if (como !== 'si')", a: "'si' : 'si';\n          if (como !== 'si')", cae: '③ las líneas de otro' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '&& !mismaLinea(l, c.antes.unds, c.antes.descripcion)))', a: '&& false))', cae: '③ otro ha corregido la misma' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'porEscribir = sinLasQueLlegaron(porEscribir, parte, escrito.sabidas);', a: '', cae: '③ una línea que llegó' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (!porEscribir.length) porEscribir = escrito.nuevas', a: 'if (false) porEscribir = escrito.nuevas', cae: '③ una línea corregida y otra nueva' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (sePuedeEscribir && Object.keys(escrito.campos).length)', a: 'if (Object.keys(escrito.campos).length)', cae: '④ firmado entre medias' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (!sePuedeEscribir) pintarLoQueNoSubio(contenedor, parte, escrito);', a: '', cae: '④ firmado entre medias' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'lista = hay.indexOf(tecleado) === -1 ? hay.concat([tecleado]) : hay;', a: 'lista = [tecleado];', cae: '⑤ el punto' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "!!contenedor.querySelector('[data-escrito-elegir]') ||", a: 'false ||', cae: '② otro ha cambiado el mismo campo' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (!seVe) { //', a: 'if (false) { //', cae: '③ salir mientras viaja' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '(!parte.copiaDe || suyo.choque) &&', a: '!parte.copiaDe &&', cae: '② salir sin elegir' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '((!parte.copiaDe || c.choque) &&', a: '(!parte.copiaDe &&', cae: '② salir sin elegir' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '{ soltarCorregidas(noVale); lista = listaDePantalla(); }', a: '{ lista = listaDePantalla(); }', cae: '③ una corrección que YaQu no admite' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (quedaba) soltarCorregidas(); quitarLas', a: 'quitarLas', cae: '③ el «no» que no se puede prever' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "(esCantidad === true && x !== ''", a: "(x !== ''", cae: '② «0012» no es «12»' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "renglon.hasAttribute('data-escrito-linea') ||", a: 'false ||', cae: '③ quitar otra línea' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '        movil.poner(casilla.value.trim());\n', a: '', cae: '⑤ el punto pendiente se corrige' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'var conCursor = !solo ||', a: 'var conCursor = true ||', cae: '⑤ el punto pendiente se corrige' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: " || (typeof window.sesionCerradaEnEsteMovil === 'function' && window.sesionCerradaEnEsteMovil())", a: '', cae: '⑥ un reintento que acaba' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "        casilla.addEventListener('input', function () { apuntarLoTecleado(casilla); });\n", a: '', cae: '① se copia al teclear' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "      casilla.addEventListener('input', function () { apuntarLineas(true); });\n", a: '', cae: '① se copia al teclear' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '&& !lineasSinGuardar && comoEnYaqu) return;', a: '&& !lineasSinGuardar) return;', cae: '③ una línea recuperada que se devuelve' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'quitarLasConfirmadas(sinElla);', a: 'quitarLasCorregidas();', cae: '③ lo que se corrige mientras viaja' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "f.guardando === 'enviando' || !f.dudosa", a: "f.guardando === 'enviando'", cae: '③ otro apunta una línea igual' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "a.parentNode.hasAttribute('data-correccion-rechazada')", a: 'false', cae: '③ de una corrección rechazada' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'tecnicosDelEquipo ? tecnicosDelEquipo.nombres() : casilla.value;', a: 'false ? null : casilla.value;', cae: '① Técnicos con la lista' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '            apuntarLoTecleado(casilla); // lo que quedara a medias en el móvil tampoco vale\n', a: '', cae: '① lo que se queda a medio teclear' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (enElMovilEsta) escrito.nuevas.splice(escrito.nuevas.indexOf(enElMovilEsta), 1);', a: '', cae: '③ salir justo al apuntar' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'aMedias(unds) ? (previa ? previa.unds : l.unds) : unds.value;', a: 'unds.value;', cae: '① lo que se queda a medio teclear' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (foco && foco.hasAttribute && (foco.hasAttribute('data-linea-unds')", a: "if (false && (foco.hasAttribute('data-linea-unds')", cae: '③ con el cursor en una línea' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (String(valor).trim() === '' &&", a: 'if (false &&', cae: '① vaciar una casilla' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'return fila.ultimaCompleta && Object', a: 'return f && Object', cae: '① vaciar una casilla' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (!viajando[nombre] && ', a: 'if (', cae: '① volver a lo de antes' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'else if (enElMovilEsta) enElMovilEsta.dudosa = dudosa;', a: '', cae: '③ se sabe que la línea no llegó' },
  { fichero: 'public/dashboard/js/almacenLocal.js', de: "patron: /^yaqu_parte_escrito_/, almacen: 'localStorage', purga: true,", a: "patron: /^yaqu_parte_escrito_/, almacen: 'localStorage', purga: false,", cae: '⑥ cerrar sesión' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'Number(g.guardadoEn) > Date.now() - VIDA_DEL_BORRADOR_MS) return loQueEncaja', a: 'true) return loQueEncaja', cae: '① ni en otra cuenta' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'return e.status === 400 && typeof', a: 'return false && typeof', cae: '① lo que YaQu no quiere' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "        if (cual === 'suya') {\n          delete escrito.campos[nombre];", a: "        if (cual === 'suya') {", cae: '② otro ha cambiado el mismo campo' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '(fresco.puedeEditarContenido && fresco.puedeEditarContenido.ok))) return false;', a: 'false)) return false;', cae: '④ si YaQu dice que no' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "/^(TypeError|SyntaxError|AbortError)$/.test(e.name || '')", a: "/^()$/.test(e.name || '')", cae: '① una respuesta cortada' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'e = conLoDeOtraPestana(e, mio, leerLoEscrito(n, cuenta));', a: 'void leerLoEscrito(n, cuenta);', cae: '① la misma cuenta en dos pestañas' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "return e.status === 400 && typeof e.code === 'string' && e.code !== '';", a: "return e.status >= 400 && e.status < 500 && e.code !== 'parte_locked';", cae: '⑦ un 403, 404 o 408' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (yaNoEsSuyo(e) && e.code === 'not_found')", a: 'if (yaNoEsSuyo(e))', cae: '⑦ un 403, 404 o 408' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '(previo && (previo.tarde || previo.choque))) nuevo.tarde = true;', a: '(previo && previo.choque)) nuevo.tarde = true;', cae: '⑦ lo que se escribe mientras el reintento' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'else if (!esUnNo && escrito.campos[nombre]) escrito.campos[nombre].tarde = true;', a: 'else if (!esUnNo && escrito.campos[nombre] === mio) mio.tarde = true;', cae: '⑦ si el que falla es el primero' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'var como = !deAhora().tarde ?', a: 'var como = !mio.tarde ?', cae: '⑦ si el que falla es el primero' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'return escrito.lineasTarde || lineasSinGuardar ||', a: 'return lineasSinGuardar ||', cae: '⑦ con el reintento esperando' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '            if (puedeSerVieja()) {', a: '            if (false) {', cae: '⑦ con el reintento esperando' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (como === 'repintada') throw new Error('hay otra cosa en YaQu');", a: "if (como === 'repintada') return;", cae: '⑦ la «×» que no se hace' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (seQuedoAtras || puedeSerVieja()) {', a: 'if (seQuedoAtras) {', cae: '⑦ con el reintento esperando' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '\'data-parte-campo-por-elegir="\' + nombre', a: '\'data-parte-campo-no-guardado="\' + nombre', cae: '⑦ se pregunta aunque' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '(!escrito.campos[nombre] || porElegir(nombre))) return;', a: 'porElegir(nombre)) return;', cae: '⑦ si llegó aunque' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '(!escrito.campos[nombre] || porElegir(nombre))) return;', a: '!escrito.campos[nombre]) return;', cae: '⑦ se pregunta aunque' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '      cerrarCampo(nombre, true);\n', a: '', cae: '⑦ con las dos versiones' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '        cerrarCampo(nombre, false);\n', a: '', cae: '⑦ con las dos versiones' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '      cerrar(true);\n', a: '', cae: '⑦ con las dos versiones' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '        cerrar(false);\n', a: '', cae: '⑦ con las dos versiones' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'escrito.corregidas[guardada.id].choque) { casilla.value = original; return; }', a: 'escrito.corregidas[guardada.id].choque) { void 0; }', cae: '⑦ con las dos versiones' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (porElegir(casilla.getAttribute('data-parte-campo'))) { casilla.value = original; return; }", a: '', cae: '⑦ con las dos versiones' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'role="alert"><b>\' + esc(rotulo)', a: "><b>' + esc(rotulo)", cae: '⑦ cada pregunta' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '          guardarCampo(nombre, suyo.valor);\n', a: '          guardarCampo(nombre, suyo.valor).then(function () { renderParteDetailView(contenedor, parteId, o, parte); });\n', cae: '⑦ elegir Técnicos' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'trim() || 0, true); }', a: 'trim(), true); }', cae: '⑦ una cantidad vacía' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "mismoDato(a, b, nombre === 'desplazamientos'", a: "mismoDato(a || 0, b || 0, nombre === 'desplazamientos'", cae: '⑦ en los campos del parte' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (solo || (e && e.sinRed === true)) return false;', a: 'if (e && e.sinRed === true) return false;', cae: '⑦ un reintento que nadie ha pedido' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '          if (esUnNo && solo) {', a: '          if (false) {', cae: '⑦ un «no» en un reintento' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "casilla.addEventListener('blur', poner, { once: true }); else poner();\n    };", a: 'void 0; else poner();\n    };', cae: '⑦ un «no» en un reintento' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "apuntarCampo('tecnicos', nombres); apuntarLoEscrito();", a: '', cae: '⑦ el segundo técnico' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'return loQueEncaja(g);', a: 'return Object.assign(nadaEscrito(), g);', cae: '⑦ una copia con forma rara' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "|| (n === 'tipo' && TIPOS.indexOf(c.valor) === -1)) return;", a: ') return;', cae: '⑦ una copia con forma rara' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: ', false, puntosPropiosDe(parte)[i]);', a: ' && false, false, puntosPropiosDe(parte)[i]);', cae: '⑤ quitar un punto' },
];

const BASE = {
  id: 7, numero: 'PT-2026-007', clienteNombre: 'Cliente Banco', jobId: 70, fecha: '2026-12-02T08:00:00.000Z', obra: 'Obra de antes',
  referencia: 'R-9', entrada: '08:00', salida: '11:30', desplazamientos: 1, kilometros: 12, tecnicos: ['Uno'], tipo: 'mantenimiento',
  lineas: [{ id: 'l1', bloque: 'mano_obra', unds: 2, descripcion: 'Revisión' }], notas: 'Notas de antes', queHayQueHacerPropio: ['Mirar la caldera'],
  estado: 'borrador', firmoElCliente: false, firmoElTecnico: false, fotos: [],
  puedeEditarContenido: { ok: true, motivo: null }, puedeEditarPrecios: { ok: true, motivo: null },
};
const copia = (x) => JSON.parse(JSON.stringify(x));
const attr = (n, a) => (n && n.getAttribute ? n.getAttribute(a) : null);
const con = (c, a, v) => todos(c).filter((x) => attr(x, a) !== null && (v === undefined || attr(x, a) === v));
const texto = (n) => todos(n).map((x) => x._texto || '').filter(Boolean).join(' ');
const pausa = (ms = 12) => new Promise((r) => setTimeout(r, ms));
const sinRed = () => Object.assign(new Error('Failed to fetch'), { sinRed: true });
const fallo = (status, code) => Object.assign(new Error(code), { status, code });

/** Lo que hay en YaQu. Cada móvil tiene su red. `antes`/`despues` rompen un guardado antes o después de escribirlo. */
function servidor(cambios = {}) {
  const s = { parte: { ...copia(BASE), ...cambios }, patches: [], sig: 100, antes: null, despues: null };
  s.firmar = () => { s.parte.estado = 'firmado'; s.parte.puedeEditarContenido = { ok: false, motivo: 'El parte está firmado.' }; };
  s.escribir = (cuerpo) => {
    // Las reglas de la ruta (`partes.routes.ts` y `casarLineasPorIdentidad`): recorta, el hueco es null, una cantidad vacía es 0 y un id que no conoce estrena otro.
    const de = {
      lineas: (v) => v.map((l) => ({ ...l, id: s.parte.lineas.some((x) => x.id === l.id) ? l.id : `n${s.sig++}`, unds: Number(l.unds), descripcion: String(l.descripcion).trim() })),
      tecnicos: (v) => v.map((x) => String(x).trim()).filter(Boolean),
    };
    const recorta = (v) => (typeof v === 'string' ? v.trim() || null : copia(v));
    for (const k of Object.keys(cuerpo)) s.parte[k] = (de[k] || recorta)(cuerpo[k]);
  };
  s.pedir = (movil) => async (ruta, op = {}) => {
    if (!movil.red) throw sinRed();
    if (/\/fotos$/.test(ruta)) return [];
    if ((op.method || 'GET') === 'GET') { if (s.alLeer) await s.alLeer(); return copia(s.parte); }
    const cuerpo = JSON.parse(op.body);
    if (!s.parte.puedeEditarContenido.ok) throw fallo(409, 'parte_locked');
    if (s.antes) await s.antes(cuerpo);
    if (cuerpo.lineas && cuerpo.lineas.some((l) => !Number.isFinite(Number(l.unds)) || !String(l.descripcion ?? '').trim())) throw fallo(400, 'lineas_invalidas');
    s.patches.push(cuerpo);
    s.escribir(cuerpo);
    if (s.despues) await s.despues(cuerpo);
    return copia(s.parte);
  };
  return s;
}

/** Un móvil con el parte abierto. `movil` se conserva de una carga a otra: es el teléfono. */
async function abrir(s, movil = {}, { cuenta = 1 } = {}) {
  movil.red ??= true;
  movil.teclas ??= {};
  const b = cargarDashboard(RAIZ);
  const deEste = movil.teclas;
  b.ctx.localStorage = {
    get length() { return Object.keys(deEste).length; },
    key: (i) => Object.keys(deEste)[i] ?? null,
    getItem: (k) => (k in deEste ? deEste[k] : null),
    setItem: (k, v) => { deEste[k] = String(v); },
    removeItem: (k) => { delete deEste[k]; },
  };
  b.ctx.appMerchantId = cuenta;
  b.ctx.appUserRole = 'admin';
  b.ctx.leerFirmasPendientes = async () => ({ estado: b.ctx.GUARDADO, firmas: [] });
  const relojes = [];
  b.ctx.setInterval = (fn, ms) => { relojes.push({ fn, ms, vivo: true }); return relojes.length; };
  b.ctx.clearInterval = (n) => { if (relojes[n - 1]) relojes[n - 1].vivo = false; };
  const c = b.mk('div');
  b.ctx.document.body.appendChild(c);
  const pads = [];
  const op = { apiRequest: s.pedir(movil), abrirPad: (p) => { pads.push(p.albaran); }, firmar: async () => ({}) };
  // Sin IndexedDB en el banco: sin red, la copia del parte es la última que se leyó.
  b.ctx.leerCopiaDeParte = async () => ({ copia: movil.copia ? { parte: copia(movil.copia), guardadaEn: Date.now() } : null });
  b.ctx.guardarCopiaDeParte = async (p) => { movil.copia = copia(p); };
  b.ctx.apuntarEnLaCopia = async () => {};
  await b.ctx.renderParteDetailView(c, 7, op);
  await pausa();
  const f = {
    b, c, pads, movil,
    casilla: (n) => con(c, 'data-parte-campo', n)[0],
    /** Con el cursor aún en la casilla: no hay `change`. */
    teclear: async (n, v) => { const x = f.casilla(n); x.value = v; assert.ok(x.disparar('input') > 0); await pausa(); },
    escribir: async (n, v) => { const x = f.casilla(n); x.value = v; assert.ok(x.disparar('change') > 0); await pausa(); },
    linea: async (que, i, v) => { const x = con(c, `data-linea-${que}`, String(i))[0]; x.value = v; assert.ok(x.disparar('change') > 0); await pausa(); },
    anadir: async (bloque, unds, desc) => {
      con(c, 'data-bloque', bloque).filter((x) => x.tagName === 'BUTTON' || attr(x, 'type') === 'button')[0].click();
      const fila = con(c, 'data-parte-linea-nueva', bloque).pop();
      con(fila, 'data-nueva-unds')[0].value = unds; const d = con(fila, 'data-nueva-desc')[0]; d.value = desc; d.disparar('change'); await pausa();
    },
    ofrece: () => con(c, 'data-escrito-elegir').map((x) => [attr(x, 'data-escrito-elegir'), texto(x).replace(/\s+/g, ' ').trim()]),
    elegir: async (cual) => { con(c, 'data-escrito-elegir', cual)[0].click(); await pausa(); },
    vuelve: async () => { movil.red = true; for (const r of relojes.filter((x) => x.vivo && x.ms === 30000)) r.fn(); await pausa(25); },
    avisos: () => con(c, 'data-parte-campo-no-guardado').map((x) => x.textContent),
    guardado: () => Object.keys(movil.teclas).filter((k) => k.startsWith('yaqu_parte_escrito_')),
    firmar: async () => { con(c, 'data-parte-firmar')[0].click(); await pausa(); },
    /** Otra pantalla en el mismo contenedor. */
    salir: () => { c.innerHTML = '<p>Trabajos</p>'; },
    otroParte: (parte) => b.ctx.renderParteDetailView(c, parte.id, op, copia(parte)),
    T: b.ctx.PARTE_LISTA_TEXTOS,
  };
  return f;
}
const CAMPOS = { notas: 'Cuadro cambiado', obra: 'Calle Nueva 1', referencia: 'R-77', entrada: '07:15', salida: '15:45', desplazamientos: '3', kilometros: '44', tecnicos: 'Uno, Dos' };

test('2198r ① cada campo escrito sin red sigue ahí al reabrir, sin red y con ella, y sube solo', async () => {
  for (const [n, v] of Object.entries(CAMPOS)) {
    const s = servidor(); const a = await abrir(s);
    a.movil.red = false;
    await a.escribir(n, v);
    const sigue = await abrir(s, a.movil);
    assert.equal(sigue.casilla(n).value, v, `🔴 ${n}: al reabrir sin red no está`);
    assert.deepEqual(sigue.avisos(), [sigue.T.sinSubir]);
    a.movil.red = true;
    const otra = await abrir(s, a.movil);
    assert.equal([].concat(s.parte[n]).join(', '), v, `🔴 ${n}: no ha subido`);
    assert.deepEqual([otra.casilla(n).value, otra.avisos(), otra.guardado()], [v, [], []]);
    assert.equal(s.patches.length, 1);
  }
});

test('2198r ① el tipo, y con el parte abierto sube en cuanto vuelve la red', async () => {
  const s = servidor(); const a = await abrir(s);
  a.movil.red = false;
  const radio = todos(a.c).filter((x) => attr(x, 'name') === 'parte-tipo').find((x) => attr(x, 'value') === 'instalacion');
  radio.checked = true; radio.disparar('change'); await pausa();
  await a.vuelve();
  assert.equal(s.parte.tipo, 'instalacion');
  assert.deepEqual([a.avisos(), a.guardado()], [[], []]);
});

test('2198r ① ni en otra cuenta ni pasados siete días', async () => {
  const s = servidor(); const a = await abrir(s);
  a.movil.red = false; await a.escribir('notas', 'Mía'); a.movil.red = true;
  const guardado = { ...a.movil.teclas };
  const deOtra = await abrir(s, { red: true, teclas: { ...guardado } }, { cuenta: 2 });
  assert.deepEqual([deOtra.casilla('notas').value, deOtra.guardado(), s.patches.length], ['Notas de antes', [], 0]);
  const viejo = JSON.parse(guardado.yaqu_parte_escrito_7);
  viejo.guardadoEn -= 8 * 24 * 3600 * 1000;
  const tarde = await abrir(s, { red: true, teclas: { yaqu_parte_escrito_7: JSON.stringify(viejo) } });
  assert.deepEqual([tarde.casilla('notas').value, tarde.guardado(), s.patches.length], ['Notas de antes', [], 0]);
});

test('2198r ① lo que se escribe mientras otro guardado viaja no se olvida', async () => {
  const s = servidor(); const a = await abrir(s);
  let soltar; s.antes = () => new Promise((r) => { soltar = r; });
  await a.escribir('notas', 'Primera');
  await a.escribir('notas', 'Segunda');
  s.antes = null; a.movil.red = false; soltar(); await pausa();
  assert.equal(s.parte.notas, 'Primera');
  a.movil.red = true;
  await abrir(s, a.movil);
  assert.equal(s.parte.notas, 'Segunda', '🔴 y sin preguntar: la primera también era suya');
});

test('2198r ① lo que YaQu no quiere no se vuelve a mandar', async () => {
  const s = servidor(); const a = await abrir(s);
  s.antes = async (c) => { if ('desplazamientos' in c) throw fallo(400, 'desplazamientos_negativo'); };
  await a.escribir('desplazamientos', '-3');
  assert.deepEqual([a.casilla('desplazamientos').value, a.avisos(), a.guardado()], ['1', ['No se ha guardado. Desplazamientos es 0 o más'], []]);
  // Escrito sin red, el «no» llega al volver.
  a.movil.red = false; await a.escribir('desplazamientos', '-4'); a.movil.red = true;
  const b = await abrir(s, a.movil);
  assert.deepEqual([b.avisos(), b.guardado(), s.parte.desplazamientos], [['No se ha guardado. Desplazamientos es 0 o más'], [], 1]);
});

test('2198r ② otro ha cambiado el mismo campo: no sube solo, se ven los dos y vale el que se elige', async () => {
  for (const [cual, queda] of [['suya', 'Lo del compañero'], ['mia', 'Lo mío']]) {
    const s = servidor(); const a = await abrir(s);
    a.movil.red = false; await a.escribir('notas', 'Lo mío');
    s.parte.notas = 'Lo del compañero';
    a.movil.red = true;
    const b = await abrir(s, a.movil);
    assert.equal(s.parte.notas, 'Lo del compañero', '🔴 lo ha pisado');
    assert.deepEqual(b.ofrece(), [['suya', 'Guardado en YaQu Lo del compañero'], ['mia', 'Solo en este móvil Lo mío']]);
    await b.vuelve();
    assert.equal(s.patches.length, 0, 'sin elegir no se manda');
    assert.equal((await abrir(s, a.movil)).ofrece().length, 2, 'y sigue ahí al volver a abrir');
    await b.firmar();
    assert.equal(b.pads[0].aviso, 'Hay un cambio sin guardar. No va en lo que se firma.');
    await b.elegir(cual);
    assert.equal(s.parte.notas, queda);
    assert.deepEqual([b.casilla('notas').value, b.ofrece(), b.guardado(), b.avisos()], [queda, [], [], []]);
  }
});

test('2198r ② con el parte abierto pasa lo mismo al volver la red; lo que no choca sube', async () => {
  const s = servidor(); const a = await abrir(s);
  a.movil.red = false; await a.escribir('notas', 'Lo mío'); await a.escribir('obra', 'Calle Nueva 1');
  s.parte.notas = 'Lo del compañero'; s.parte.referencia = 'R-10';
  await a.vuelve(); await pausa();
  assert.deepEqual([s.parte.notas, s.parte.obra, s.parte.referencia], ['Lo del compañero', 'Calle Nueva 1', 'R-10']);
  assert.equal(a.ofrece().length, 2);
  assert.equal(a.casilla('referencia').value, 'R-10', 'y se ve lo nuevo');
});

test('2198r ② si los dos escribieron lo mismo no hay nada que elegir', async () => {
  const s = servidor(); const a = await abrir(s);
  a.movil.red = false; await a.escribir('notas', 'Igual'); s.parte.notas = 'Igual'; a.movil.red = true;
  const b = await abrir(s, a.movil);
  assert.deepEqual([b.ofrece(), b.guardado(), s.patches.length], [[], [], 0]);
});

test('2198r ② no se repinta la ficha mientras se escribe en ella', async () => {
  const s = servidor(); const a = await abrir(s);
  a.movil.red = false; await a.escribir('notas', 'Lo mío');
  s.parte.notas = 'Lo del compañero';
  const obra = a.casilla('obra'); a.c.contains = () => true; a.b.ctx.document.activeElement = obra; obra.value = 'A medias';
  await a.vuelve();
  assert.equal(a.casilla('obra'), obra, '🔴 se ha llevado la casilla en la que se escribía');
  assert.equal(s.parte.notas, 'Lo del compañero');
  a.b.ctx.document.activeElement = null;
  await a.vuelve();
  assert.equal(a.ofrece().length, 2);
});

test('2198r ③ una línea corregida y otra nueva, sin red: siguen al reabrir y suben', async () => {
  const s = servidor(); const a = await abrir(s);
  a.movil.red = false;
  await a.linea('unds', 0, '5'); await a.linea('desc', 0, 'Revisión y ajuste'); await a.anadir('materiales', '3', 'Batería');
  const b = await abrir(s, a.movil);
  assert.deepEqual([con(b.c, 'data-linea-unds', '0')[0].value, con(b.c, 'data-linea-desc', '0')[0].value, con(b.c, 'data-nueva-desc')[0].value], ['5', 'Revisión y ajuste', 'Batería']);
  assert.ok(con(b.c, 'data-linea-no-guardada').length > 0, 'y se dice');
  await b.vuelve(); await b.vuelve(); await pausa(30);
  assert.deepEqual(s.parte.lineas.map((l) => [l.bloque, l.unds, l.descripcion]), [['mano_obra', 5, 'Revisión y ajuste'], ['materiales', 3, 'Batería']]);
  assert.equal(s.parte.lineas[0].id, 'l1');
  assert.deepEqual(b.guardado(), []);
});

test('2198r ③ las líneas de otro no se pierden al subir las mías', async () => {
  for (const cerrar of [true, false]) {
    const s = servidor(); const a = await abrir(s);
    a.movil.red = false;
    await a.linea('unds', 0, '5'); await a.anadir('materiales', '3', 'Batería');
    s.parte.lineas.push({ id: 'l9', bloque: 'materiales', unds: 1, descripcion: 'Sirena del compañero' });
    if (cerrar) { a.movil.red = true; await abrir(s, a.movil); await pausa(30); } else { await a.vuelve(); await a.vuelve(); await pausa(30); }
    assert.deepEqual(s.parte.lineas.map((l) => `${l.unds} ${l.descripcion}`).sort(), ['1 Sirena del compañero', '3 Batería', '5 Revisión'], cerrar ? 'al reabrir' : 'con el parte abierto');
  }
});

test('2198r ③ una línea que llegó y cuya respuesta se perdió no se apunta dos veces', async () => {
  const s = servidor(); const a = await abrir(s);
  s.despues = async () => { throw Object.assign(new Error('no se pudo confirmar'), { incierto: true }); };
  await a.anadir('materiales', '3', 'Batería');
  s.despues = null;
  const b = await abrir(s, a.movil); await pausa(20);
  assert.equal(s.parte.lineas.filter((l) => l.descripcion === 'Batería').length, 1);
  assert.deepEqual([con(b.c, 'data-nueva-desc').length, b.guardado()], [0, []]);
});

test('2198r ③ otro ha corregido la misma línea, o la ha quitado: se pregunta', async () => {
  for (const quitada of [false, true]) for (const cual of ['suya', 'mia']) {
    const s = servidor(); const a = await abrir(s);
    a.movil.red = false; await a.linea('unds', 0, '5');
    if (quitada) s.parte.lineas = []; else s.parte.lineas[0].unds = 9;
    const antes = copia(s.parte.lineas);
    a.movil.red = true;
    const b = await abrir(s, a.movil);
    assert.deepEqual(s.parte.lineas, antes, '🔴 lo ha pisado');
    assert.deepEqual(b.ofrece().map((x) => x[1]), [`Guardado en YaQu ${quitada ? '—' : '9 × Revisión'}`, 'Solo en este móvil 5 × Revisión']);
    await b.elegir(cual); await pausa(20);
    assert.deepEqual(s.parte.lineas.map((l) => [l.unds, l.descripcion]), cual === 'mia' ? [[5, 'Revisión']] : antes.map((l) => [l.unds, l.descripcion]));
    assert.deepEqual([b.ofrece(), b.guardado()], [[], []]);
  }
});

test('2198r ③ después de repintarse la ficha, lo siguiente que se queda sin subir también sube solo', async () => {
  const s = servidor(); const a = await abrir(s);
  a.movil.red = false; await a.escribir('notas', 'Lo mío'); await a.linea('unds', 0, '5');
  s.parte.notas = 'Lo del compañero'; s.parte.lineas.push({ id: 'l9', bloque: 'materiales', unds: 1, descripcion: 'Sirena' });
  await a.vuelve(); await pausa(40);
  assert.equal(a.ofrece().length, 2, '🔴 SUELO: la ficha no se ha repintado');
  assert.equal(s.parte.lineas[0].unds, 5);
  a.movil.red = false; await a.escribir('kilometros', '44');
  await a.vuelve(); await pausa(30);
  assert.equal(s.parte.kilometros, 44, '🔴 el turno se lo quedó la ficha de antes');
});

test('2198r ④ firmado entre medias: no se manda nada, se enseña lo que no llegó y se puede quitar', async () => {
  const s = servidor(); const a = await abrir(s);
  a.movil.red = false; await a.escribir('notas', 'Lo mío'); await a.linea('unds', 0, '5'); await a.anadir('materiales', '3', 'Batería');
  s.firmar(); const antes = copia(s.parte); a.movil.red = true;
  const b = await abrir(s, a.movil); await b.vuelve();
  assert.deepEqual([s.parte, s.patches.length], [antes, 0], '🔴 ha tocado un parte firmado');
  const caja = con(b.c, 'data-parte-sin-subir')[0];
  const dice = texto(caja);
  for (const x of ['El parte ya está firmado. Esto que escribiste no se ha guardado.', 'Notas', 'Lo mío', '5 × Revisión', '3 × Batería']) assert.ok(dice.includes(x), `🔴 calla «${x}»: ${dice}`);
  assert.deepEqual(['obra', 'tecnicos', 'notas'].map((x) => texto(con(b.c, 'data-parte-resumen', x)[0])), ['Obra de antes · R-9', 'Uno', 'Notas de antes'], '🔴 el parte firmado se enseña vacío');
  con(caja, 'data-parte-sin-subir-quitar')[0].click();
  assert.deepEqual([con(b.c, 'data-parte-sin-subir').length, b.guardado()], [0, []]);
});

test('2198r ④ se firma con la ficha abierta: el guardado que llega tarde se enseña, no se calla', async () => {
  const s = servidor(); const a = await abrir(s);
  s.firmar();
  await a.escribir('notas', 'Llegó tarde');
  assert.ok(texto(con(a.c, 'data-parte-sin-subir')[0]).includes('Llegó tarde'));
  assert.equal(s.parte.notas, 'Notas de antes');
});

test('2198r ④ si YaQu dice que no al guardar y que sí al leer, no se repinta sin parar', async () => {
  const s = servidor(); const a = await abrir(s);
  let veces = 0; s.antes = async () => { veces += 1; if (veces < 20) throw fallo(409, 'parte_locked'); };
  await a.escribir('notas', 'Lo mío'); await pausa(60);
  assert.ok(veces <= 3, `🔴 ${veces} intentos seguidos`);
  assert.deepEqual([a.casilla('notas').value, a.guardado().length], ['Lo mío', 1]);
});

test('2198r ⑤ el punto de «Qué hay que hacer» se añade a lo que haya, sin quitar el de otro', async () => {
  const s = servidor(); const a = await abrir(s);
  a.movil.red = false;
  const casilla = con(a.c, 'data-parte-punto-nuevo')[0]; casilla.value = 'Cambiar sirena'; con(a.c, 'data-parte-punto-anadir')[0].click(); await pausa();
  const b = await abrir(s, a.movil);
  assert.equal(con(b.c, 'data-parte-punto-nuevo')[0].value, 'Cambiar sirena');
  s.parte.queHayQueHacerPropio = ['Mirar la caldera', 'Del compañero'];
  await b.vuelve(); a.movil.red = true;
  const c = await abrir(s, a.movil);
  assert.deepEqual(s.parte.queHayQueHacerPropio, ['Mirar la caldera', 'Del compañero', 'Cambiar sirena']);
  assert.deepEqual([con(c.c, 'data-parte-punto-nuevo')[0].value, c.guardado()], ['', []]);
});

test('2198r ③ salir mientras viaja: lo corregido llega entero, y nada de otro parte se cuela en éste', async () => {
  for (const alSalir of ['lista', 'otro parte']) {
    // Reabierto con red: el reintento está mirando qué hay en YaQu cuando se sale.
    const s = servidor(); const a = await abrir(s);
    a.movil.red = false; await a.linea('unds', 0, '5'); await a.escribir('notas', 'Lo mío'); a.movil.red = true;
    let soltar; const pedir = s.pedir; const espera = new Promise((r) => { soltar = r; });
    s.pedir = (m) => { const p = pedir(m); let n = 0; return async (ruta, op) => { if (/partes\/7$/.test(ruta) && !op && (n += 1) > 1) await espera; return p(ruta, op); }; };
    const b = await abrir(s, a.movil);
    if (alSalir === 'lista') b.salir(); else await b.otroParte({ ...BASE, id: 8, notas: 'Del otro', lineas: [{ id: 'z1', bloque: 'mano_obra', unds: 77, descripcion: 'De otro cliente' }] });
    const seVe = b.c.innerHTML; soltar(); await pausa(40);
    assert.deepEqual(s.parte.lineas, [{ id: 'l1', bloque: 'mano_obra', unds: 5, descripcion: 'Revisión' }], `🔴 ${alSalir}`);
    assert.deepEqual([s.parte.notas, b.guardado()], ['Lo mío', []]);
    assert.equal(b.c.innerHTML, seVe, '🔴 ha pintado en la pantalla de otro');
  }
});

test('2198r ③ salir con un guardado recién hecho no apunta como mías las líneas de otro parte', async () => {
  const s = servidor(); const a = await abrir(s);
  let soltar; s.antes = () => new Promise((r) => { soltar = r; });
  await a.linea('unds', 0, '5');
  await a.otroParte({ ...BASE, id: 8, lineas: [{ id: 'z1', bloque: 'mano_obra', unds: 77, descripcion: 'De otro cliente' }] });
  s.antes = null; soltar(); await pausa();
  assert.deepEqual([s.parte.lineas[0].unds, a.guardado()], [5, []]);
});

test('2198r ② salir sin elegir y reabrir sin red: se vuelve a preguntar, y al volver la red no se pisa', async () => {
  for (const que of ['nota', 'línea']) {
    const s = servidor(); const a = await abrir(s);
    a.movil.red = false;
    if (que === 'nota') await a.escribir('notas', 'Lo mío'); else await a.linea('unds', 0, '5');
    if (que === 'nota') s.parte.notas = 'Lo del compañero'; else s.parte.lineas[0].unds = 9;
    const antes = copia(s.parte);
    a.movil.red = true; assert.equal((await abrir(s, a.movil)).ofrece().length, 2, '🔴 SUELO');
    a.movil.red = false; const b = await abrir(s, a.movil);
    assert.equal(b.ofrece().length, 2, `🔴 ${que}: sin red ya no pregunta`);
    await b.vuelve(); await b.vuelve();
    assert.deepEqual(s.parte, antes, `🔴 ${que}: lo ha pisado`);
  }
});

test('2198r ① con la prueba caducada no se borra: el parte sigue siendo suyo', async () => {
  const s = servidor(); const a = await abrir(s);
  a.movil.red = false; await a.escribir('notas', 'Lo mío'); a.movil.red = true;
  const pedir = s.pedir;
  s.pedir = () => async () => { throw Object.assign(fallo(403), { handled: true }); };
  const b = await abrir(s, a.movil);
  assert.equal(b.guardado().length, 1, '🔴 al abrir');
  s.pedir = pedir;
  const c = await abrir(s, a.movil);
  assert.deepEqual([s.parte.notas, c.guardado()], ['Lo mío', []]);
  s.antes = async () => { throw Object.assign(fallo(403), { handled: true }); };
  await c.escribir('obra', 'Otra calle');
  assert.equal(c.guardado().length, 1, '🔴 al guardar');
});

test('2198r ③ una corrección que YaQu no admite no arrastra a las demás ni se manda sin parar', async () => {
  const s = servidor({ lineas: [{ id: 'l1', bloque: 'mano_obra', unds: 2, descripcion: 'Revisión' }, { id: 'l2', bloque: 'mano_obra', unds: 1, descripcion: 'Limpieza' }] });
  let noes = 0; s.antes = async (c) => { if (c.lineas && c.lineas.some((l) => !l.descripcion.trim())) { noes += 1; throw fallo(400, 'lineas'); } };
  const a = await abrir(s);
  a.movil.red = false; await a.linea('desc', 0, ''); await a.linea('unds', 1, '4'); await a.anadir('materiales', '3', 'Batería');
  await a.vuelve(); await a.vuelve(); await pausa(30);
  assert.deepEqual(s.parte.lineas.map((l) => [l.unds, l.descripcion]), [[2, 'Revisión'], [4, 'Limpieza'], [3, 'Batería']]);
  assert.equal(con(a.c, 'data-linea-desc', '0')[0].value, 'Revisión');
  assert.equal(con(a.c, 'data-correccion-rechazada').length, 1, '🔴 y se calla');
  assert.deepEqual([noes, a.guardado()], [0, []]);
});

test('2198r ③ el «no» que no se puede prever también se dice una vez, y no se repite', async () => {
  const s = servidor(); const a = await abrir(s);
  a.movil.red = false; await a.linea('unds', 0, '5');
  let noes = 0; s.antes = async () => { noes += 1; throw fallo(400, 'lineas'); };
  await a.vuelve(); await a.vuelve(); await a.vuelve();
  assert.deepEqual([noes, a.guardado(), con(a.c, 'data-linea-unds', '0')[0].value, con(a.c, 'data-correccion-rechazada').length], [1, [], '2', 1]);
});

test('2198r ② «0012» no es «12»: en un texto no se da por igual', async () => {
  const s = servidor(); const a = await abrir(s);
  a.movil.red = false; await a.escribir('referencia', '0012'); await a.escribir('kilometros', '12.0'); s.parte.referencia = '12'; a.movil.red = true;
  const b = await abrir(s, a.movil);
  assert.deepEqual(b.ofrece().map((x) => x[1]), ['Guardado en YaQu 12', 'Solo en este móvil 0012']);
});

test('2198r ③ quitar otra línea o pulsar «Es correcto» no se lleva lo que falta por elegir ni lo que falta por subir', async () => {
  const s = servidor({ lineas: [{ id: 'l1', bloque: 'mano_obra', unds: 2, descripcion: 'Revisión' }, { id: 'l2', bloque: 'mano_obra', unds: 1, descripcion: 'Clave 1234', datosNoRespaldados: ['1234'] }] });
  const a = await abrir(s);
  a.movil.red = false; await a.linea('unds', 0, '5'); s.parte.lineas[0].unds = 9; a.movil.red = true;
  const b = await abrir(s, a.movil);
  a.movil.red = false; await b.anadir('materiales', '3', 'Batería');
  const correcto = con(b.c, 'data-es-correcto')[0]; assert.ok(correcto, '🔴 SUELO: no hay «Es correcto»');
  correcto.click(); await pausa();
  assert.equal(b.ofrece().length, 2, '🔴 la pregunta ha desaparecido sin elegir');
  await b.vuelve(); await pausa(20);
  assert.ok(s.parte.lineas.some((l) => l.descripcion === 'Batería'), '🔴 la línea nueva ya no sube');
});

test('2198r ⑤ el punto pendiente se corrige o se quita en su casilla, y al subir no mueve el cursor', async () => {
  const pendiente = async () => {
    const s = servidor(); const a = await abrir(s); a.movil.red = false;
    const x = con(a.c, 'data-parte-punto-nuevo')[0]; x.value = 'Cambiar sirena'; con(a.c, 'data-parte-punto-anadir')[0].click(); await pausa();
    return { s, a, casilla: () => con(a.c, 'data-parte-punto-nuevo')[0] };
  };
  const q = await pendiente();
  q.casilla().value = ''; q.casilla().disparar('input');
  await q.a.vuelve();
  assert.deepEqual([q.s.patches.length, q.a.guardado()], [0, []], '🔴 lo quitó y se ha añadido');
  const p = await pendiente();
  p.casilla().value = 'Cambiar batería'; p.casilla().disparar('input');
  const nota = p.a.casilla('notas'); p.a.b.ctx.document.activeElement = nota;
  let enfocada = 0; const buscar = p.a.c.querySelector;
  p.a.c.querySelector = function (q) { const n = buscar.call(this, q); if (n && q === '[data-parte-punto-nuevo]') n.focus = () => { enfocada += 1; }; return n; };
  await p.a.vuelve();
  assert.deepEqual(p.s.parte.queHayQueHacerPropio, ['Mirar la caldera', 'Cambiar batería']);
  assert.equal(enfocada, 0, '🔴 le ha quitado el cursor');
});

test('2198r ③ otro apunta una línea igual que la mía, escrita sin red: son dos', async () => {
  const s = servidor(); const a = await abrir(s);
  a.movil.red = false; await a.anadir('mano_obra', '2', 'Hora de oficial');
  s.parte.lineas.push({ id: 'l9', bloque: 'mano_obra', unds: 2, descripcion: 'Hora de oficial' });
  a.movil.red = true; await abrir(s, a.movil); await pausa(20);
  assert.equal(s.parte.lineas.filter((l) => l.descripcion === 'Hora de oficial').length, 2, '🔴 la mía se ha tirado sin decirlo');
});

test('2198r ① se copia al teclear: cerrar con el cursor en la casilla no se lo lleva, y deshacerlo no deja nada', async () => {
  const s = servidor(); const a = await abrir(s);
  a.movil.red = false; await a.teclear('notas', 'A medio escr');
  const x = con(a.c, 'data-linea-desc', '0')[0]; x.value = 'Revisión larga'; x.disparar('input');
  const b = await abrir(s, a.movil);
  assert.deepEqual([b.casilla('notas').value, con(b.c, 'data-linea-desc', '0')[0].value], ['A medio escr', 'Revisión larga']);
  const c = await abrir(servidor()); await c.teclear('obra', 'Otra'); assert.equal(c.guardado().length, 1);
  await c.teclear('obra', 'Obra de antes'); assert.deepEqual(c.guardado(), []);
});

test('2198r ① una respuesta cortada a medias no borra lo escrito', async () => {
  const s = servidor(); const a = await abrir(s);
  a.movil.red = false; await a.escribir('notas', 'Lo mío'); await a.linea('unds', 0, '5'); a.movil.red = true;
  const pedir = s.pedir;
  s.pedir = (m) => { const p = pedir(m); let n = 0; return async (r, op) => { if (/partes\/7$/.test(r) && (n += 1) > 1) throw new TypeError('network error'); return p(r, op); }; };
  const b = await abrir(s, a.movil); await pausa(20);
  assert.equal(b.guardado().length, 1, '🔴 borrado sin que YaQu dijera que no');
  s.pedir = pedir; await abrir(s, a.movil); await pausa(20);
  assert.deepEqual([s.parte.notas, s.parte.lineas[0].unds], ['Lo mío', 5]);
});

test('2198r ③ una línea recuperada que se devuelve a como estaba también se guarda', async () => {
  const s = servidor(); const a = await abrir(s);
  a.movil.red = false; await a.linea('unds', 0, '5'); a.movil.red = true;
  const b = await abrir(s, a.movil); await pausa(20);
  assert.equal(s.parte.lineas[0].unds, 5, '🔴 SUELO');
  await b.linea('unds', 0, '2');
  assert.equal(s.parte.lineas[0].unds, 2, '🔴 la pantalla dice 2 y YaQu tiene 5');
});

test('2198r ③ lo que se corrige mientras viaja la «×» de otra línea no se pierde', async () => {
  const s = servidor({ lineas: [{ id: 'l1', bloque: 'mano_obra', unds: 2, descripcion: 'Revisión' }, { id: 'l2', bloque: 'mano_obra', unds: 1, descripcion: 'Sobra' }] });
  const a = await abrir(s);
  let soltar; s.antes = () => new Promise((r) => { soltar = r; });
  con(a.c, 'data-indice', '1')[0].click(); await pausa();
  await a.linea('unds', 0, '3'); s.antes = null; soltar(); await pausa(40);
  assert.deepEqual(s.parte.lineas.map((l) => [l.unds, l.descripcion]), [[3, 'Revisión']]);
  assert.deepEqual(a.guardado(), []);
});

test('2198r ③ de una corrección rechazada no queda nada pendiente: el pad no dice lo contrario', async () => {
  const s = servidor(); const a = await abrir(s);
  a.movil.red = false; await a.linea('desc', 0, ''); await a.vuelve(); await a.firmar();
  assert.equal(con(a.c, 'data-correccion-rechazada').length, 1, '🔴 SUELO');
  assert.equal(a.pads.length, 1); assert.ok(!a.pads[0].aviso, a.pads[0].aviso);
});

test('2198r ⑤ corregir el punto mientras se reintenta vale, suba o no', async () => {
  const s = servidor(); const a = await abrir(s); a.movil.red = false;
  const casilla = () => con(a.c, 'data-parte-punto-nuevo')[0];
  casilla().value = 'Cambiar sirena'; con(a.c, 'data-parte-punto-anadir')[0].click(); await pausa();
  let cortar; s.antes = () => new Promise((_, no) => { cortar = () => no(sinRed()); });
  await a.vuelve(); casilla().value = 'Cambiar batería'; casilla().disparar('input'); cortar(); await pausa();
  assert.equal(casilla().value, 'Cambiar batería');
  s.antes = null; await a.vuelve();
  assert.deepEqual(s.parte.queHayQueHacerPropio, ['Mirar la caldera', 'Cambiar batería']);
});

test('2198r ① la misma cuenta en dos pestañas: la que no tiene nada pendiente no borra lo de la otra', async () => {
  const s = servidor(); const movil = {}; const a = await abrir(s, movil); const b = await abrir(s, movil);
  s.antes = async (c) => { if ('notas' in c) throw sinRed(); };
  await a.escribir('notas', 'Lo mío'); await b.linea('unds', 0, '3');
  assert.equal(a.guardado().length, 1, '🔴 la otra pestaña lo ha borrado');
  s.antes = null; await abrir(s, movil);
  assert.equal(s.parte.notas, 'Lo mío');
});

test('2198r ③ salir justo al apuntar una línea: llega una vez, y luego no se resucita', async () => {
  const s = servidor(); const a = await abrir(s);
  let soltar; s.antes = () => new Promise((r) => { soltar = r; });
  await a.anadir('materiales', '2', 'Tubo'); a.salir(); s.antes = null; soltar(); await pausa();
  assert.equal(s.parte.lineas.length, 2, '🔴 SUELO');
  assert.deepEqual(a.guardado(), [], '🔴 ya está en YaQu y sigue pendiente');
  s.parte.lineas[1].descripcion = 'Tubo de cobre'; await abrir(s, a.movil); await pausa(20);
  assert.deepEqual(s.parte.lineas.map((l) => l.descripcion), ['Revisión', 'Tubo de cobre']);
});

test('2198r ③ la ficha se repinta con la línea viajando: se apunta una sola vez', async () => {
  const s = servidor(); const a = await abrir(s);
  let soltar; s.despues = () => new Promise((r) => { soltar = r; });
  await a.anadir('materiales', '2', 'Tubo');
  await a.otroParte(s.parte); s.despues = null; soltar(); await pausa(40);
  assert.deepEqual(s.parte.lineas.map((l) => l.descripcion), ['Revisión', 'Tubo']);
  assert.deepEqual(a.guardado(), []);
});

test('2198r ① lo que se queda a medio teclear no cambia un dato: ni la cantidad a cero, ni un número que no lo es', async () => {
  const s = servidor(); const a = await abrir(s);
  const x = con(a.c, 'data-linea-unds', '0')[0]; x.value = ''; x.disparar('input');
  const km = a.casilla('kilometros'); km.value = '99'; km.disparar('input');
  assert.equal(a.guardado().length, 1, '🔴 SUELO');
  km.value = ''; km.validity = { badInput: true }; km.disparar('input'); km.validity = { badInput: true };
  Object.defineProperty(km, 'validity', { get: () => ({ badInput: km.value === '' }) }); km.disparar('change'); await pausa();
  assert.deepEqual(a.guardado(), []);
  await abrir(s, a.movil); await pausa(20);
  assert.deepEqual([s.parte.kilometros, s.parte.lineas[0].unds], [12, 2]);
});

test('2198r ③ con el cursor en una línea no se le quita de debajo lo que escribe', async () => {
  const s = servidor(); const a = await abrir(s);
  a.movil.red = false; await a.linea('unds', 0, '5');
  const d = con(a.c, 'data-linea-desc', '0')[0]; a.b.ctx.document.activeElement = d; d.value = ''; d.disparar('input');
  await a.vuelve();
  assert.deepEqual([d.value, s.patches.length, con(a.c, 'data-correccion-rechazada').length], ['', 0, 0]);
  d.value = 'Revisión entera'; a.b.ctx.document.activeElement = null; d.disparar('change'); await pausa(20);
  assert.deepEqual([s.parte.lineas[0].unds, s.parte.lineas[0].descripcion], [5, 'Revisión entera']);
});

test('2198r ① Técnicos con la lista del equipo: teclear en la casilla no quita a los marcados', async () => {
  const s = servidor({ tecnicos: ['Ana', 'Luis'] }); const pedir = s.pedir;
  s.pedir = (m) => { const p = pedir(m); return async (r, op) => (/partes\/7/.test(r) ? p(r, op) : [{ id: 1, name: 'Ana', role: 'tecnico', status: 'active', active: true }, { id: 2, name: 'Luis', role: 'tecnico', status: 'active', active: true }]); };
  const a = await abrir(s);
  const linea = con(a.c, 'data-parte-plegable', 'tecnicos')[0]; linea.disparar('toggle'); await pausa(20);
  const otra = a.casilla('tecnicos'); assert.equal(otra.value, '', '🔴 SUELO: la lista del equipo no se ha montado');
  await a.teclear('tecnicos', 'P'); await a.teclear('tecnicos', '');
  assert.deepEqual(a.guardado(), []);
  await a.teclear('tecnicos', 'Pedro'); await abrir(s, a.movil); await pausa(20);
  assert.deepEqual([...s.parte.tecnicos].sort(), ['Ana', 'Luis', 'Pedro']);
});

test('2198r ① vaciar una casilla para volver a escribir no borra nada, ni en YaQu ni en el móvil', async () => {
  const s = servidor(); const a = await abrir(s);
  await a.teclear('kilometros', ''); await a.teclear('notas', '');
  assert.deepEqual(a.guardado(), []);
  a.movil.red = false; await a.linea('unds', 0, '5'); await a.linea('desc', 0, 'Revisión entera'); await a.anadir('materiales', '3', 'Cable');
  for (const x of [con(a.c, 'data-linea-desc', '0')[0], con(a.c, 'data-nueva-unds')[0]]) { x.value = ''; x.disparar('input'); }
  a.movil.red = true; await abrir(s, a.movil); await pausa(30);
  assert.deepEqual([s.parte.kilometros, s.parte.notas, s.parte.lineas.map((l) => [l.unds, l.descripcion])], [12, 'Notas de antes', [[5, 'Revisión entera'], [3, 'Cable']]]);
  // Salir de la casilla con ella vacía sí es vaciarla.
  const t = servidor(); const b = await abrir(t);
  b.movil.red = false; await b.escribir('notas', ''); await b.linea('unds', 0, ''); b.movil.red = true;
  await abrir(t, b.movil); await pausa(20);
  assert.deepEqual([t.parte.notas, t.parte.lineas[0].unds], [null, 0]);
});

test('2198r ③ se sabe que la línea no llegó aunque ya se hubiera salido: la igual de otro no la sustituye', async () => {
  const s = servidor(); const a = await abrir(s);
  let cortar; s.antes = () => new Promise((_, no) => { cortar = () => no(sinRed()); });
  await a.anadir('materiales', '1', 'Enchufe'); a.salir(); s.antes = null; cortar(); await pausa();
  s.parte.lineas.push({ id: 'l9', bloque: 'materiales', unds: 1, descripcion: 'Enchufe' });
  await abrir(s, a.movil); await pausa(20);
  assert.equal(s.parte.lineas.filter((l) => l.descripcion === 'Enchufe').length, 2);
});

test('2198r ③ salir y volver a entrar con la línea aún viajando: una sola', async () => {
  const s = servidor(); const a = await abrir(s);
  let soltar; s.antes = () => new Promise((r) => { soltar = r; });
  await a.anadir('materiales', '2', 'Enchufe'); a.salir(); await a.otroParte(s.parte);
  s.antes = null; soltar(); await pausa(40); await a.vuelve(); await pausa(30);
  assert.equal(s.parte.lineas.filter((l) => l.descripcion === 'Enchufe').length, 1);
  assert.deepEqual(a.guardado(), []);
});

test('2198r ① volver a lo de antes mientras viaja el cambio también se recuerda', async () => {
  const s = servidor(); const a = await abrir(s);
  let soltar; s.antes = () => new Promise((r) => { soltar = r; });
  await a.escribir('referencia', 'B'); await a.teclear('referencia', 'R-9'); s.antes = null; soltar(); await pausa();
  assert.equal(s.parte.referencia, 'B', '🔴 SUELO');
  await abrir(s, a.movil);
  assert.equal(s.parte.referencia, 'R-9');
});

test('2198r ⑥ un reintento que acaba después de cerrar sesión no lo vuelve a escribir', async () => {
  const s = servidor(); const a = await abrir(s);
  a.movil.red = false; await a.escribir('notas', 'De un cliente');
  await a.b.ctx.purgarDatosLocales();
  for (let i = 0; i < 2; i += 1) { await a.vuelve(); a.movil.red = false; await a.escribir('obra', `Calle ${i}`); }
  assert.deepEqual(a.guardado(), []);
});

test('2198r ⑥ cerrar sesión se lo lleva', async () => {
  const s = servidor(); const a = await abrir(s);
  a.movil.red = false; await a.escribir('notas', 'De un cliente');
  assert.equal(a.guardado().length, 1, '🔴 SUELO: no hay nada que borrar');
  await a.b.ctx.purgarDatosLocales();
  assert.deepEqual(a.guardado(), []);
});

// ─── Lo que encontró la revisión independiente ───
/** Deja la próxima lectura de YaQu a medias; `soltar()` la contesta. */
const leyendo = (s) => { let soltar; s.alLeer = () => { s.alLeer = null; return new Promise((r) => { soltar = r; }); }; return () => soltar(); };
const conCursorEn = (a, x) => { a.c.contains = () => true; a.b.ctx.document.activeElement = x; };
const intermediario = (status) => Object.assign(new Error(`API ${status}: Forbidden`), { status, code: null });

test('2198r ⑦ lo que se escribe mientras el reintento mira YaQu no pisa lo de otro', async () => {
  const s = servidor(); const a = await abrir(s);
  a.movil.red = false; await a.escribir('notas', 'Mía 1');
  s.parte.notas = 'De la oficina';
  const soltar = leyendo(s); await a.vuelve();
  await a.escribir('notas', 'Mía 2'); await a.escribir('notas', 'Mía 3'); soltar(); await pausa(40);
  assert.deepEqual([s.parte.notas, s.patches.length], ['De la oficina', 0], '🔴 lo ha pisado en silencio');
  assert.deepEqual(a.ofrece().map((x) => x[1]), ['Guardado en YaQu De la oficina', 'Solo en este móvil Mía 3']);
});

test('2198r ⑦ si el que falla es el primero, los que esperan detrás tampoco pisan lo de otro', async () => {
  const s = servidor(); const a = await abrir(s);
  let cortar; s.antes = () => new Promise((_, no) => { cortar = () => no(sinRed()); });
  await a.escribir('notas', 'Uno'); await a.escribir('notas', 'Dos'); await a.escribir('notas', 'Tres');
  s.antes = null; s.parte.notas = 'De la oficina'; cortar(); await pausa(40);
  assert.deepEqual([s.parte.notas, s.patches.length], ['De la oficina', 0]);
  assert.equal(a.ofrece()[1][1], 'Solo en este móvil Tres');
});

test('2198r ⑦ la «×» pulsada mientras el reintento mira YaQu no se lleva la línea de otro', async () => {
  for (const pendiente of ['corregida', 'nueva']) {
    const s = servidor({ lineas: [{ id: 'l1', bloque: 'mano_obra', unds: 2, descripcion: 'Revisión' }, { id: 'l2', bloque: 'materiales', unds: 3, descripcion: 'Cable' }] });
    const a = await abrir(s);
    a.movil.red = false; if (pendiente === 'nueva') await a.anadir('materiales', '4', 'Codo'); else await a.linea('unds', 0, '9');
    s.parte.lineas.push({ id: 'of', bloque: 'materiales', unds: 1, descripcion: 'De la oficina', precioUnitario: 12 });
    const soltar = leyendo(s); await a.vuelve();
    con(a.c, 'data-indice', '1')[0].click(); await pausa(); soltar(); await pausa(60);
    assert.deepEqual(s.parte.lineas.slice(0, 3).map((l) => l.id), ['l1', 'l2', 'of'], `🔴 ${pendiente}: se ha llevado la de la oficina, o le ha cambiado el id`);
    assert.ok(con(a.c, 'data-linea-no-guardada').length > 0, 'y se dice que la «×» no se hizo');
    assert.equal(s.parte.lineas.some((l) => (pendiente === 'nueva' ? l.descripcion === 'Codo' : l.unds === 9)), true, 'lo mío sube');
  }
});

test('2198r ⑦ con el reintento esperando a que se acabe de escribir, ni la «×» ni otra línea se llevan la de otro', async () => {
  for (const que of ['×', 'otra línea']) {
    const s = servidor(); const a = await abrir(s);
    a.movil.red = false; await a.anadir('materiales', '1', 'Codo');
    s.parte.lineas.push({ id: 'of', bloque: 'materiales', unds: 1, descripcion: 'De la oficina' }); a.movil.red = true;
    conCursorEn(a, a.casilla('notas'));
    if (que === '×') con(a.c, 'data-indice', '0')[0].click(); else await a.anadir('materiales', '2', 'Llave');
    await pausa(40);
    assert.ok(s.parte.lineas.some((l) => l.id === 'of'), `🔴 ${que}`);
    assert.ok(con(a.c, 'data-linea-no-guardada').length > (que === '×' ? 1 : 0), 'y se dice');
  }
});

test('2198r ⑦ la «×» que no se hace porque hay otra cosa en YaQu se dice', async () => {
  const s = servidor(); const a = await abrir(s);
  a.movil.red = false; await a.linea('unds', 0, '9'); s.parte.lineas.push({ id: 'of', bloque: 'materiales', unds: 1, descripcion: 'De la oficina' }); a.movil.red = true;
  con(a.c, 'data-indice', '0')[0].click(); await pausa(50);
  assert.deepEqual(s.parte.lineas.map((l) => [l.id, l.unds]), [['l1', 9], ['of', 1]]);
  assert.equal(con(a.c, 'data-linea-no-guardada').length, 1);
});

test('2198r ⑤ quitar un punto con otro sin subir no se lleva el de otro', async () => {
  const s = servidor(); const a = await abrir(s);
  a.movil.red = false; const x = con(a.c, 'data-parte-punto-nuevo')[0]; x.value = 'Cambiar sirena'; con(a.c, 'data-parte-punto-anadir')[0].click(); await pausa();
  s.parte.queHayQueHacerPropio.push('De la oficina'); a.movil.red = true;
  con(a.c, 'data-parte-punto-quitar', '0')[0].click(); await pausa();
  assert.deepEqual([s.parte.queHayQueHacerPropio, con(a.c, 'data-parte-punto-nuevo')[0].value], [['De la oficina'], 'Cambiar sirena']);
  await a.vuelve(); assert.deepEqual([s.parte.queHayQueHacerPropio, a.guardado()], [['De la oficina', 'Cambiar sirena'], []]);
});

test('2198r ⑦ dos líneas nuevas sin subir: la segunda tampoco se lleva la de otro', async () => {
  const s = servidor(); const a = await abrir(s);
  a.movil.red = false; await a.anadir('materiales', '1', 'Codo');
  s.parte.lineas.push({ id: 'of', bloque: 'materiales', unds: 1, descripcion: 'De la oficina' }); a.movil.red = true;
  await a.anadir('materiales', '2', 'Llave'); await a.vuelve(); await pausa(40);
  assert.deepEqual(s.parte.lineas.map((l) => l.descripcion).sort(), ['Codo', 'De la oficina', 'Llave', 'Revisión']);
});

test('2198r ⑦ se pregunta aunque el guardado se quedara a medias, y nada quita la pregunta sin elegir', async () => {
  const s = servidor(); const a = await abrir(s);
  s.antes = async () => { s.antes = null; s.parte.notas = 'De la oficina'; throw Object.assign(new Error('no se pudo confirmar'), { incierto: true }); };
  await a.escribir('notas', 'Mía'); await pausa(20);
  assert.deepEqual([a.ofrece().length, a.avisos()], [2, []], '🔴 un aviso rojo donde había que elegir');
  await a.firmar();
  assert.equal(a.pads[0].aviso, 'Hay un cambio sin guardar. No va en lo que se firma.', '🔴 se firma sin decirlo');
});

test('2198r ⑦ si llegó aunque no volviera la respuesta, no se dice que no', async () => {
  const s = servidor(); const a = await abrir(s);
  s.despues = async () => { s.despues = null; throw Object.assign(new Error('no se pudo confirmar'), { incierto: true }); };
  await a.escribir('notas', 'Mía'); await pausa(20);
  assert.deepEqual([s.parte.notas, a.avisos(), a.guardado()], ['Mía', [], []]);
});

test('2198r ⑦ con las dos versiones a la vista no se escribe encima: primero se elige', async () => {
  const s = servidor(); const a = await abrir(s);
  a.movil.red = false; await a.escribir('entrada', '07:15'); await a.linea('unds', 0, '5');
  s.parte.entrada = '09:00'; s.parte.lineas[0].unds = 9; a.movil.red = true;
  const b = await abrir(s, a.movil); const unds = () => con(b.c, 'data-linea-unds', '0')[0]; const equis = () => con(b.c, 'data-indice', '0')[0];
  const ahora = con(b.c, 'data-parte-ahora', 'entrada')[0];
  assert.deepEqual([b.casilla('entrada').readOnly, ahora.disabled, unds().readOnly, equis().disabled, !!b.casilla('salida').readOnly], [true, true, true, true, false]);
  await b.teclear('entrada', '10:00'); await b.escribir('entrada', '10:00'); await b.linea('unds', 0, '4');
  assert.deepEqual([b.casilla('entrada').value, unds().value, b.ofrece().length, s.patches.length], ['09:00', '9', 4, 0]);
  await b.elegir('suya'); await b.elegir('mia'); await pausa(20);
  assert.deepEqual([b.casilla('entrada').readOnly, ahora.disabled, unds().readOnly, equis().disabled, b.ofrece()], [false, false, false, false, []]);
  assert.deepEqual([s.parte.entrada, s.parte.lineas[0].unds, b.guardado()], ['09:00', 5, []]);
});

test('2198r ⑦ cada pregunta dice de qué es y se anuncia', async () => {
  const s = servidor(); const a = await abrir(s);
  a.movil.red = false; await a.escribir('entrada', '07:15'); await a.escribir('salida', '15:00'); s.parte.entrada = '09:00'; s.parte.salida = '10:00'; a.movil.red = true;
  const b = await abrir(s, a.movil);
  const dicen = con(b.c, 'data-parte-campo-por-elegir').map((x) => con(x, 'role', 'alert').map((p) => texto(p).replace(/\s+/g, ' ').trim()));
  const T = 'Esto ha cambiado en YaQu mientras lo escribías. Mira lo que hay y elige.';
  assert.deepEqual(dicen, [[`Entrada ${T}`], [`Salida ${T}`]]);
});

test('2198r ⑦ elegir Técnicos no repinta la ficha: lo que esté a medias en ella sigue', async () => {
  const s = servidor(); const a = await abrir(s);
  a.movil.red = false; await a.escribir('tecnicos', 'Uno, Mío'); s.parte.tecnicos = ['Uno', 'Oficina']; a.movil.red = true;
  const b = await abrir(s, a.movil); const firmas = con(b.c, 'data-parte-firmas')[0];
  await b.elegir('mia'); await pausa(20);
  assert.equal(con(b.c, 'data-parte-firmas')[0], firmas, '🔴 repintada con el parte de memoria: un «Parar» sin subir se pierde');
  assert.deepEqual([s.parte.tecnicos, b.casilla('tecnicos').value, b.guardado()], [['Uno', 'Mío'], 'Uno, Mío', []]);
});

test('2198r ⑦ una cantidad vacía se guarda como 0 y no queda pendiente', async () => {
  const s = servidor(); const a = await abrir(s);
  await a.linea('unds', 0, '');
  assert.deepEqual([s.parte.lineas[0].unds, a.guardado(), s.patches.length], [0, [], 1]);
  await a.linea('desc', 0, '  Revisión general '); assert.deepEqual([s.parte.lineas[0].descripcion, a.guardado()], ['Revisión general', []]);
  const n = s.patches.length; await abrir(s, a.movil); await pausa(20); await abrir(s, a.movil); await pausa(20);
  assert.equal(s.patches.length, n, '🔴 la vuelve a mandar cada vez que se abre');
  s.parte.lineas[0].unds = 3; const b = await abrir(s, a.movil);
  assert.deepEqual(b.ofrece(), []);
});

test('2198r ⑦ en los campos del parte vacío no es cero', async () => {
  const s = servidor({ kilometros: null }); const a = await abrir(s);
  a.movil.red = false; await a.escribir('kilometros', '0'); a.movil.red = true;
  await abrir(s, a.movil); assert.equal(s.parte.kilometros, 0);
  const b = await abrir(servidor({ kilometros: null })); await b.teclear('kilometros', '0'); assert.equal(b.guardado().length, 1);
});

test('2198r ⑦ un 403, 404 o 408 que no es de YaQu no borra lo pendiente', async () => {
  for (const status of [403, 404, 408]) {
    const s = servidor(); const a = await abrir(s);
    a.movil.red = false; await a.escribir('notas', 'Mía'); await a.linea('unds', 0, '5'); await a.anadir('materiales', '3', 'Codo'); a.movil.red = true;
    s.alLeer = async () => { throw intermediario(status); };
    await a.vuelve(); await pausa(20);
    assert.equal(con(a.c, 'data-parte-error').length, 0, `🔴 ${status}: ha quitado la ficha`);
    await abrir(s, a.movil);
    s.alLeer = null; s.antes = async () => { throw intermediario(status); };
    await abrir(s, a.movil); await pausa(20); s.antes = null;
    const b = await abrir(s, a.movil); await b.vuelve(); await pausa(40);
    assert.deepEqual([s.parte.notas, s.parte.lineas.map((l) => l.unds), b.guardado()], ['Mía', [5, 3], []], `🔴 ${status}`);
  }
  // Cuando quien lo dice es YaQu, sí: ese parte ya no es suyo.
  const s = servidor(); const a = await abrir(s); a.movil.red = false; await a.escribir('notas', 'Mía'); a.movil.red = true;
  s.alLeer = async () => { throw fallo(404, 'not_found'); };
  assert.deepEqual((await abrir(s, a.movil)).guardado(), []);
});

test('2198r ⑦ un reintento que nadie ha pedido no cambia la ficha por un error', async () => {
  for (const e of [fallo(401, 'unauthorized'), fallo(429, 'rate_limited')]) for (const donde of ['al leer', 'al guardar']) {
    const s = servidor(); const a = await abrir(s);
    a.movil.red = false; await a.escribir('obra', 'Calle X'); await a.linea('unds', 0, '5'); await a.anadir('materiales', '3', 'Codo');
    const notas = a.casilla('notas');
    if (donde === 'al leer') s.alLeer = async () => { throw e; }; else s.antes = async () => { s.alLeer = async () => { throw e; }; throw e; };
    await a.vuelve(); await pausa(30);
    assert.deepEqual([con(a.c, 'data-parte-error').length, a.casilla('notas') === notas, a.guardado().length], [0, true, 1], `🔴 ${e.status} ${donde}`);
  }
});

test('2198r ⑦ un «no» en un reintento se dice sin repintar: el cursor se queda donde está', async () => {
  const s = servidor(); const a = await abrir(s);
  a.movil.red = false; await a.escribir('kilometros', '999999999');
  const notas = a.casilla('notas'); conCursorEn(a, notas); notas.value = 'A medias';
  s.antes = async (c) => { if ('kilometros' in c) throw fallo(400, 'kilometros_no_cabe'); };
  await a.vuelve();
  assert.equal(a.casilla('notas'), notas, '🔴 se ha llevado la casilla en la que se escribía');
  assert.deepEqual([notas.value, a.casilla('kilometros').value, a.avisos(), a.guardado()], ['A medias', '12', ['No se ha guardado. Ese número es demasiado grande para Kilómetros'], []]);
  // Con el cursor en la misma casilla, vuelve a lo guardado al salir.
  a.movil.red = false; const km = a.casilla('kilometros'); await a.escribir('kilometros', '888888888'); conCursorEn(a, km);
  await a.vuelve(); assert.equal(km.value, '888888888');
  a.b.ctx.document.activeElement = null; km.disparar('blur'); assert.equal(km.value, '12');
});

test('2198r ⑦ el segundo técnico marcado mientras viaja el primero ya está en el móvil', async () => {
  const s = servidor(); const pedir = s.pedir;
  s.pedir = (m) => { const p = pedir(m); return async (r, op) => (/partes\/7/.test(r) ? p(r, op) : ['Uno', 'Ana', 'Luis'].map((name, i) => ({ id: i + 1, name, role: 'tecnico', status: 'active', active: true }))); };
  const a = await abrir(s);
  con(a.c, 'data-parte-plegable', 'tecnicos')[0].disparar('toggle'); await pausa(20);
  s.antes = () => new Promise(() => {});
  for (const n of ['Ana', 'Luis']) { const x = con(a.c, 'data-parte-tecnico', n)[0]; assert.ok(x, '🔴 SUELO: la lista del equipo no se ha montado'); x.checked = true; x.disparar('change'); await pausa(); }
  s.antes = null; await abrir(s, a.movil); await pausa(20);
  assert.deepEqual(s.parte.tecnicos, ['Uno', 'Ana', 'Luis']);
});

test('2198r ⑦ una copia con forma rara se descarta: ni rompe el parte ni manda campos inventados', async () => {
  const linea = { bloque: 'mano_obra', unds: '1', descripcion: 'z' };
  const raras = [
    { campos: { notas: null } }, { campos: { inventado: { valor: 'q', antes: null } } }, { campos: { notas: { valor: { a: 1 }, antes: 'Notas de antes' } } }, { campos: { notas: { valor: 'q' } } },
    { campos: [] }, { campos: { tipo: { valor: 'otro', antes: 'mantenimiento' } } }, { nuevas: {} }, { nuevas: [null] }, { nuevas: [{ bloque: 'otro', unds: '1', desc: 'x' }] }, { corregidas: { l1: linea } },
    { corregidas: { l1: { ...linea, bloque: 'otro', antes: { unds: 2, descripcion: 'Revisión' } } } }, { sabidas: 7, punto: { a: 1 } }, { corregidas: 'x', campos: 3 },
  ];
  for (const rara of raras) {
    const s = servidor(); const teclas = { yaqu_parte_escrito_7: JSON.stringify({ cuenta: 1, guardadoEn: Date.now(), ...rara }) };
    const deQuien = await abrir(servidor()); await deQuien.teclear('notas', 'x'); // de aquí sale cómo se escribe la cuenta
    teclas.yaqu_parte_escrito_7 = JSON.stringify({ ...JSON.parse(teclas.yaqu_parte_escrito_7), cuenta: JSON.parse(deQuien.movil.teclas.yaqu_parte_escrito_7).cuenta });
    const a = await abrir(s, { teclas }); await pausa(20);
    assert.deepEqual([s.patches, a.ofrece()], [[], []], JSON.stringify(rara));
    await a.escribir('obra', 'Prueba');
    assert.deepEqual([s.patches, a.guardado()], [[{ obra: 'Prueba' }], []], JSON.stringify(rara));
  }
});
