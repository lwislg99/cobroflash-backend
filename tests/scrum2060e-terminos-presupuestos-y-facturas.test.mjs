// tests/scrum2060e-terminos-presupuestos-y-facturas.test.mjs — SCRUM-2060e / SCRUM-2074 (S2, 15-dic-2026)
//
// `public/terminos.html` decía que en España YaQu «no cobra por ti y no emite facturas ni ningún otro documento
// de cobro» hasta que se active la facturación. Desde el 21-nov la facturación está en ON para los comercios
// de España (excepción del fundador al final de la regla 24; SCRUM-1779 c.22289), así que eso dejó de ser
// verdad. El fundador firmó los dos párrafos nuevos el 15-dic-2026 (tarjeta `terminos-2074`, «si», 13:57:28Z).
//
// Lo que mira: que los dos párrafos firmados estén LITERALES en la página, y que no vuelva ninguna de las dos
// frases retiradas. También que la fecha de «Última actualización» no sea anterior a este cambio.
// Lo que NO mira: el resto del texto legal, que no se tocó.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PAGINA = path.join(RAIZ, 'public', 'terminos.html');

const FIRMADOS = [
  'YaQu es una plataforma SaaS que permite a profesionales de servicios crear presupuestos, enviarlos por WhatsApp, recoger firmas digitales y emitir facturas. En España, el cobro con tarjeta a tus clientes a través de YaQu todavía no está disponible. El servicio se presta «tal cual» y puede evolucionar con el tiempo.',
  'YaQu te ayuda a generar presupuestos y facturas. La responsabilidad del cumplimiento fiscal y de la veracidad de los importes recae en ti como profesional. YaQu no presta asesoramiento fiscal ni legal.',
];
const RETIRADAS = [
  'se activará a la vez que la facturación',
  'no emite facturas ni ningún otro documento de cobro',
];

const plegar = (s) => s.replace(/\s+/g, ' ').toLowerCase();

test('SCRUM-2060e · CONTROL: una retirada partida por un salto de línea también se ve', () => {
  assert.equal(plegar('YaQu no emite facturas ni ningún\n   otro documento de cobro.').includes(plegar(RETIRADAS[1])), true);
});

test('SCRUM-2060e · los términos llevan los dos párrafos firmados y no las frases retiradas', () => {
  const html = fs.readFileSync(PAGINA, 'utf8');
  assert.match(html, /<p class="updated">Última actualización:/, '🔴 NO SUPE MIRAR: no encuentro la fecha de los términos');

  for (const p of FIRMADOS) {
    assert.ok(html.includes(`<p>${p}</p>`), `🔴 falta, o ha cambiado sin firma, el párrafo firmado: «${p.slice(0, 70)}…»`);
  }
  const vueltas = RETIRADAS.filter((f) => plegar(html).includes(plegar(f)));
  assert.deepEqual(vueltas, [],
    '🔴 HA VUELTO a los términos una frase retirada el 15-dic-2026 (SCRUM-2060e): con la facturación en ON'
    + ' para España desde el 21-nov, ya no es verdad. Un texto legal nuevo pasa por la firma del fundador.');

  const fecha = html.match(/Última actualización: (\d+) de diciembre de (\d{4})/);
  assert.ok(fecha && (Number(fecha[2]) > 2026 || Number(fecha[1]) >= 15),
    '🔴 la fecha de «Última actualización» es anterior a este cambio (15 de diciembre de 2026)');
});
