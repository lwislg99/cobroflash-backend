// SCRUM-1775 · `GET /admin/attachments/:id` SIRVE FOTOS EN PANTALLA; LO DEMÁS, SÓLO COMO DESCARGA.
//
// Desde SCRUM-1005b también hay documentos de cliente en `attachments` (PDF, JPEG, PNG). Su ruta
// propia los da como adjunto y con `nosniff`; por ésta salían abiertos en nuestro dominio con sólo
// poner su número. Aquí: `nosniff` siempre, y `attachment` para todo lo que no sea una foto.
//
// Las fotos se quedan como estaban a propósito: la ficha del cliente las abre en otra pestaña
// (`customerDetailView.js`, `enlaceFoto`), y con `attachment` pasarían a descargarse.
//
// Por la app REAL (`_banco-camino-real.mjs`): su sesión, su montaje y su ruta. Sólo se doblan los datos.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { montarAppReal, sesionesDe } from './_banco-camino-real.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/quoteRequests/app/routes/attachments.routes.ts',
    de: "    res.setHeader('X-Content-Type-Options', 'nosniff');\n",
    a: '',
    cae: 'todo adjunto sale con nosniff',
  },
  {
    fichero: 'src/modules/quoteRequests/app/routes/attachments.routes.ts',
    de: "  return att.kind === 'photo' && FOTOS_EN_PANTALLA.has(",
    a: '  return FOTOS_EN_PANTALLA.has(',
    cae: 'un documento de cliente se descarga',
  },
  {
    fichero: 'src/modules/quoteRequests/app/routes/attachments.routes.ts',
    de: "  return att.kind === 'photo' && FOTOS_EN_PANTALLA.has(",
    a: "  return att.kind === 'photo' || FOTOS_EN_PANTALLA.has(",
    cae: 'una «foto» con un tipo que no es de foto se descarga',
  },
];

const M = 2; // no el demo (SCRUM-409)
const s = sesionesDe(M, { id: 11, merchantId: M, name: 'Ana', role: 'tecnico', status: 'active' });
const app = await montarAppReal();
after(() => app.cerrar());

const FILAS = [
  { id: 1, merchantId: M, entityType: 'albaran', entityId: 5, kind: 'photo', mime: 'image/jpeg', fileName: null, data: Buffer.from([0xff, 0xd8, 0xff, 0x01]) },
  { id: 2, merchantId: M, entityType: 'customer', entityId: 7, kind: 'document', mime: 'application/pdf', fileName: 'Contrato "Pérez"\r\n.pdf', data: Buffer.from('%PDF-1.7') },
  { id: 3, merchantId: M, entityType: 'customer', entityId: 7, kind: 'document', mime: 'image/png', fileName: null, data: Buffer.from([0x89, 0x50, 0x4e, 0x47]) },
  { id: 4, merchantId: M, entityType: 'quote_request', entityId: 9, kind: 'photo', mime: 'text/html', fileName: null, data: Buffer.from('<script>1</script>') },
  { id: 5, merchantId: M, entityType: 'quote_request', entityId: 9, kind: 'photo', mime: null, fileName: null, data: Buffer.from('x') },
  { id: 6, merchantId: 99, entityType: 'customer', entityId: 7, kind: 'document', mime: 'application/pdf', fileName: 'ajeno.pdf', data: Buffer.from('%PDF-1.7') },
];
app.doble.programar({
  authSession: s.tabla,
  attachment: {
    findFirst: async ({ where, select }) => {
      const f = FILAS.find((x) => x.id === where.id && x.merchantId === where.merchantId);
      return f ? Object.fromEntries(Object.keys(select).map((k) => [k, f[k]])) : null;
    },
  },
});

const bajar = (id) => new Promise((ok, mal) => {
  http.get(`${app.base}/admin/attachments/${id}`, { agent: false, headers: { cookie: `pf_session=${s.PROPIETARIO}` } }, (r) => {
    const t = [];
    r.on('data', (x) => t.push(x));
    r.on('end', () => ok({ status: r.statusCode, h: r.headers, bytes: Buffer.concat(t) }));
  }).on('error', mal);
});

test('SCRUM-1775 · control: la foto de un albarán llega entera y se sigue viendo en pantalla', async () => {
  const r = await bajar(1);
  assert.equal(r.status, 200);
  assert.deepEqual(r.bytes, FILAS[0].data, 'los bytes no son los de la fila');
  assert.equal(r.h['content-type'], 'image/jpeg');
  assert.equal(r.h['content-disposition'], undefined, '🔴 la foto pasa a descargarse: la ficha del cliente la abre en una pestaña');
});

test('SCRUM-1775 · todo adjunto sale con nosniff', async () => {
  for (const id of [1, 2, 3, 4, 5]) {
    const r = await bajar(id);
    assert.equal(r.status, 200, `adjunto ${id}`);
    assert.equal(r.h['x-content-type-options'], 'nosniff', `🔴 el adjunto ${id} sale sin nosniff`);
  }
});

test('SCRUM-1775 · un documento de cliente se descarga, también si es una imagen, y con su nombre saneado', async () => {
  const pdf = await bajar(2);
  assert.deepEqual(pdf.bytes, FILAS[1].data);
  assert.match(pdf.h['content-disposition'] ?? '', /^attachment; filename="[^"\r\n]*"; filename\*=UTF-8''[^"\r\n]*P%C3%A9rez/, '🔴 el PDF de un cliente se abre en nuestro dominio, o pierde el nombre');
  const png = await bajar(3);
  assert.match(png.h['content-disposition'] ?? '', /^attachment; filename="3"/, '🔴 un documento de cliente en PNG se abre en pantalla');
});

test('SCRUM-1775 · una «foto» con un tipo que no es de foto se descarga', async () => {
  for (const id of [4, 5]) {
    const r = await bajar(id);
    assert.match(r.h['content-disposition'] ?? '', /^attachment;/, `🔴 el adjunto ${id} (${r.h['content-type']}) se abre en pantalla`);
  }
});

test('SCRUM-1775 · el documento de otro comercio sigue sin salir', async () => {
  const r = await bajar(6);
  assert.equal(r.status, 404);
  assert.deepEqual(JSON.parse(r.bytes.toString()), { error: 'not_found' });
});
