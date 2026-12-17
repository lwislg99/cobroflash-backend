// tests/scrum2088-el-pre-push-sin-hueco.test.mjs — SCRUM-2088
//
// scrum411 entra en el pre-push porque sus cuatro pasadas comparten el análisis de cada fichero
// (`arbolTs`, en `_alcance-dominio.mjs`). Una memoria así tiene una forma de mentir: contestar con el
// árbol de antes cuando el fichero ya es otro. Y hay un caso que un atajo del tipo «sólo los ficheros que
// han cambiado» no vería: el export que queda HUÉRFANO porque se borró su última llamada en OTRO fichero,
// sin que nadie tocara el suyo. Aquí se fabrica ese caso, en el mismo proceso y con las mismas rutas.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { temporal, borrarTemporal } from './_temporal.mjs';
import { arbolTs } from './_alcance-dominio.mjs';
import { censar } from './_huerfanos-en-modulos-vivos.mjs';
import {
  censarAlcance, quienLoImporta, llamadasEnTests, ALCANZABLE, NO_ALCANZABLE,
} from './_alcance-desde-entradas.mjs';
import { LOS_QUE_TUMBAN } from '../scripts/pre-push.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // La memoria contesta por la ruta, sin mirar si el texto sigue siendo el mismo.
    fichero: 'tests/_alcance-dominio.mjs',
    de: 'if (ya && ya.texto === texto) return ya.sf;',
    a: 'if (ya) return ya.sf;',
    cae: 'SCRUM-2088 · borrar la última llamada en OTRO fichero deja huérfano el export',
  },
];

const MOTOR = 'src/modules/x/domain/motor.ts';
const RUTA = 'src/modules/x/x.routes.ts';
// `otro` sigue vivo siempre: así el módulo no muere entero y lo que se mide es el EXPORT.
const ARBOL = {
  'package.json': '{ "name": "sintetico", "scripts": {} }\n',
  'src/index.ts': `import { arrancar } from './app';\narrancar();\n`,
  'src/app.ts': `import { rutaViva } from './modules/x/x.routes';\nexport function arrancar() { return rutaViva(); }\n`,
  [RUTA]: `import { otro, motorVivo } from './domain/motor';\nexport function rutaViva() { return otro() + motorVivo(); }\n`,
  [MOTOR]: `export function otro() { return 1; }\nexport function motorVivo() { return 2; }\n`,
};
const RUTA_SIN_LA_LLAMADA = `import { otro } from './domain/motor';\nexport function rutaViva() { return otro(); }\n`;

test('SCRUM-2088 · borrar la última llamada en OTRO fichero deja huérfano el export', () => {
  const raiz = temporal('scrum2088-');
  try {
    for (const [f, texto] of Object.entries(ARBOL)) {
      fs.mkdirSync(path.dirname(path.join(raiz, f)), { recursive: true });
      fs.writeFileSync(path.join(raiz, f), texto);
    }
    const estado = () => censarAlcance(raiz).veredictos.get(`${MOTOR}::motorVivo`)?.estado;
    const sinLlamador = () => censar(raiz).filas.map((h) => h.nombre).includes('motorVivo');

    assert.equal(estado(), ALCANZABLE, '🔴 con su llamada puesta ya sale huérfano: este control no distingue nada');
    assert.equal(sinLlamador(), false);
    assert.equal(quienLoImporta(raiz, MOTOR, 'motorVivo').length, 1);

    fs.writeFileSync(path.join(raiz, RUTA), RUTA_SIN_LA_LLAMADA); // el fichero del export NO se toca

    assert.equal(estado(), NO_ALCANZABLE, '🔴 EL CENSO CONTESTA CON EL ÁRBOL DE ANTES: un huérfano nuevo pasaría en verde');
    assert.equal(sinLlamador(), true, '🔴 el censo de huérfanos contesta con el árbol de antes');
    assert.deepEqual(quienLoImporta(raiz, MOTOR, 'motorVivo'), []);
  } finally {
    borrarTemporal(raiz);
  }
});

test('SCRUM-2088 · el mismo texto no se analiza dos veces, y otro texto sí', () => {
  const uno = arbolTs('inventado-2088.ts', 'export const a = 1;');
  assert.equal(arbolTs('inventado-2088.ts', 'export const a = 1;'), uno);
  const otro = arbolTs('inventado-2088.ts', 'export const b = 2;');
  assert.equal(otro.text, 'export const b = 2;');
});

test('SCRUM-2088 · las llamadas en tests se cuentan igual sin analizar los que no nombran la función', () => {
  const raiz = temporal('scrum2088-');
  try {
    fs.mkdirSync(path.join(raiz, 'tests'));
    const pon = (f, s) => fs.writeFileSync(path.join(raiz, 'tests', f), s);
    pon('llama.test.mjs', 'motorVivo();\nconst x = 1;\nmotorVivo();\n');
    pon('solo-la-nombra.test.mjs', `const PROHIBIDOS = ['motorVivo']; // motorVivo()\n`);
    pon('ni-la-nombra.test.mjs', 'otraCosa();\n');
    assert.deepEqual(llamadasEnTests(raiz, 'motorVivo'), [{ fichero: 'tests/llama.test.mjs', llamadas: 2, lineas: [1, 3] }]);
  } finally {
    borrarTemporal(raiz);
  }
});

test('SCRUM-2088 · los tres que sólo veía el CI están en el pre-push', () => {
  const van = LOS_QUE_TUMBAN.map((g) => path.basename(g.fichero).split('-')[0]);
  for (const n of ['scrum846c', 'scrum1325b', 'scrum411']) assert.ok(van.includes(n), `🔴 ${n} ha salido del pre-push`);
});
