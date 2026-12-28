// SCRUM-1762ak · EN LA FICHA DEL ALBARÁN, UN ENVÍO CADA VEZ Y EL AVISO A LA VISTA. Medido en navegador a 390 y 1280: con la ficha bajada
// no se veía ningún fallo; el segundo clic de un doble clic en «Enviar» caía, a 1280, en «Facturar con el presupuesto» y facturaba; y con
// la red lenta se podía mandar dos veces lo mismo. Las cifras, en docs/master/SCRUM-1762.md.
//
// El banco no tiene pantalla: aquí un clic es un SITIO, y pasa antes por los oyentes de captura, como en el navegador (SCRUM-1762y2).
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, todos } from './_banco-vistas.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: '() => unEnvioCadaVez(boton, null, async () => {', a: '() => ((f) => f())(async () => {', cae: 'SCRUM-1762ak · duplicar y la foto: un envío, y se dice que está en marcha' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: "box.scrollIntoView({ block: 'nearest' });", a: 'void 0;', cae: 'SCRUM-1762ak · el fallo se trae a la vista y se anuncia' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: "tipo === 'error' ? 'alert' : 'status'", a: "'status'", cae: 'SCRUM-1762ak · el fallo se trae a la vista y se anuncia' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: "setStatus('info', TEXTO_PROCESANDO, { quieta: true });", a: "setStatus('info', TEXTO_PROCESANDO);", cae: 'SCRUM-1762ak · el fallo se trae a la vista y se anuncia' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: '    const acabar = tragarElRepetido(clic);\n', a: '    const acabar = () => {};\n', cae: 'SCRUM-1762ak · el segundo clic en «Enviar» no factura' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: "page.addEventListener('click', (e) => { ultimoClic = e; }, true);", a: '', cae: 'SCRUM-1762ak · el segundo clic en «Enviar» no factura' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: '      tragarElRepetido(ev)();', a: '      ', cae: 'SCRUM-1762ak · el segundo clic en el botón que pregunta no abre la firma' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: 'const acabar = tragarElRepetido(ultimoClic);', a: 'const acabar = () => {};', cae: 'SCRUM-1762ak · el segundo clic en el botón que pregunta no abre la firma' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: "typeof ocuparBoton === 'function' ? ocuparBoton(boton) : () => {}", a: '() => {}', cae: 'SCRUM-1762ak · mientras se envía, el botón está bloqueado; después, no' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: '      soltar();\n', a: '', cae: 'SCRUM-1762ak · mientras se envía, el botón está bloqueado; después, no' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: 'if (destino) destino.focus({ preventScroll: true });', a: '', cae: 'SCRUM-1762ak · el foco vuelve al botón, también al repintarse' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: "(enPantallaEste() ? renderAlbaranDetailView(container, albaranId,\n    { ...extra, avisoSiNoCarga: COPY_ALBARAN_SIN_REFRESCO }) : undefined);", a: "renderAlbaranDetailView(container, albaranId,\n    { ...extra, avisoSiNoCarga: COPY_ALBARAN_SIN_REFRESCO });", cae: 'SCRUM-1762ak · si se ha ido a otra pantalla, la respuesta no le pinta el albarán encima' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: " || accion.id === 'btnWhatsApp') b.classList", a: ') b.classList', cae: 'SCRUM-1762ak · «Enviar por WhatsApp» y las salidas del fallo llegan a 44 px' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: "    barra.querySelectorAll('button').forEach((b) => b.classList.add('job-toolbar-btn-44'));", a: '   ', cae: 'SCRUM-1762ak · «Enviar por WhatsApp» y las salidas del fallo llegan a 44 px' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: 'if (d && d.sent === true) showToast(', a: 'showToast(', cae: 'SCRUM-1762ak · el WhatsApp y la foto que salen bien lo dicen, después de refrescar y solo entonces' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: 'if (d && d.sent === true) showToast(TEXTO_ALBARAN_ENVIADO);', a: '', cae: 'SCRUM-1762ak · el WhatsApp y la foto que salen bien lo dicen, después de refrescar y solo entonces' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: 'if (subida && !subida.already) showToast(', a: 'showToast(', cae: 'SCRUM-1762ak · el WhatsApp y la foto que salen bien lo dicen, después de refrescar y solo entonces' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: 'if (subida && !subida.already) showToast(TEXTO_FOTO_ANADIDA);', a: '', cae: 'SCRUM-1762ak · el WhatsApp y la foto que salen bien lo dicen, después de refrescar y solo entonces' },
];

const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
/** Espera a que se cumpla, no un tiempo fijo: con la máquina cargada la respuesta llega tarde. Pasado el tope sigue, y cae la comprobación. */
const hasta = async (seCumple, tope = 5000) => {
  const fin = Date.now() + tope;
  const ya = () => { try { return !!seCumple(); } catch { return false; } }; // lo que mira aún no está pintado
  while (!ya() && Date.now() < fin) await espera(5);
};
const resp = (status, j) => ({ ok: status < 400, status, headers: { get: () => 'application/json' }, json: async () => j, text: async () => JSON.stringify(j) });
const FALLO_WA = { sent: false, error: 'whatsapp_send_failed', message: 'No se pudo enviar por WhatsApp.' };
const FIRMADO = { estado: 'firmado', modoValoracion: 'SIN_VALORAR', quote: { id: 7, number: 12 } };

/** La ficha pintada. `p.contesta` es la respuesta a lo que se manda; `p.tarda`, lo que tarda en llegar. */
async function abrir(parche, { contesta = resp(400, { ok: false, error: 'x' }), tarda = 5 } = {}) {
  const p = { mandado: [], traidos: [], dicho: [], leido: 0, firmas: 0, contesta, tarda, alb: {
    id: 1, numero: 'AB260001', modoValoracion: 'VALORADO', estadoFacturacion: 'sin_facturar', quote: null, invoiceId: null, job: { id: 1, titulo: 'Baño' },
    customer: { id: 3, name: 'Ana', puedeRecibirWhatsApp: true }, pendientes: [], lineas: [{ concepto: 'Tubo', cantidad: 1 }], cabenMasFotos: true,
    enviadoParaFirma: false, entregaParaFirmar: { estado: 'nunca_enviado' }, firmaToken: 'tok', ...parche,
  } };
  const fetch = async (url, o = {}) => {
    const u = String(url).replace(/^.*\/admin/, '/admin');
    if (o.method && o.method !== 'GET') { p.mandado.push(u.replace('/admin/albaranes/1/', '')); await espera(p.tarda); return p.contesta; }
    if (/albaranes\/1$/.test(u)) p.leido += 1;
    return resp(200, /albaranes\/1$/.test(u) ? { ...p.alb } : (/customers/.test(u) ? { id: 3, name: 'Ana', mobile: '34000000001' } : []));
  };
  const b = cargarDashboard(fileURLToPath(new URL('..', import.meta.url)), { red: { fetch } });
  const doc = b.ctx.document;
  Object.assign(b.ctx, { appModoEmision: 'fiscal', appUserRole: 'admin', renderAppView: () => {}, showToast: (t) => p.dicho.push([t, p.leido]), fotoParaGuardar: async () => 'data:image/png;base64,AA', openSignaturePad: () => { p.firmas += 1; } });
  const captura = new Set();
  doc.addEventListener = (tipo, f, c) => { if (tipo === 'click' && c === true) captura.add(f); };
  doc.removeEventListener = (tipo, f) => { captura.delete(f); };
  let activo = null; // como en el navegador: lo que se quita de la página pierde el foco
  Object.defineProperty(doc, 'activeElement', { configurable: true, get: () => (activo && todos(doc.body).includes(activo) ? activo : doc.body) });
  const crear = doc.createElement;
  doc.createElement = (t) => {
    const n = crear.call(doc, t);
    n.scrollIntoView = () => p.traidos.push([n.getAttribute('role'), String(n.textContent)]);
    n.focus = () => { activo = n; };
    return n;
  };
  const c = b.mk('div');
  doc.body.appendChild(c);
  await b.ctx.renderAlbaranDetailView(c, 1);
  await espera(10);
  p.c = c;
  p.foco = () => doc.activeElement;
  p.accion = (id) => {
    const n = todos(doc.body).find((x) => x.dataset && x.dataset.accion === id);
    assert.ok(n, `🔴 CIEGO: no está ${id}`);
    return n;
  };
  p.dato = (d) => todos(doc.body).find((x) => x.getAttribute && x.getAttribute(d) !== null && x.getAttribute(d) !== undefined);
  p.ir = () => { c.innerHTML = ''; c.appendChild(b.mk('table')); };
  /** Un clic en (x, y) que cae en `n`: la captura del documento, la de la ficha y, si nadie lo ha parado, el botón. */
  p.clic = async (n, x = 500, y = 400) => {
    if (n.disabled) return;
    let parado = false;
    const e = { type: 'click', detail: 1, target: n, currentTarget: null, clientX: x, clientY: y, preventDefault() {}, stopPropagation() {}, stopImmediatePropagation() { parado = true; } };
    for (const f of [...captura]) if (!parado) f(e);
    const ficha = todos(c).find((k) => /detail-page--albaran/.test(String(k.className)));
    if (!parado && ficha) for (const f of ficha._oyentes.click || []) f(e);
    e.currentTarget = n;
    if (!parado) (n._oyentes.click || []).slice().forEach((f) => f.call(n, e));
    e.currentTarget = null;
    await espera(15);
  };
  return p;
}
const enviar = async (p, accion, seguir = 'data-confirmar-envio-enviar') => {
  await p.clic(p.accion(accion), 100, 100);
  const n = p.dato(seguir);
  assert.ok(n, `🔴 CIEGO: ${accion} no pregunta`);
  await p.clic(n);
};

test('SCRUM-1762ak · el fallo se trae a la vista y se anuncia', async () => {
  const p = await abrir(FIRMADO, { contesta: resp(200, FALLO_WA) });
  await p.clic(p.accion('btnWhatsApp'), 100, 100);
  assert.deepEqual(p.traidos, [], '🔴 el «Procesando…» de antes de la pregunta se lleva la página lejos de ella');
  await p.clic(p.dato('data-confirmar-envio-enviar'));
  await hasta(() => p.traidos.some(([, t]) => t !== 'Procesando…'));
  assert.deepEqual(p.traidos, [['status', 'Procesando…'], ['alert', 'No se pudo enviar por WhatsApp.']]);
});

test('SCRUM-1762ak · el segundo clic en «Enviar» no factura', async () => {
  const p = await abrir(FIRMADO, { contesta: resp(200, { sent: true }) });
  await enviar(p, 'btnWhatsApp');
  await p.clic(p.accion('btnConvertirFactura'), 503, 398);
  assert.deepEqual(p.mandado, ['enviar-whatsapp'], '🔴 el doble clic en «Enviar» ha caído en facturar');
  await espera(700);
  await p.clic(p.accion('btnConvertirFactura'), 503, 398);
  assert.deepEqual(p.mandado, ['enviar-whatsapp', 'convertir-en-factura'], '🔴 un clic a propósito, más tarde, tiene que funcionar');
});

test('SCRUM-1762ak · el segundo clic en el botón que pregunta no abre la firma', async () => {
  for (const [estado, accion] of [['borrador', 'btnEmitir'], ['emitido', 'btnEnviarFirmar']]) {
    const p = await abrir({ estado });
    await p.clic(p.accion(accion), 100, 100);
    await p.clic(p.accion('btnFirmarAqui'), 102, 101);
    assert.equal(p.firmas, 0, `🔴 ${accion}: el doble clic abre la firma encima de la pregunta`);
    await espera(700);
    await p.clic(p.accion('btnFirmarAqui'), 102, 101);
    assert.equal(p.firmas, 1, '🔴 un clic a propósito, más tarde, tiene que abrirla');
  }
});

test('SCRUM-1762ak · mientras se envía, el botón está bloqueado; después, no', async () => {
  for (const [parche, accion, seguir] of [[{ estado: 'borrador' }, 'btnEmitir', 'data-confirmar-emision-seguir'], [{ estado: 'emitido' }, 'btnEnviarFirmar'], [FIRMADO, 'btnWhatsApp']]) {
    const p = await abrir(parche, { tarda: 60 });
    await enviar(p, accion, seguir);
    assert.equal(p.accion(accion).disabled, true, `🔴 ${accion}: se puede mandar otra vez con el primero en marcha`);
    await espera(120);
    assert.equal(p.accion(accion).disabled, false, `🔴 ${accion}: tras el fallo se queda bloqueado`);
    assert.equal(p.mandado.length, 1);
  }
});

test('SCRUM-1762ak · duplicar y la foto: un envío, y se dice que está en marcha', async () => {
  const p = await abrir({ estado: 'emitido' }, { tarda: 60 });
  const mas = todos(p.c).find((n) => String(n.className).includes('overflow-trigger'));
  await p.clic(mas, 300, 100);
  const duplicar = p.accion('btnDuplicar');
  await p.clic(duplicar);
  await p.clic(duplicar, 900, 900);
  assert.deepEqual([p.mandado, p.traidos.at(-1)], [['duplicar'], ['status', 'Procesando…']]);
  await espera(120);
  assert.equal(p.traidos.at(-1)[0], 'alert', '🔴 el fallo de duplicar no se trae a la vista');
  assert.equal(duplicar.disabled, false);

  await p.clic(mas, 300, 100);
  const foto = p.accion('btnFoto');
  p.mandado.length = 0;
  await p.clic(foto, 100, 700);
  const campo = todos(p.c).find((n) => n.type === 'file');
  campo.files = [{ type: 'image/png' }];
  campo.disparar('change');
  await espera(15);
  assert.deepEqual([p.mandado, foto.disabled, p.traidos.at(-1)], [['fotos'], true, ['status', 'Procesando…']]);
  await espera(120);
  assert.deepEqual([foto.disabled, p.traidos.at(-1)], [false, ['alert', 'No se pudo subir la foto.']]);
});

/** Elige una foto desde el «⋯». */
const elegirFoto = async (p) => {
  await p.clic(todos(p.c).find((n) => String(n.className).includes('overflow-trigger')), 300, 100);
  await p.clic(p.accion('btnFoto'), 100, 700);
  const campo = todos(p.c).find((n) => n.type === 'file');
  campo.files = [{ type: 'image/png' }];
  campo.disparar('change');
  await espera(60);
};

test('SCRUM-1762ak · el WhatsApp y la foto que salen bien lo dicen, después de refrescar y solo entonces', async () => {
  // Con cada texto, cuántas veces se había leído el albarán: 1 al abrir y 2 tras refrescar.
  for (const [contesta, dicho] of [[{ sent: true }, [['Albarán enviado por WhatsApp.', 2]]], [FALLO_WA, []], [{}, []]]) {
    const p = await abrir(FIRMADO, { contesta: resp(200, contesta) });
    await enviar(p, 'btnWhatsApp');
    await espera(40);
    assert.deepEqual([p.dicho, p.mandado], [dicho, ['enviar-whatsapp']], JSON.stringify(contesta));
  }
  for (const [contesta, dicho] of [[resp(201, { id: 5 }), [['Foto añadida.', 2]]], [resp(200, { ok: true, already: true }), []], [resp(400, { error: 'x' }), []]]) {
    const p = await abrir({ estado: 'emitido' }, { contesta });
    await elegirFoto(p);
    assert.deepEqual([p.dicho, p.mandado], [dicho, ['fotos']], `${contesta.status}`);
  }
});

test('SCRUM-1762ak · el foco vuelve al botón, también al repintarse', async () => {
  const mal = await abrir(FIRMADO, { contesta: resp(200, FALLO_WA) });
  await enviar(mal, 'btnWhatsApp');
  await hasta(() => mal.foco() === mal.accion('btnWhatsApp'));
  assert.ok(mal.foco() === mal.accion('btnWhatsApp'), '🔴 tras el fallo el foco se queda en ninguna parte');
  const bien = await abrir({ estado: 'borrador' }, { contesta: resp(200, { ok: true }) });
  bien.alb.estado = 'emitido';
  await enviar(bien, 'btnEmitir', 'data-confirmar-emision-seguir');
  await hasta(() => bien.foco() === bien.accion('btnEnviarFirmar'));
  assert.ok(bien.foco() === bien.accion('btnEnviarFirmar'), '🔴 al repintarse el foco no llega a la barra nueva');
});

test('SCRUM-1762ak · si se ha ido a otra pantalla, la respuesta no le pinta el albarán encima', async () => {
  for (const seVa of [true, false]) {
    const p = await abrir({ estado: 'borrador' }, { contesta: resp(200, { ok: true }), tarda: 60 });
    await enviar(p, 'btnEmitir', 'data-confirmar-emision-seguir');
    p.alb.estado = 'emitido';
    if (seVa) p.ir();
    await espera(120);
    const pintada = todos(p.c).some((n) => n.dataset && n.dataset.accion === 'btnEnviarFirmar');
    assert.equal(pintada, !seVa, seVa ? '🔴 el albarán se ha pintado encima de la otra pantalla' : '🔴 CIEGO: quedándose, la ficha tiene que refrescarse');
  }
});

test('SCRUM-1762ak · «Enviar por WhatsApp» y las salidas del fallo llegan a 44 px', async () => {
  const alto = (n) => String(n.className).split(' ').includes('job-toolbar-btn-44');
  assert.ok(alto((await abrir(FIRMADO)).accion('btnWhatsApp')));
  const p = await abrir({ estado: 'emitido' }, { contesta: resp(200, FALLO_WA) });
  await enviar(p, 'btnEnviarFirmar');
  await espera(30);
  const salidas = todos(p.c).filter((n) => n.tagName === 'BUTTON' && /Copiar enlace|Reintentar/.test(n.textContent));
  assert.deepEqual(salidas.map(alto), [true, true]);
});
