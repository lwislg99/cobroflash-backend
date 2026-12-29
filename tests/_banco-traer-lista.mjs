// tests/_banco-traer-lista.mjs — «Mantenimientos» → «Listas de revisión» para las pruebas de traer una lista (SCRUM-2198ax y 2198ay).
// Era de `scrum2198ax-traer-tu-lista.test.mjs`, sacado aquí para usarlo también con los PDF.
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pedirCrudo } from './_banco-cuotas-del-excel.mjs';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { vigilarRed } from './_red-en-calma.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const visibles = (n, out = []) => { if (n.hidden) return out; out.push(n); for (const h of n.hijos) visibles(h, out); return out; };
export const plano = (n) => visibles(n).map((x) => x._texto || '').join(' ').replace(/\s+/g, ' ').trim();
const responder = (status, cuerpo) => ({ ok: status < 400, status, headers: { get: () => 'application/json' }, json: async () => structuredClone(cuerpo), blob: async () => ({}), text: async () => JSON.stringify(cuerpo) });

/** «Listas de revisión», abierta. Leer va a la ruta de verdad; las listas guardadas y lo que se guarda, aquí. */
export async function montar() {
  const vuelo = vigilarRed();
  const p = { red: null, si: true, preguntas: [], leidas: [], guardadas: [], avisos: [], foco: null };
  const fetch = async (url, o = {}) => {
    const { pathname } = new URL(String(url), 'http://banco');
    const ruta = `${String(o.method || 'GET').toUpperCase()} ${pathname.replace('/admin/maintenance', '')}`;
    if (ruta === 'GET /listas') return responder(200, { deSerie: [], listas: p.guardadas.map((l, i) => ({ id: i + 1, version: 1, standardRef: null, usedBy: { installations: 0, paused: 0 }, ...l })) });
    if (ruta === 'GET /revisiones/buscar') return responder(200, { hoy: '2026-12-29', total: 0, porPagina: 50, opciones: {}, revisiones: [] });
    if (ruta === 'POST /listas/propias') { p.guardadas.push(JSON.parse(o.body)); return responder(201, { id: p.guardadas.length }); }
    if (ruta !== 'POST /listas/leer') return responder(200, []);
    const cuerpo = JSON.parse(o.body);
    p.leidas.push(cuerpo);
    if (p.red === 'cortada') throw new TypeError('Failed to fetch');
    if (p.red === 'lenta') await new Promise((ok) => { p.contestar = ok; });
    if (typeof p.red === 'number') return responder(p.red, p.codigo ? { error: p.codigo } : {});
    if (p.leida) return responder(200, p.leida);
    const r = await pedirCrudo('POST', pathname, o.body);
    return responder(r.status, r.cuerpo);
  };
  const b = cargarDashboard(RAIZ, { red: { fetch: vuelo.vigilar(fetch), navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } } } });
  const { ctx } = b;
  ctx.appUserRole = 'admin';
  ctx.appZonaDelNegocio = 'Europe/Madrid';
  ctx.showToast = (t) => p.avisos.push(t);
  ctx.window.confirm = (t) => { p.preguntas.push(t); return p.si; };
  ctx.FileReader = class { readAsArrayBuffer(f) { this.result = f.bytes; this.onload(); } };
  const crear = ctx.document.createElement.bind(ctx.document);
  let v = { contenedor: null };
  ctx.document.createElement = (etiqueta) => { // lo del navegador que el banco no trae y esta pantalla usa
    const n = crear(etiqueta);
    const sube = (x, tope) => { while (x && x !== tope) x = x._padre; return Boolean(x); };
    n.select ??= () => {};
    n.after = (...x) => n._colocarAdyacente('afterend', x, 'after');
    n.focus = () => { p.foco = n; };
    n.contains ??= (otro) => sube(otro, n);
    if (!('isConnected' in n)) Object.defineProperty(n, 'isConnected', { get: () => sube(n, v.contenedor) || sube(n, ctx.document.body) });
    if (!('nextElementSibling' in n)) Object.defineProperty(n, 'nextElementSibling', { get: () => n.nextSibling });
    return n;
  };
  const deId = ctx.document.getElementById.bind(ctx.document);
  ctx.document.getElementById = (id) => (v.contenedor && todos(v.contenedor).find((n) => n.id === id)) || deId(id);
  const pila = [null];
  ctx.window.history = { pushState: (s) => { pila.push(s); }, replaceState: (s) => { pila[pila.length - 1] = s; }, get state() { return pila.at(-1); } };
  ctx.window.location.hash = '#mantenimientos?pestana=listas';
  v = await pintarVista(b, 'renderMantenimientosView');
  assert.equal(v.error, null, `🔴 la pantalla revienta: ${v.error && (v.error.stack || v.error)}`);
  await vuelo.enCalma();
  const respirar = async () => { for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r)); };
  const nodos = () => visibles(v.contenedor);
  const los = (accion) => nodos().filter((n) => n.dataset && n.dataset.mant === accion);
  const campo = (nombre) => nodos().find((n) => n.name === nombre || n.id === nombre);
  const dentroDe = (n, clase) => { while (n && !(n.className || '').split(' ').includes(clase)) n = n._padre; return n; };
  Object.assign(p, {
    ctx, nodos, los, campo, respirar, pila,
    cual: (accion) => los(accion)[0],
    texto: () => plano(v.contenedor),
    todo: () => todos(v.contenedor),
    async pulsar(n) {
      if (typeof n === 'string') { const cual = los(n)[0]; assert.ok(cual, `🔴 no está «${n}»`); n = cual; }
      assert.ok(n && !n.disabled, '🔴 no se puede pulsar');
      n.click();
      if (p.red === 'lenta') await respirar(); else await vuelo.enCalma();
    },
    async subir(bytes, name = 'lista.xlsx', mas = {}) {
      const entrada = todos(v.contenedor).find((n) => n.tagName === 'INPUT' && n.type === 'file');
      entrada.files = [{ name, bytes, size: bytes.length, type: '', ...mas }];
      entrada.disparar('change');
      if (p.red === 'lenta') await respirar(); else await vuelo.enCalma();
    },
    async pegar(...lineas) {
      if (!campo('lista-pegada')) await p.pulsar('traer-lista');
      campo('lista-pegada').value = lineas.join('\n');
      await p.pulsar('leer-texto');
    },
    escribir(n, texto) { n.value = texto; n.disparar('input'); campo('name')._padre._padre.disparar('input'); },
    /** Las filas de un apartado del repaso: `[texto, lo que dice]`, abierto o no. */
    filas: (clave) => {
      const caja = clave === 'arreglar' ? nodos().find((n) => n.className === 'lista-repaso__arreglar') : nodos().find((n) => n.dataset && n.dataset.repaso === clave);
      return caja ? visibles(caja).filter((n) => n.className === 'lista-repaso__fila').map((f) => { const que = f.hijos[0].hijos.map(plano); return que; }) : [];
    },
    fila: (texto) => dentroDe(nodos().find((n) => n.className === 'lista-repaso__texto' && plano(n) === texto), 'lista-repaso__fila').hijos[1],
    bloques: () => nodos().filter((n) => n.dataset && n.dataset.bloque).map((x) => [x.nombre.value, x.filas.hijos.map((f) => f.texto.value)]),
    puntoDe: (texto) => nodos().find((n) => n.tagName === 'TEXTAREA' && n.value === texto),
    abierto: (n) => dentroDe(n, 'lista-bloque').plegable.open === true,
    async guardar(nombre = 'La mía', meses = '12') {
      campo('name').value = nombre;
      campo('intervalMonths').value = meses;
      nodos().find((n) => n.tagName === 'FORM').disparar('submit');
      await vuelo.enCalma();
    },
    async atras() { pila.pop(); for (const fn of (ctx._oyentes.popstate || []).slice()) fn({ state: pila.at(-1) }); await vuelo.enCalma(); },
    async soltar() { p.red = null; p.contestar(); await vuelo.enCalma(); },
  });
  return p;
}
