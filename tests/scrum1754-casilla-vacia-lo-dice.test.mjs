// SCRUM-1754 · DESDE LA CASILLA VACÍA, LO QUE NO ES UN NÚMERO TAMBIÉN SE DICE.
//
// Medido en Chromium: con «Desplazamientos» VACÍA, teclear «1e» o «-» y salir NO dispara `change` (para el
// navegador el valor no ha cambiado: «» → «»). La casilla se quedaba enseñando «1e», sin guardar y sin
// aviso. SCRUM-1492 sólo cubría la casilla con un dato guardado, donde `change` sí salta.
//
// El banco no modela `validity` ni decide qué eventos saltan: se pone aquí lo que entrega el navegador,
// que para este caso es SÓLO `blur`, con `value` vacío y `badInput`.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Las mutaciones que tumban este test (contrato de `scripts/meta-guard-mutaciones.mjs`). */
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'public/dashboard/js/parteDetailView.js',
    de: "        if (casilla.getAttribute('type') === 'number') casilla.addEventListener('blur', function () {\n",
    a: "        if (false) casilla.addEventListener('blur', function () {\n",
    cae: 'casilla vacía, «1e» y salir: se dice, y no se manda nada',
  },
  {
    fichero: 'public/dashboard/js/parteDetailView.js',
    de: "          if (casilla.validity && casilla.validity.badInput) alCambiar();\n",
    a: '          alCambiar();\n',
    cae: 'salir de una casilla con un valor bueno no guarda por su cuenta',
  },
];

const AVISO = 'No se ha guardado. Desplazamientos es un número entero, como 1 o 2 — no el tiempo de viaje';
const attr = (n, a) => (n.getAttribute ? n.getAttribute(a) : null);
const avisos = (c) => todos(c).filter((x) => attr(x, 'data-parte-campo-no-guardado') != null);

async function montar(datos) {
  const parte = {
    id: 7, numero: 'PT-2026-007', clienteNombre: 'Comunidad Los Olivos', fecha: '2026-09-02T08:00:00.000Z',
    entrada: '08:00', salida: '11:30', desplazamientos: null, kilometros: null, tecnicos: [], tipo: 'mantenimiento',
    lineas: [], estado: 'borrador',
    puedeEditarContenido: { ok: true, motivo: null }, puedeEditarPrecios: { ok: true, motivo: null }, ...datos,
  };
  const cuerpos = [];
  const b = cargarDashboard(RAIZ);
  const c = b.mk('div');
  b.ctx.document.body.appendChild(c);
  const crear = b.ctx.document.createElement;
  b.ctx.document.createElement = function (etiqueta) {
    const n = crear.call(this, etiqueta);
    n.scrollIntoView = () => {};
    return n;
  };
  const ok = await b.ctx.renderParteDetailView(c, 7, {
    apiRequest: async (_ruta, opts = {}) => {
      if (opts.method === 'PATCH') { const x = JSON.parse(opts.body); cuerpos.push(x); Object.assign(parte, x); }
      return { ...parte };
    },
  });
  assert.notEqual(ok, false, 'SUELO: la vista del parte no se ha montado');
  const campo = (nombre) => {
    const n = todos(c).find((x) => attr(x, 'data-parte-campo') === nombre);
    assert.ok(n, `SUELO: no está la casilla «${nombre}»`);
    return n;
  };
  const salir = async (n, eventos, { value, badInput }) => {
    n.value = value;
    n.validity = { badInput };
    for (const e of eventos) {
      n.disparar(e);
      // Escribir `value` en la casilla la deja sin entrada mala, también de «» a «» (medido en Chromium).
      if (avisos(c).length) n.validity = { badInput: false };
    }
    await new Promise((r) => setTimeout(r, 5));
  };
  return { c, cuerpos, campo, salir };
}

test('SCRUM-1754 · 🔴 casilla vacía, «1e» y salir: se dice, y no se manda nada', async () => {
  const { c, cuerpos, campo, salir } = await montar();
  await salir(campo('desplazamientos'), ['blur'], { value: '', badInput: true });
  assert.deepEqual(avisos(c).map((a) => a.textContent), [AVISO], '🔴 la casilla enseña «1e» y la ficha no dice nada');
  assert.deepEqual(cuerpos, [], '🔴 se ha mandado un guardado');
  assert.equal(campo('desplazamientos').value, '');
});

test('SCRUM-1754 · CONTROL: con un dato guardado, un solo aviso y el dato sigue', async () => {
  const { c, cuerpos, campo, salir } = await montar({ desplazamientos: 2 });
  await salir(campo('desplazamientos'), ['change', 'blur'], { value: '', badInput: true });
  assert.deepEqual(avisos(c).map((a) => a.textContent), [AVISO]);
  assert.deepEqual(cuerpos, []);
  assert.equal(campo('desplazamientos').value, '2');
});

test('SCRUM-1754 · 🔴 salir de una casilla con un valor bueno no guarda por su cuenta', async () => {
  const { c, cuerpos, campo, salir } = await montar();
  await salir(campo('desplazamientos'), ['blur'], { value: '3', badInput: false });
  assert.deepEqual(cuerpos, [], '🔴 guarda el `blur`, que es trabajo del `change`: dos peticiones por campo');
  assert.deepEqual(avisos(c), []);
});

test('SCRUM-1754 · una HORA a medias no saca un aviso de número: no tiene texto firmado', async () => {
  const { c, cuerpos, campo, salir } = await montar({ entrada: null, salida: null });
  assert.equal(attr(campo('entrada'), 'type'), 'time', 'SUELO: la entrada ya no es una casilla de hora');
  await salir(campo('entrada'), ['blur'], { value: '', badInput: true });
  assert.deepEqual(avisos(c), []);
  assert.deepEqual(cuerpos, []);
});