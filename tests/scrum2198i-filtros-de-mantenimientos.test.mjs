// SCRUM-2198i · LOS FILTROS DE MANTENIMIENTOS: se escribe, se elige o se ponen fechas, y la lista se pide así.
//
// La pantalla de verdad en el banco, tecleando y pulsando. Lo que importa: qué se le pide al servidor con cada gesto, que
// los filtros sobreviven a recargar, y que se ve lo que hay puesto aunque esté escondido.
import test from 'node:test';
import assert from 'node:assert/strict';
import { montar as enElBanco, agenda, fila, plan, plano, HOY } from './_banco-mantenimientos.mjs';

const FILAS = [fila(plan(11, 41, '2026-12-20'), 'Nave norte'), fila(plan(12, 42, '2027-05-01'), 'Oficina')];
const montar = (opciones, alPedir = () => agenda(FILAS)) => enElBanco((cual, consulta) => (cual === 'GET /revisiones/buscar' ? alPedir(decodeURIComponent(consulta)) : undefined), opciones);

test('SCRUM-2198i · 🔴 al escribir se filtra solo, con una petición al parar, y al salir queda «Contiene get»', async () => {
  const p = await montar();
  const campo = p.filtro('poblaciones');
  await p.pulsar(campo);
  assert.deepEqual(p.opciones(), ['Sin población 1', 'Getafe 3', 'Leganés 2']);
  const antes = p.pedidas.length;
  await p.escribir(campo, 'g');
  await p.escribir(campo, 'GÉT');
  assert.deepEqual(p.opciones(), ['Getafe 3'], '🔴 las tildes o las mayúsculas esconden una población');
  assert.equal(p.pedidas.length, antes, '🔴 pide la lista con cada tecla');
  await p.pasarEspera();
  assert.equal(p.pedidas.length, antes + 1);
  assert.equal(p.ultima(), '/revisiones/buscar?poblacionTexto=GÉT&pagina=1');
  await p.tecla(campo, 'Escape');
  assert.equal(campo.value, 'Contiene GÉT');
  assert.equal(decodeURIComponent(p.hash()), '#mantenimientos?poblacionTexto=GÉT');
  await p.pulsar(p.quitarDe('poblaciones'));
  assert.deepEqual([campo.value, p.ultima(), p.hash()], ['', '/revisiones/buscar?pagina=1', '#mantenimientos'], '🔴 la × no lo quita');
});

test('SCRUM-2198i · 🔴 lo que no coincide con nada se dice', async () => {
  const p = await montar();
  await p.pulsar(p.filtro('clientes'));
  await p.escribir(p.filtro('clientes'), 'zzz');
  assert.deepEqual(p.opciones(), []);
  assert.match(p.texto(), /Nada con ese nombre/);
});

test('SCRUM-2198i · 🔴 marcar una opción sustituye a lo escrito, caben varias y se vuelven a quitar', async () => {
  const p = await montar();
  const campo = p.filtro('poblaciones');
  await p.pulsar(campo);
  await p.escribir(campo, 'get');
  await p.pasarEspera();
  await p.pulsar(p.opcion('Getafe'));
  assert.equal(p.ultima(), '/revisiones/buscar?poblaciones=Getafe&pagina=1', '🔴 se piden las dos cosas');
  await p.escribir(campo, 'leg');
  assert.equal(await p.pasarEspera(), 0, '🔴 buscar otra que añadir borra lo marcado');
  await p.tecla(campo, 'ArrowDown');
  await p.tecla(campo, 'Enter');
  assert.equal(p.ultima(), '/revisiones/buscar?poblaciones=Getafe,Leganés&pagina=1', '🔴 con el teclado no se marca');
  await p.tecla(campo, 'Escape');
  assert.equal(campo.value, 'Getafe y 1 más');
  await p.pulsar(campo);
  assert.deepEqual(p.opciones().slice(0, 2), ['Getafe 3', 'Leganés 2'], '🔴 lo puesto no sale primero');
  await p.pulsar(p.opcion('Getafe'));
  assert.equal(p.ultima(), '/revisiones/buscar?poblaciones=Leganés&pagina=1');
});

test('SCRUM-2198i · 🔴 «Sin población» y «El propietario» viajan como los llama el servidor', async () => {
  const p = await montar();
  await p.pulsar(p.filtro('poblaciones'));
  await p.pulsar(p.opcion('Sin población'));
  assert.equal(p.ultima(), '/revisiones/buscar?poblaciones=&pagina=1');
  const recargada = await montar({ hash: p.hash() });
  assert.equal(recargada.ultima(), '/revisiones/buscar?poblaciones=&pagina=1', '🔴 al recargar se pierde');
  await p.pulsar(p.quitarDe('poblaciones'));
  await p.pulsar(p.filtro('tecnicos'));
  await p.pulsar(p.opcion('El propietario'));
  assert.equal(p.ultima(), '/revisiones/buscar?tecnicos=0&pagina=1');
});

test('SCRUM-2198i · 🔴 con y sin visita a la vez son todas: el servidor solo admite una', async () => {
  const p = await montar();
  await p.pulsar(p.filtro('visita'));
  await p.pulsar(p.opcion('Sin visita'));
  assert.equal(p.ultima(), '/revisiones/buscar?visita=sin&pagina=1');
  await p.pulsar(p.opcion('Con visita'));
  assert.equal(p.ultima(), '/revisiones/buscar?pagina=1');
});

test('SCRUM-2198i · 🔴 las fechas: una sola, las dos, al revés no se piden, y a medio escribir tampoco', async () => {
  const p = await montar();
  await p.pulsar(p.filtro('fechas'));
  const dia = (k) => p.nodos().find((n) => n.dataset && n.dataset.fecha === k);
  const poner = async (k, v) => { dia(k).value = v; dia(k).disparar('change'); await p.pasarEspera(); };
  await poner('hasta', '2026-12-31');
  assert.equal(p.ultima(), '/revisiones/buscar?hasta=2026-12-31&pagina=1');
  await poner('desde', '2026-12-10');
  assert.equal(p.ultima(), '/revisiones/buscar?desde=2026-12-10&hasta=2026-12-31&pagina=1');
  const antes = p.pedidas.length;
  await poner('desde', '2027-01-10');
  assert.match(p.texto(), /«Hasta» no puede ser antes que «Desde»\./, '🔴 no se explica');
  await poner('desde', '0002-01-01');
  assert.equal(p.pedidas.length, antes, '🔴 se pide un tramo imposible');
  await p.pulsar(p.filtro('fechas'));
  assert.match(p.filtro('fechas').textContent, /^Del 10\/12(\/26)? al 31\/12(\/26)?$/); // el año sale cuando queda lejos de hoy
});

test('SCRUM-2198i · 🔴 los atajos: fin de mes no deja fuera lo ya vencido, y los meses cortos no se desbordan', async () => {
  const p = await montar();
  const tramos = (hoy) => {
    const fechas = { desde: '', hasta: '' };
    const f = p.ctx.filtroDeFechas({ clave: 'x', rotulo: 'Vence', fechas, hoy, alCambiar() {}, rotuloDeVer: () => '' });
    f.campo.click();
    return [0, 1, 2].map((i) => {
      const botones = [];
      const recorrer = (n) => { if (n.className === 'filtro__atajo') botones.push(n); n.hijos.forEach(recorrer); };
      recorrer(f.nodo);
      botones[i].click();
      return `${fechas.desde}…${fechas.hasta}`;
    });
  };
  assert.deepEqual(tramos('2026-12-27'), ['…2026-12-31', '2027-01-01…2027-01-31', '2026-12-27…2027-03-27']);
  assert.deepEqual(tramos('2026-11-30'), ['…2026-11-30', '2026-12-01…2026-12-31', '2026-11-30…2027-02-28']);
});

test('SCRUM-2198i · 🔴 las cifras de arriba son el filtro «Estado»: ponen el suyo, y pulsarlas otra vez lo quita', async () => {
  const p = await montar();
  const cifra = (k) => p.nodos().find((n) => n.dataset && n.dataset.estado === k);
  assert.deepEqual(p.los('estado').map(plano), ['2 vencidas', '1 a punto', '3 más adelante']);
  await p.pulsar(cifra('a_punto'));
  assert.equal(p.ultima(), '/revisiones/buscar?estado=a_punto&pagina=1');
  assert.match(p.filtro('estado').textContent, /^A punto/);
  assert.deepEqual(p.los('estado').map((n) => n.getAttribute('aria-pressed')), ['false', 'true', 'false']);
  assert.equal(p.foco.nodo, cifra('a_punto'), '🔴 el foco se pierde al repintar');
  await p.pulsar(cifra('vencida'));
  assert.equal(p.ultima(), '/revisiones/buscar?estado=vencida&pagina=1', '🔴 suma en vez de cambiar');
  await p.pulsar(cifra('vencida'));
  assert.equal(p.ultima(), '/revisiones/buscar?pagina=1', '🔴 no se puede quitar desde donde se puso');
});

test('SCRUM-2198i · 🔴 sin resultados se ve qué hay puesto y se quita de uno en uno', async () => {
  const p = await montar({ hash: '#mantenimientos?poblaciones=Getafe&hasta=2026-12-31&q=zzz' }, (c) => agenda(/q=/.test(c) ? [] : FILAS));
  const puestos = () => p.los('quitar-uno').map((n) => n.getAttribute('aria-label'));
  assert.equal(puestos().length, 3);
  assert.match(puestos().join('|'), /Buscar: zzz.*Vence: Hasta.*Población: Getafe/);
  assert.doesNotMatch(p.texto(), /Aún no hay revisiones apuntadas/, '🔴 se confunde «con estos filtros no hay» con «no hay nada»');
  await p.pulsar(p.los('quitar-uno')[0]);
  assert.equal(p.ultima(), '/revisiones/buscar?poblaciones=Getafe&hasta=2026-12-31&pagina=1', '🔴 quita más de uno');
  assert.match(p.texto(), /Nave norte/);
  await p.pulsar(p.cual('quitar-filtros'));
  assert.deepEqual([p.ultima(), p.hash()], ['/revisiones/buscar?pagina=1', '#mantenimientos']);
});

test('SCRUM-2198i · 🔴 al recargar vuelven los filtros de la dirección, y lo que no vale no se manda', async () => {
  const p = await montar({ hash: '#mantenimientos?estado=vencida&clientes=5&listaTexto=anual&desde=ayer&orden=poblacion&loquesea=1' });
  assert.deepEqual(p.pedidas.map(decodeURIComponent), ['GET /admin/maintenance/revisiones/buscar?estado=vencida&clientes=5&listaTexto=anual&orden=poblacion&pagina=1']);
  assert.equal(p.filtro('clientes').value, 'Los Olivos', '🔴 se queda el número en vez del nombre');
  assert.equal(p.filtro('listas').value, 'Contiene anual');
  assert.match(p.cual('mas-filtros').textContent, /1/, '🔴 hay un filtro escondido y puesto, y no se dice');
});

test('SCRUM-2198i · 🔴 si contesta tarde una búsqueda vieja, no pisa a la nueva', async () => {
  const p = await montar();
  const original = p.ctx.apiRequest;
  let soltar;
  p.ctx.apiRequest = (u) => (/q=vieja/.test(u) ? new Promise((r) => { soltar = () => r(agenda([fila(plan(9, 9, HOY), 'LA VIEJA')])); }) : original(u));
  const q = p.nodos().find((n) => n.id === 'mant-buscar');
  await p.escribir(q, 'vieja');
  await p.pasarEspera();
  await p.escribir(q, 'nueva');
  await p.pasarEspera();
  soltar();
  await new Promise((r) => setImmediate(r));
  assert.match(p.texto(), /Nave norte/);
  assert.doesNotMatch(p.texto(), /LA VIEJA/);
});

test('SCRUM-2198i · 🔴 en el móvil, elegir abre una hoja que dice cuántas se verán y se cierra devolviendo el foco', async () => {
  const p = await montar({ ancho: 390 });
  const campo = p.filtro('estado');
  await p.pulsar(campo);
  const hoja = () => p.nodos().find((n) => n.tagName === 'DIALOG');
  assert.ok(hoja() && hoja().open, '🔴 no sale la hoja');
  await p.pulsar(p.opcion('Vencida'));
  assert.equal(p.ultima(), '/revisiones/buscar?estado=vencida&pagina=1');
  const ver = p.nodos().find((n) => /filtro__ver/.test(n.className || ''));
  assert.match(ver.textContent, /2/);
  await p.pulsar(ver);
  assert.equal(hoja(), undefined);
  assert.equal(p.foco.nodo, campo);
  await p.pulsar(p.filtro('poblaciones'));
  assert.equal(hoja(), undefined, '🔴 en los de escribir la hoja taparía la lista que se está filtrando');
});

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/filtroDesplegable.js', de: '.includes(q); });', a: '.startsWith(q + q); });', cae: 'SCRUM-2198i · 🔴 al escribir se filtra solo, con una petición al parar, y al salir queda «Contiene get»' },
  { fichero: 'public/dashboard/js/filtroDesplegable.js', de: 'if (ya) aplicar(); else espera', a: 'if (ya || true) aplicar(); else espera', cae: 'SCRUM-2198i · 🔴 al escribir se filtra solo, con una petición al parar, y al salir queda «Contiene get»' },
  { fichero: 'public/dashboard/js/filtroDesplegable.js', de: 'lista.nada.hidden = aLaVista().length > 0;', a: '', cae: 'SCRUM-2198i · 🔴 lo que no coincide con nada se dice' },
  { fichero: 'public/dashboard/js/filtroDesplegable.js', de: "if (seEscribe) { escrito.texto = ''; campo.select(); }", a: '', cae: 'SCRUM-2198i · 🔴 marcar una opción sustituye a lo escrito, caben varias y se vuelven a quitar' },
  { fichero: 'public/dashboard/js/filtroDesplegable.js', de: 'if (elegidos.size) return;', a: 'if (elegidos.size) elegidos.clear();', cae: 'SCRUM-2198i · 🔴 marcar una opción sustituye a lo escrito, caben varias y se vuelven a quitar' },
  { fichero: 'public/dashboard/js/filtroDesplegable.js', de: "if ([desde.value, hasta.value].some((v) => v && v < '2000')) return;", a: '', cae: 'SCRUM-2198i · 🔴 las fechas: una sola, las dos, al revés no se piden, y a medio escribir tampoco' },
  { fichero: 'public/dashboard/js/filtroDesplegable.js', de: 'if (!alReves) ponerFechas(desde.value, hasta.value);', a: 'ponerFechas(desde.value, hasta.value);', cae: 'SCRUM-2198i · 🔴 las fechas: una sola, las dos, al revés no se piden, y a medio escribir tampoco' },
  { fichero: 'public/dashboard/js/filtroDesplegable.js', de: 'Math.min(d, ultimo)', a: 'd', cae: 'SCRUM-2198i · 🔴 los atajos: fin de mes no deja fuera lo ya vencido, y los meses cortos no se desbordan' },
  { fichero: 'public/dashboard/js/filtroDesplegable.js', de: 'if (enMovil() && !seEscribe) {', a: 'if (enMovil()) {', cae: 'SCRUM-2198i · 🔴 en el móvil, elegir abre una hoja que dice cuántas se verán y se cierra devolviendo el foco' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: "(!v && k !== 'poblaciones')", a: '!v', cae: 'SCRUM-2198i · 🔴 «Sin población» y «El propietario» viajan como los llama el servidor' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: "!(k === 'visita' && puestos.size === 2)", a: 'true', cae: 'SCRUM-2198i · 🔴 con y sin visita a la vez son todas: el servidor solo admite una' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: 'if (!eraEse) m.set(', a: 'm.set(', cae: 'SCRUM-2198i · 🔴 las cifras de arriba son el filtro «Estado»: ponen el suyo, y pulsarlas otra vez lo quita' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: 'barra.hidden = !r.total && !hayFiltros(clave);', a: 'barra.hidden = !r.total;', cae: 'SCRUM-2198i · 🔴 sin resultados se ve qué hay puesto y se quita de uno en uno' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: 'if (d.elegidos.has(o.valor)) d.elegidos.set(o.valor, o.nombre);', a: '', cae: 'SCRUM-2198i · 🔴 al recargar vuelven los filtros de la dirección, y lo que no vale no se manda' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: 'if (mio === turno) pintar(r);', a: 'pintar(r);', cae: 'SCRUM-2198i · 🔴 si contesta tarde una búsqueda vieja, no pisa a la nueva' },
];
