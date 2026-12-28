// tests/scrum2198ak-pantalla.test.mjs — SCRUM-2198ak
//
// El bloque «Cuota» de la ficha de una instalación, en el banco y pulsando. Lo que importa: que se guarde el número que se
// lee, que el total sea el de la factura, y que ni una red que falla ni otra persona se lleven lo escrito.
import test from 'node:test';
import assert from 'node:assert/strict';
import { montar as enElBanco, instalacion, plano, respirar } from './_banco-mantenimientos.mjs';
import { moduloDeDist } from './_envio-doblado.mjs';

const { calcVatBreakdown } = moduloDeDist('../dist/modules/invoicing/domain/vat.service.js');
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: "fmtMoneyEsSinRedondear(l.price, 'EUR', 4)", a: "fmtMoneyEsSinRedondear(l.price, 'EUR')", cae: 'SCRUM-2198ak V1' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: 'window.uiErrorState(hueco, CUOTA.errorCargar,', a: 'ver(null); void (', cae: 'SCRUM-2198ak V1' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: 'if (!ficha.parentId) pintarCuota(zona, id, cuota);', a: 'pintarCuota(zona, id, cuota);', cae: 'SCRUM-2198ak V1' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: "if (/^[1-9]\\d{0,2}(\\.\\d{3})+(,\\d*)?$/.test(t))", a: 'if (false)', cae: 'SCRUM-2198ak V2' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: 'tax: Math.round(Number(iva.value) * 100) / 10000', a: 'tax: Number(iva.value)', cae: 'SCRUM-2198ak V2' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: "cola.replace(/0+$/, '').padEnd(minimo, '0')", a: 'cola.slice(0, minimo)', cae: 'SCRUM-2198ak V3' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: 't.cuota += qty * price * tax;', a: 't.cuota += aCentimos(qty * price * tax);', cae: 'SCRUM-2198ak V3' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: 'if (!cuando.value) return mal(cuando, CUOTA.faltaCuando);', a: '', cae: 'SCRUM-2198ak V4' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: 'if (fila) fila.appendChild(aviso);', a: '', cae: 'SCRUM-2198ak V4' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: 'dudosas.add(huellaDeCuota(cuerpo)); avisarQueNoSeSabe();', a: 'dudosas.add(huellaDeCuota(cuerpo));', cae: 'SCRUM-2198ak V5' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: '{ version = ahora.updatedAt; return mandar(); }', a: '{}', cae: 'SCRUM-2198ak V5' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: 'if (dudosas.size) volverATraer(); else cancelar();', a: 'cancelar();', cae: 'SCRUM-2198ak V5' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: 'if (ahora && dudosas.delete(huellaDeCuota(ahora)))', a: 'if (ahora)', cae: 'SCRUM-2198ak V6' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: '() => { if (puedoIrme()) volverALaLista(id); }', a: '() => volverALaLista(id)', cae: 'SCRUM-2198ak V7' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: "if (e.key === 'Escape' && !anadir.disabled)", a: 'if (false)', cae: 'SCRUM-2198ak V7' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: "err.code === 'fee_has_periods' ? CUOTA.conPeriodos : ", a: '', cae: 'SCRUM-2198ak V8' },
];

const FICHA = { ...instalacion(41, 'Nave norte'), elements: [], plans: [] };
const linea = (concept, qty, price, tax = 0.21) => ({ concept, qty, price, tax });
const CUOTA = { lines: [linea('Cuota de mantenimiento', 1, 220)], intervalMonths: 12, firstPeriodStart: '2027-01-01', billWhen: 'al_empezar', batteryIncluded: true, endsOn: null, updatedAt: '2026-12-28T09:00:00.000Z' };
const no = (status, error, details) => ({ status, cuerpo: { error, details } });

/** `poner(cuerpo)`: lo que contesta el PUT; sin él, guarda y devuelve con otra versión. */
async function abrir(fee, { poner, quitar, ficha = FICHA, leer } = {}) {
  const base = { fee, veces: 0 };
  const p = await enElBanco((cual, consulta, cuerpo) => {
    if (cual === 'GET /instalaciones/41') return ficha;
    if (cual === 'GET /instalaciones') return { total: 0, porPagina: 200, instalaciones: [], opciones: { clientes: [], poblaciones: [], tipos: [] } };
    if (cual === 'GET /revisiones/buscar') return { hoy: '2026-12-27', porPagina: 200, total: 0, revisiones: [], opciones: { estado: [], clientes: [], poblaciones: [], listas: [], tecnicos: [], visita: [] } };
    if (cual === 'GET /instalaciones/41/cuota') return leer ? leer(base) : { fee: base.fee };
    if (cual === 'PUT /instalaciones/41/cuota') {
      const guardar = () => { base.fee = { ...cuerpo, updatedAt: `2026-12-28T10:00:0${++base.veces}.000Z` }; return { fee: base.fee }; };
      return poner ? poner(cuerpo, base, guardar) : guardar();
    }
    if (cual === 'DELETE /instalaciones/41/cuota') return quitar ? quitar(consulta, base) : { fee: (base.fee = null) };
    return undefined;
  });
  p.ctx.history.state = { instalacion: 41 };
  await p.ctx.renderMantenimientosView(p.banco.ctx.document.body);
  await respirar();
  const nodos = () => p.nodos().filter((n) => n.isConnected !== false);
  const bloque = () => nodos().filter((n) => /(^| )cuota( |$)/.test(n.className || '')).pop();
  const campos = (nombre) => nodos().filter((n) => n.name === nombre);
  return {
    ...p, base, bloque, campos,
    dice: () => plano(bloque()).replace(/\u00a0/g, ' '),
    escribe: async (nombre, texto, i = 0) => { const n = campos(nombre)[i]; n.value = texto; n.disparar('input'); n.disparar('change'); p.form().disparar('input'); await respirar(); },
    puestos: () => p.mandado.filter(([cual]) => cual.startsWith('PUT')).map(([, c]) => c),
    error: () => plano(nodos().filter((n) => n.className === 'sitios-cliente__error' && !n.hidden).pop() || { hijos: [], textContent: '' }),
  };
}
const editar = async (p) => { await p.pulsar(p.cual('cambiar-cuota')); return p; };

test('SCRUM-2198ak V1 · se ve la cuota con su total; sin cuota se ofrece ponerla; un fallo no se lee como «no tiene»', async () => {
  const p = await abrir({ ...CUOTA, lines: [linea('Cuota de mantenimiento', 1, 1220.5), linea('Detector', 12, 3.125), linea('Libro', 1, 10, 0.04)], firstPeriodStart: null });
  const t = p.dice();
  for (const trozo of ['1.220,50 €', '12 × 3,125 € · IVA 21 %', '37,50 €', 'Sin IVA 1.268,00 €', 'IVA 21 % 264,18 €', 'IVA 4 % 0,40 €', 'Total cada 12 meses 1.532,58 €', 'Al empezar el periodo', 'Va incluida en la cuota']) assert.ok(t.includes(trozo), `falta «${trozo}» en: ${t}`);
  assert.match(t, /Falta decir desde cuándo/);
  assert.match((await abrir({ ...CUOTA, lines: [linea('Aviso', 100, 0.1234)] })).dice(), /100 × 0,1234 €/, 'se ven los cuatro decimales que se guardan');
  assert.match((await abrir(null)).dice(), /aún no tiene cuota.*Añadir cuota/);
  const caida = await abrir(null, { leer: () => no(500, 'internal_error') });
  assert.match(caida.dice(), /No se ha podido cargar la cuota.*Reintentar/);
  assert.doesNotMatch(caida.dice(), /aún no tiene/);
  assert.match(caida.texto() + plano(caida.ctx.document.body), /Detectores, sirenas/, 'lo demás de la ficha se ve igual');
  const detector = await abrir(null, { ficha: { ...FICHA, parentId: 3 } });
  assert.equal(detector.bloque(), undefined, 'un detector no lleva cuota');
});

test('SCRUM-2198ak V2 · lo escrito a la española se guarda como número, con el IVA en fracción', async () => {
  const p = await editar(await abrir(null));
  await p.escribe('concepto', ' Cuota anual ');
  for (const [texto, vale] of [
    ['1.220,5', 1220.5],
    ['1.220', 1220],
    ['220.50', 220.5],
    ['0,1234', 0.1234],
    ['1220', 1220],
    ['1 220,50 €', 1220.5],
    [',5', 0.5],
  ]) {
    await p.escribe('precio', texto);
    await p.escribe('cada', '12'); await p.escribe('cuando', 'tras_revision'); await p.escribe('desde', '2027-01-01'); await p.escribe('bateria', 'no');
    await p.enviar();
    const c = p.puestos().at(-1);
    assert.equal(c.lines[0].price, vale, texto);
    assert.deepEqual({ ...c, lines: null, updatedAt: null }, { lines: null, intervalMonths: 12, firstPeriodStart: '2027-01-01', billWhen: 'tras_revision', batteryIncluded: false, endsOn: null, updatedAt: null });
    assert.deepEqual([c.lines[0].concept, c.lines[0].qty, c.lines[0].tax], ['Cuota anual', 1, 0.21]);
    await editar(p);
  }
  const antes = p.puestos().length;
  for (const malo of ['doce', '1,2,3', '1.22.3', '-5', '', '1,23456']) { await p.escribe('precio', malo); await p.enviar(); assert.match(p.error(), /Escribe el precio/, malo); }
  assert.equal(p.puestos().length, antes);
});

test('SCRUM-2198ak V3 · al editar se ven todos los decimales, y el total es el que hará la factura', async () => {
  const p = await editar(await abrir({ ...CUOTA, lines: [linea('A', 1.5, 1234.5678)] }));
  assert.deepEqual([p.campos('cantidad')[0].value, p.campos('precio')[0].value], ['1,5', '1.234,5678']);
  await p.enviar();
  assert.deepEqual(p.puestos()[0].lines, [linea('A', 1.5, 1234.5678)], 'abrir y guardar no cambia el precio');

  let semilla = 7;
  const azar = (n) => { semilla = (semilla * 48271) % 2147483647; return semilla % n; };
  for (let i = 0; i < 25; i++) {
    const lines = Array.from({ length: 1 + azar(6) }, (_, k) => linea(`C${k}`, (1 + azar(500)) / 100, azar(9999999) / 10000, [0.21, 0.1, 0.04, 0][azar(4)]));
    const { base, cuota } = calcVatBreakdown(lines);
    const v = await abrir({ ...CUOTA, lines });
    const euros = (n) => v.ctx.fmtMoneyEs(n).replace(/\u00a0/g, ' ');
    assert.ok(v.dice().includes(`Sin IVA ${euros(base)}`) && v.dice().includes(`Total cada 12 meses ${euros(base + cuota)}`), JSON.stringify(lines));
  }
});

test('SCRUM-2198ak V4 · lo que falta se dice en su sitio y no se manda; añadir y quitar conceptos', async () => {
  const p = await editar(await abrir(null));
  await p.escribe('concepto', 'Uno'); await p.escribe('precio', '10');
  assert.equal(p.campos('cada')[0].value, '12', 'lo normal, una al año, ya viene puesto');
  await p.escribe('cada', ''); await p.enviar(); assert.match(p.error(), /Elige cada cuánto/); assert.equal(p.foco.nodo.name, 'cada');
  await p.escribe('cada', '1'); await p.enviar(); assert.match(p.error(), /Elige cuándo se factura/);
  await p.escribe('cuando', 'al_acabar'); await p.escribe('desde', '2027-02-01'); await p.escribe('hasta', '2027-01-31');
  await p.enviar(); assert.match(p.error(), /no puede ser anterior/);
  await p.escribe('hasta', '');
  assert.doesNotMatch(p.dice(), /una semana antes/);
  await p.escribe('cuando', 'al_empezar'); assert.match(p.dice(), /una semana antes/);
  await p.pulsar(p.cual('anadir-concepto'));
  await p.enviar();
  assert.match(p.error(), /Escribe el concepto/);
  assert.equal(p.foco.nodo, p.campos('concepto')[1]);
  const filas = p.nodos().filter((n) => n.className === 'cuota-fila');
  assert.ok(plano(filas[1]).includes('Escribe el concepto'), 'el aviso va en la fila que falla');
  await p.escribe('concepto', 'Dos', 1); await p.escribe('cantidad', '0', 1); await p.enviar(); assert.match(p.error(), /mayor que cero/);
  await p.escribe('concepto', 'Mucho', 1); await p.escribe('cantidad', '9999', 1); await p.escribe('precio', '99999', 1); await p.enviar(); assert.match(p.error(), /demasiado alto/);
  assert.equal(p.puestos().length, 0);
  await p.pulsar(p.los('quitar-concepto')[0]);
  assert.equal(p.foco.nodo.value, 'Mucho');
  assert.equal(p.los('quitar-concepto')[0].hidden, true, 'el último no se puede quitar');
  await p.escribe('cantidad', '2'); await p.escribe('precio', '5');
  await p.enviar();
  assert.deepEqual(p.puestos()[0].lines, [linea('Mucho', 2, 5)]);
  assert.deepEqual(p.avisos, ['Guardado.']);
  assert.equal(p.foco.nodo.dataset.mant, 'cambiar-cuota');
});

test('SCRUM-2198ak V5 · si no llega la respuesta se dice que no se sabe, no se pierde nada y no se toma por otra persona', async () => {
  let corta = true;
  const poner = (c, base, guardar) => {
    if ((base.fee ? base.fee.updatedAt : null) !== c.updatedAt) return no(409, 'version_conflict', { fee: base.fee });
    guardar();
    if (corta) throw new TypeError('Failed to fetch'); // se ha guardado, y la respuesta no llega
    return { fee: base.fee };
  };
  const p = await editar(await abrir(CUOTA, { poner }));
  await p.escribe('precio', '300'); await p.enviar();
  assert.match(p.avisos.join(), /No hemos podido confirmar/);
  assert.equal(p.campos('precio')[0].value, '300,00');
  corta = false;
  await p.escribe('precio', '310'); await p.enviar();
  assert.deepEqual([p.base.fee.lines[0].price, p.avisos.at(-1)], [310, 'Guardado.']);

  // Y si se cancela con la duda, se vuelve a mirar lo que quedó guardado.
  corta = true;
  await editar(p); await p.escribe('precio', '400'); await p.enviar();
  await p.pulsar(p.cual('cancelar'));
  assert.match(p.dice(), /400,00 €/);
});

test('SCRUM-2198ak V6 · si la ha cambiado otra persona no se pisa, y lo mío sigue delante hasta que decida', async () => {
  const suya = { ...CUOTA, intervalMonths: 1, updatedAt: '2026-12-28T11:00:00.000Z' };
  const p = await editar(await abrir(CUOTA, { poner: (_c, base, guardar) => { if (base.fee === suya) return guardar(); base.fee = suya; return no(409, 'version_conflict', { fee: suya }); } }));
  await p.escribe('precio', '300'); await p.enviar();
  assert.equal(p.puestos().length, 1, 'no se reintenta encima de lo suyo');
  assert.match(p.dice(), /Alguien ha cambiado esta cuota/);
  assert.equal(p.campos('precio')[0].value, '300,00');
  await p.pulsar(p.cual('cargar-la-de-ahora'));
  assert.match(p.dice(), /Total cada mes 266,20 €/);
});

test('SCRUM-2198ak V7 · Escape cancela, y salir con cambios pregunta', async () => {
  const p = await editar(await abrir(CUOTA));
  const preguntas = []; let digo = false;
  p.ctx.confirm = (t) => { preguntas.push(t); return digo; };
  await p.tecla(p.form(), 'Escape');
  assert.deepEqual([preguntas, p.cual('guardar')], [[], undefined], 'sin cambios no se pregunta');
  await editar(p);
  await p.escribe('precio', '300');
  await p.tecla(p.form(), 'Escape');
  await p.pulsar(p.cual('volver'));
  assert.deepEqual(preguntas, Array(2).fill('¿Salir sin guardar los cambios de la cuota?'));
  assert.equal(p.campos('precio')[0].value, '300,00');
  digo = true;
  await p.tecla(p.form(), 'Escape');
  assert.match(p.dice(), /220,00 €/);
  assert.equal(p.foco.nodo.dataset.mant, 'cambiar-cuota');
});

test('SCRUM-2198ak V8 · quitarla: se pregunta, va con su versión, y si no se puede se dice por qué', async () => {
  let respuesta = no(409, 'fee_has_periods');
  const consultas = [];
  const p = await abrir(CUOTA, { quitar: (consulta, base) => { consultas.push(consulta); if (!respuesta) base.fee = null; return respuesta || { fee: null }; } });
  p.ctx.confirm = () => false;
  await p.pulsar(p.cual('quitar-cuota'));
  assert.deepEqual(consultas, []);
  p.ctx.confirm = () => true;
  await p.pulsar(p.cual('quitar-cuota'));
  assert.deepEqual(consultas, [`?updatedAt=${encodeURIComponent(CUOTA.updatedAt)}`]);
  assert.match(p.avisos.at(-1), /ya tiene periodos facturados/);
  respuesta = null;
  await p.pulsar(p.cual('quitar-cuota'));
  assert.match(p.dice(), /aún no tiene cuota/);
  assert.equal(p.avisos.at(-1), 'Cuota quitada.');
});
